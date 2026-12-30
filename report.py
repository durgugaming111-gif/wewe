"""PDF report."""
from io import BytesIO

from reportlab.graphics.shapes import Drawing, Rect, String
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app_text import DISCLAIMER


def _plan(layout, plan):
    scale = min(400 / layout["width"], 260 / layout["depth"])
    height = layout["depth"] * scale
    drawing = Drawing(layout["width"] * scale, height)
    for r in plan["rooms"]:
        x, y = r["x"] * scale, height - (r["y"] + r["h"]) * scale
        drawing.add(Rect(x, y, r["w"] * scale, r["h"] * scale, fillColor=None))
        cx, cy = x + r["w"] * scale / 2, y + r["h"] * scale / 2
        drawing.add(String(cx, cy, r["name"], textAnchor="middle", fontSize=8))
        drawing.add(String(cx, cy - 9, f"{r['w']:.1f} x {r['h']:.1f} ft", textAnchor="middle", fontSize=6))
    return drawing


def _table(data):
    t = Table(data, repeatRows=1, hAlign="LEFT")
    t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
                           ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
                           ("FONTSIZE", (0, 0), (-1, -1), 8)]))
    return t


def build(d, result, ml):
    s = getSampleStyleSheet()
    money = lambda v: f"Rs {v:,.0f}"
    story = [Paragraph("SmartBuild AI: Preliminary Estimate", s["Title"]),
             Paragraph(DISCLAIMER, s["Italic"]), Spacer(1, 8),
             Paragraph(f"{d['location']} | plot {d['length']:.0f} x {d['width']:.0f} ft "
                       f"({d['plot_cents']:.2f} cents) | {d['area']:.0f} sq ft | {d['floors']} floor(s) | "
                       f"{d['bedrooms']} bed | {d['bathrooms']} bath | {d['wall_type']} | "
                       f"{d['finish_level']} finish", s["Normal"]),
             Spacer(1, 8),
             _table([["Cost head", "Amount"], ["Material", money(result["material"])],
                     ["Labour", money(result["labour"])], ["Other", money(result["other"])],
                     ["Total (rule-based)", money(result["total"])],
                     ["ML comparison (synthetic data)", money(ml["total"])]]),
             Spacer(1, 10), Paragraph("Material quantities", s["Heading2"]),
             _table([["Stage", "Material", "Quantity", "Unit", "Cost"]] +
                    [[r["stage"], r["material"], f"{r['quantity']:,}", r["unit"], money(r["cost"])]
                     for r in result["rows"]])]
    for plan in result["layout"]["plans"]:
        story.append(KeepTogether([Paragraph(f"Schematic plan, floor {plan['level']}", s["Heading2"]),
                                   _plan(result["layout"], plan)]))
    out = BytesIO()
    SimpleDocTemplate(out, title="SmartBuild AI estimate").build(story)
    out.seek(0)
    return out
