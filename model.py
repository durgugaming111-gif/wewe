"""Scikit-learn cost model trained on the SYNTHETIC template data. A comparison figure only."""
from functools import lru_cache
from pathlib import Path

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import Ridge
from sklearn.model_selection import KFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder

DATA = Path(__file__).parent / "data" / "SmartBuild_AI_Dataset_Template.xlsx"
NUMERIC = ["built_up_area_sqft", "floors", "bedrooms", "bathrooms", "plot_area_cents"]
CATEGORY = ["location", "wall_type", "finish_level"]


@lru_cache(maxsize=1)
def trained():
    """Return (model, cross-validated mean absolute error, number of records)."""
    projects = pd.read_excel(DATA, sheet_name="house_projects")
    costs = pd.read_excel(DATA, sheet_name="construction_costs")
    df = projects.merge(costs[["project_id", "total_estimated_cost_inr"]],
                        on="project_id", validate="one_to_one")
    X, y = df[NUMERIC + CATEGORY], df["total_estimated_cost_inr"]
    model = make_pipeline(
        ColumnTransformer([("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORY)],
                          remainder="passthrough"),
        Ridge(alpha=1.0))
    pred = cross_val_predict(model, X, y, cv=KFold(5, shuffle=True, random_state=42))
    return model.fit(X, y), float((y - pred).abs().mean()), len(df)


def predict(d):
    model, mae, n = trained()
    row = pd.DataFrame([{**d, "built_up_area_sqft": d["area"], "plot_area_cents": d["plot_cents"]}])
    return {"total": float(model.predict(row[NUMERIC + CATEGORY])[0]), "mae": mae, "records": n}
