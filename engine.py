"""Layout generation, quantity calculation, costing and budget suggestions."""
from math import ceil
from random import Random

import rates as R

SQFT_PER_CENT = 435.6
M_TO_FT = 3.28084


def parse_inputs(form):
    """Validate raw form values; raise ValueError with a readable message."""
    def num(key, label, low, high, cast=float):
        try:
            value = cast(str(form.get(key, "")).strip())
        except ValueError:
            raise ValueError(f"{label}: enter a number.")
        if not low <= value <= high:  # also rejects nan
            raise ValueError(f"{label} must be between {low} and {high}.")
        return value

    unit = form.get("unit", "ft")
    if unit not in ("ft", "m"):
        raise ValueError("Unit must be feet or metres.")
    scale = M_TO_FT if unit == "m" else 1
    d = {
        "length": num("length", "Plot length", 1, 1000) * scale,
        "width": num("width", "Plot width", 1, 1000) * scale,
        "floors": num("floors", "Floors", 1, 3, int),
        "bedrooms": num("bedrooms", "Bedrooms", 1, 8, int),
        "bathrooms": num("bathrooms", "Bathrooms", 1, 8, int),
        "area": num("area", "Built-up area (sq ft)", 300, 10000),
        "budget": num("budget", "Budget", 0, 1e9) if str(form.get("budget", "")).strip() else 0,
    }
    for key, allowed in (("location", ("Thrissur", "Ernakulam", "Palakkad", "Kozhikode")),
                         ("wall_type", ("Concrete block", "Burnt clay brick")),
                         ("finish_level", tuple(R.FINISH_MULTIPLIER))):
        if form.get(key) not in allowed:
            raise ValueError(f"Choose a valid {key.replace('_', ' ')}.")
        d[key] = form[key]

    max_w = d["width"] - 2 * R.SETBACKS["side"]
    max_d = d["length"] - R.SETBACKS["front"] - R.SETBACKS["rear"]
    if max_w < 12 or max_d < 15:
        raise ValueError("The plot is too small once open space is left around the house.")
    per_floor = d["area"] / d["floors"]
    if per_floor > max_w * max_d:
        raise ValueError(f"{per_floor:.0f} sq ft per floor does not fit. The most this plot allows "
                         f"is {max_w * max_d:.0f} sq ft per floor. Reduce the area or add a floor.")
    d["plot_cents"] = d["length"] * d["width"] / SQFT_PER_CENT
    return d


def _squarify(rooms, x, y, w, h, presorted=False):
    """Squarified treemap: place rooms in strips that keep them as close to square as possible."""
    total = sum(weight for _, weight in rooms)
    left = [(n, weight * w * h / total) for n, weight in rooms]
    if not presorted:
        left.sort(key=lambda r: -r[1])
    out = []

    def worst(strip, side):
        length = sum(a for _, a in strip) / side  # strip thickness
        return max(max(length / (a / length), (a / length) / length) for _, a in strip)

    while left:
        side = min(w, h)
        strip = [left.pop(0)]
        while left and worst(strip + [left[0]], side) <= worst(strip, side):
            strip.append(left.pop(0))
        thick = sum(a for _, a in strip) / side
        offset = 0
        for name, a in strip:
            span = a / thick
            if w >= h:  # column on the left
                out.append({"name": name, "x": x, "y": y + offset, "w": thick, "h": span})
            else:  # row at the top
                out.append({"name": name, "x": x + offset, "y": y, "w": span, "h": thick})
            offset += span
        if w >= h:
            x, w = x + thick, w - thick
        else:
            y, h = y + thick, h - thick
    return out


def _min_side(name):
    return 4 if name.startswith("Bath") else 7


def _score(plan):
    """Lower is better: narrow rooms first, then the most elongated room."""
    narrow = sum(min(r["w"], r["h"]) < _min_side(r["name"]) for r in plan)
    return narrow, max(max(r["w"] / r["h"], r["h"] / r["w"]) for r in plan)


def _best_layout(rooms, w, h):
    """Try several room orders (fixed seed, so results repeat) and keep the best."""
    best = _squarify(rooms, 0, 0, w, h)
    order, rng = list(rooms), Random(0)
    for _ in range(300):
        rng.shuffle(order)
        plan = _squarify(order, 0, 0, w, h, presorted=True)
        if _score(plan) < _score(best):
            best = plan
    return best


def make_layout(d):
    """Schematic room zoning for each floor. Not an architectural drawing."""
    per_floor = d["area"] / d["floors"]
    max_w = d["width"] - 2 * R.SETBACKS["side"]
    max_d = d["length"] - R.SETBACKS["front"] - R.SETBACKS["rear"]
    w = min(max_w, max(per_floor / max_d, (per_floor / 1.3) ** 0.5))
    depth = per_floor / w

    floors = [[] for _ in range(d["floors"])]
    floors[0] += [("Living", 3.0), ("Dining", 2.0), ("Kitchen", 1.6)]
    if d["floors"] > 1:
        for f in floors:
            f.append(("Stair", 1.2))
    # Upper floors take bedrooms first
    for i in range(d["bedrooms"]):
        floors[(d["floors"] - 1 - i) % d["floors"]].append((f"Bedroom {i + 1}", 2.4))
    for i in range(d["bathrooms"]):
        floors[(d["floors"] - 1 - i) % d["floors"]].append((f"Bath {i + 1}", 0.8))

    plans, warnings = [], []
    for level, rooms in enumerate(floors):
        if not rooms:
            rooms = [("Hall", 1.0)]
        out = _best_layout(rooms, w, depth)
        # Shared walls are counted twice in the room perimeters
        inner = (sum(2 * (r["w"] + r["h"]) for r in out) - 2 * (w + depth)) / 2
        plans.append({"level": level, "rooms": out, "inner_wall_ft": inner})
        for r in out:
            if min(r["w"], r["h"]) < _min_side(r["name"]):
                warnings.append(f"{r['name']} on floor {level} is very narrow "
                                f"({r['w']:.1f} x {r['h']:.1f} ft). Increase the area or reduce rooms.")
    return {"width": w, "depth": depth, "plans": plans, "warnings": warnings}


