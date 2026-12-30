# SmartBuild AI

House planning, material quantity and cost estimate for rectangular plots.

## Run
    python -m venv .venv
    .venv\Scripts\activate        # Linux/macOS: source .venv/bin/activate
    pip install -r requirements.txt
    python app.py                  # open http://127.0.0.1:5000

## Test
    python -m pytest -q

## MySQL (optional; SQLite is used otherwise)
Create the database (`CREATE DATABASE smartbuild;`) and set MYSQL_HOST, MYSQL_USER,
MYSQL_PASSWORD (and MYSQL_DATABASE if different). The table is created on start.
The MySQL path has not been tested.

## How it works
| File | Role |
|---|---|
| rates.py | All prices and thumb rules. Edit here |
| engine.py | Input checks, room layout, quantities, costs, budget suggestions |
| model.py | Ridge regression on the dataset template |
| db.py | Saves submitted inputs; estimates are recalculated on view |
| report.py | PDF report |

Quantities are rule-based. Wall units and paint come from the generated layout's wall lengths.
The ML figure is only a comparison.

## Limitations
- Data is synthetic and rates are placeholders.
- No structural design, soil data or building-rule check.
- The plan is schematic room zoning: no doors, windows or corridors, no 3D.
  Stairs do not line up between floors.
- District does not change prices yet.
- Rectangular plots only.

## Next
Real BOQs and local quotes, district-wise prices, better room layout, 3D view, irregular plots.
