import os

from flask import Flask, abort, redirect, render_template, request, send_file, url_for

import db
import engine
import model
import report
from app_text import DISCLAIMER

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024
db.init()

DEFAULTS = {"length": "60", "width": "40", "unit": "ft", "location": "Thrissur", "area": "1500",
            "floors": "2", "bedrooms": "3", "bathrooms": "2", "wall_type": "Concrete block",
            "finish_level": "Standard", "budget": ""}


@app.context_processor
def shared():
    return {"disclaimer": DISCLAIMER}


@app.template_filter("inr")
def inr(value):
    return f"₹{value:,.0f}"


@app.route("/", methods=["GET", "POST"])
def index():
    values, error = DEFAULTS, None
    if request.method == "POST":
        values = request.form.to_dict()
        try:
            inputs = engine.parse_inputs(values)
            return redirect(url_for("result", project_id=db.save(inputs)))
        except ValueError as e:
            error = str(e)
    return render_template("index.html", v=values, error=error), 400 if error else 200


def _project(project_id):
    d = db.load(project_id)
    if d is None:
        abort(404)
    return d, engine.estimate(d), model.predict(d)


@app.route("/project/<int:project_id>")
def result(project_id):
    d, est, ml = _project(project_id)
    return render_template("result.html", d=d, r=est, ml=ml, pid=project_id,
                           tips=engine.suggestions(d, est["total"]))


@app.route("/project/<int:project_id>/report.pdf")
def pdf(project_id):
    d, est, ml = _project(project_id)
    return send_file(report.build(d, est, ml), mimetype="application/pdf",
                     as_attachment=True, download_name=f"smartbuild_{project_id}.pdf")


if __name__ == "__main__":
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1")