def quantities(d, layout):
    area, floors = d["area"], d["floors"]
    outer = 2 * (layout["width"] + layout["depth"]) * floors
    inner = sum(p["inner_wall_ft"] for p in layout["plans"])
    solid = R.WALL_HEIGHT_FT * (1 - R.OPENING_FRACTION)
    outer_area, inner_area = outer * solid, inner * solid
    items = []  # (stage, material, quantity, unit)

    for stage, share in R.STAGE_SHARE.items():
        items += [(stage, "Cement", area * R.CEMENT_BAGS * share, "50 kg bags"),
                  (stage, "Sand", area * R.SAND_CFT * share, "cubic ft")]
    for stage, share in R.AGGREGATE_SHARE.items():  # concrete work only
        items.append((stage, "Coarse aggregate", area * R.AGGREGATE_CFT * share, "cubic ft"))
    for stage, share in R.STEEL_SHARE.items():
        items.append((stage, "Reinforcement steel", area * R.STEEL_KG * share, "kg"))

    if d["wall_type"] == "Burnt clay brick":
        count = (outer_area + inner_area / 2) * R.BRICKS_PER_SQFT_9IN * R.WASTAGE
        items.append(("Walls", "Bricks", count, "nos"))
    else:  # inner walls use thinner blocks with the same face size
        count = (outer_area + inner_area) * R.BLOCKS_PER_SQFT * R.WASTAGE
        items.append(("Walls", "Concrete blocks", count, "nos"))

    baths = d["bathrooms"]
    rooms = sum(len(p["rooms"]) for p in layout["plans"])
    paint_area = outer_area + 2 * inner_area + area  # outside, both inner faces, ceilings
    items += [
        ("Finishing", "Floor tiles", area * 1.08, "sq ft"),
        ("Finishing", "Paint", paint_area / R.PAINT_SQFT_PER_LITRE, "litres"),
        ("Finishing", "Doors", rooms + 1, "nos"),
        ("Finishing", "Windows", rooms + d["bedrooms"], "nos"),
        ("Electrical", "Electrical wire", area * 0.42, "metres"),
        ("Electrical", "Switches", rooms * 5, "nos"),
        ("Electrical", "Sockets", rooms * 3, "nos"),
        ("Electrical", "Light points", rooms * 2, "nos"),
        ("Electrical", "Distribution board", floors, "nos"),
        ("Plumbing", "Plumbing pipe", 30 + baths * 25, "metres"),
        ("Plumbing", "Pipe fittings", 15 + baths * 20, "nos"),
        ("Plumbing", "Taps", baths * 3 + 2, "nos"),
        ("Plumbing", "WC", baths, "nos"),
        ("Plumbing", "Wash basin", baths + 1, "nos"),
        ("Plumbing", "Shower", baths, "nos"),
        ("Plumbing", "Kitchen sink", 1, "nos"),
    ]

    rows = []
    for stage, material, qty, unit in items:
        price = R.PRICES[material]
        if material in R.FINISH_ITEMS:
            price *= R.FINISH_MULTIPLIER[d["finish_level"]]
        qty = ceil(round(qty, 6))
        rows.append({"stage": stage, "material": material, "quantity": qty, "unit": unit,
                     "price": price, "cost": qty * price})
    order = ["Foundation", "Walls", "Roof and structure", "Finishing", "Electrical", "Plumbing"]
    return sorted(rows, key=lambda r: order.index(r["stage"]))


def estimate(d):
    layout = make_layout(d)
    rows = quantities(d, layout)
    material = sum(r["cost"] for r in rows)
    labour = d["area"] * R.LABOUR_PER_SQFT
    other = (material + labour) * R.OTHER_FRACTION
    return {"layout": layout, "rows": rows, "material": material, "labour": labour,
            "other": other, "total": material + labour + other}


def suggestions(d, total):
    """If over budget, list single changes and their cost, cheapest first."""
    if not d["budget"] or total <= d["budget"]:
        return []
    options = []
    if d["finish_level"] != "Basic":
        options.append(("Use Basic finish", {"finish_level": "Basic"}))
    other_wall = "Burnt clay brick" if d["wall_type"] == "Concrete block" else "Concrete block"
    options.append((f"Use {other_wall.lower()} walls", {"wall_type": other_wall}))
    for cut in (0.9, 0.8, 0.7):
        area = d["area"] * cut
        if area >= 300:
            options.append((f"Reduce built-up area to {area:.0f} sq ft", {"area": area}))
    found = []
    for label, change in options:
        cost = estimate({**d, **change})["total"]
        if cost < total:
            found.append({"label": label, "total": cost, "fits": cost <= d["budget"]})
    return sorted(found, key=lambda s: s["total"])
