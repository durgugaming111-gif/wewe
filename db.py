"""Stores submitted inputs. SQLite by default; MySQL when MYSQL_HOST is set."""
import json
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path


def _mysql():
    return bool(os.environ.get("MYSQL_HOST"))


@contextmanager
def cursor():
    if _mysql():
        import pymysql  # pip install pymysql
        con = pymysql.connect(host=os.environ["MYSQL_HOST"], user=os.environ["MYSQL_USER"],
                              password=os.environ["MYSQL_PASSWORD"],
                              database=os.environ.get("MYSQL_DATABASE", "smartbuild"))
    else:
        con = sqlite3.connect(os.environ.get("SQLITE_PATH", Path(__file__).parent / "smartbuild.db"))
    try:
        yield con.cursor()
        con.commit()
    finally:
        con.close()


def init():
    key = "INT AUTO_INCREMENT PRIMARY KEY" if _mysql() else "INTEGER PRIMARY KEY AUTOINCREMENT"
    with cursor() as c:
        c.execute(f"CREATE TABLE IF NOT EXISTS projects (id {key}, "
                  "created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, inputs TEXT NOT NULL)")


def save(inputs):
    mark = "%s" if _mysql() else "?"
    with cursor() as c:
        c.execute(f"INSERT INTO projects (inputs) VALUES ({mark})", (json.dumps(inputs),))
        return c.lastrowid


def load(project_id):
    mark = "%s" if _mysql() else "?"
    with cursor() as c:
        c.execute(f"SELECT inputs FROM projects WHERE id = {mark}", (project_id,))
        row = c.fetchone()
    return json.loads(row[0]) if row else None
