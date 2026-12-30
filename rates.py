"""Every assumption in one place. ALL VALUES ARE PLACEHOLDERS: verify with a civil engineer and local quotes."""

# Unit prices in INR (first ten match the dataset template)
PRICES = {
    "Cement": 430, "Reinforcement steel": 68, "Bricks": 12, "Concrete blocks": 55,
    "Sand": 75, "Coarse aggregate": 65, "Floor tiles": 65, "Paint": 240,
    "Electrical wire": 38, "Plumbing pipe": 95,
    "Doors": 9000, "Windows": 7000, "Switches": 90, "Sockets": 130, "Light points": 350,
    "Distribution board": 3500, "Pipe fittings": 60, "Taps": 700, "WC": 6500,
    "Wash basin": 3000, "Shower": 1500, "Kitchen sink": 4000,
}
# Finish level changes the price of finishing items only
FINISH_MULTIPLIER = {"Basic": 0.8, "Standard": 1.0, "Premium": 1.4}
FINISH_ITEMS = {"Floor tiles", "Paint", "Doors", "Windows", "Switches", "Sockets",
                "Light points", "Taps", "WC", "Wash basin", "Shower", "Kitchen sink"}

# Structural thumb rules per sq ft of built-up area (not a structural design)
CEMENT_BAGS, STEEL_KG, SAND_CFT, AGGREGATE_CFT = 0.40, 3.5, 1.8, 1.35
STAGE_SHARE = {"Foundation": 0.30, "Walls": 0.20, "Roof and structure": 0.50}
AGGREGATE_SHARE = {"Foundation": 0.40, "Roof and structure": 0.60}
STEEL_SHARE = {"Foundation": 0.30, "Roof and structure": 0.70}

WALL_HEIGHT_FT = 10
OPENING_FRACTION = 0.18      # share of wall area taken by doors and windows
WASTAGE = 1.05
BRICKS_PER_SQFT_9IN = 11.0   # half this for a 4.5 inch partition
BLOCKS_PER_SQFT = 1.16       # 400 x 200 mm face
PAINT_SQFT_PER_LITRE = 55    # two coats

LABOUR_PER_SQFT = 600
OTHER_FRACTION = 0.12        # of material + labour

# Open space around the house, feet. NOT a building-rule check.
SETBACKS = {"front": 10, "rear": 5, "side": 4}
