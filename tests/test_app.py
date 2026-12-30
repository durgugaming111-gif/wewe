import os
import sys
import tempfile
from pathlib import Path

import pytest

os.environ["SQLITE_PATH"] = str(Path(tempfile.mkdtemp()) / "test.db")
sys.path.insert(0, str(Path(__file__).parent.parent))

import engine  # noqa: E402
from app import DEFAULTS, app  # noqa: E402


def test_full_flow():
    client = app.test_client()
    assert client.get("/").status_code == 200
    response = client.post("/", data={**DEFAULTS, "budget": "2000000"}, follow_redirects=True)
    assert response.status_code == 200 and b"Materials by stage" in response.data
    pdf = client.get(response.request.path + "/report.pdf")
    assert pdf.data.startswith(b"%PDF")
    assert client.get("/project/99999").status_code == 404


@pytest.mark.parametrize("change", [{"length": "abc"}, {"width": "nan"}, {"area": "9000"},
                                    {"floors": "1.5"}, {"location": "Mars"}, {"width": "15"}])
def test_bad_input(change):
    assert app.test_client().post("/", data={**DEFAULTS, **change}).status_code == 400


def test_layout_and_costs():
    for floors in (1, 2, 3):
        d = engine.parse_inputs({**DEFAULTS, "floors": str(floors), "area": "1200"})
        r = engine.estimate(d)
        for plan in r["layout"]["plans"]:
            assert sum(x["w"] * x["h"] for x in plan["rooms"]) == pytest.approx(d["area"] / floors)
        assert r["total"] == pytest.approx(r["material"] + r["labour"] + r["other"])


def test_finish_level_changes_cost():
    total = lambda f: engine.estimate(engine.parse_inputs({**DEFAULTS, "finish_level": f}))["total"]
    assert total("Basic") < total("Standard") < total("Premium")


def test_metres():
    d = engine.parse_inputs({**DEFAULTS, "unit": "m", "length": "18", "width": "12"})
    assert d["plot_cents"] == pytest.approx(18 * 12 / 40.4686, rel=1e-3)
