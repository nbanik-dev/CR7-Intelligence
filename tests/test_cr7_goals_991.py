#!/usr/bin/env python3
import csv, json, sys
from collections import Counter
from pathlib import Path
ROOT = Path.home() / "workspace/cr7-intelligence"
rows = list(csv.DictReader(open(ROOT / "data/cr7_goals_991.csv", encoding="utf-8")))
assert len(rows) == 991, len(rows)
assert [int(r["goal_number"]) for r in rows] == list(range(1, 992))
assert Counter(r["team"] for r in rows) == {
    "Real Madrid": 450, "Portugal": 146, "Manchester United": 145,
    "Al Nassr": 144, "Juventus": 101, "Sporting CP": 5}
assert all(r["date"] and r["opponent"] and r["competition"] for r in rows)
assert sum(1 for r in rows if r["video_url"].startswith("https://www.youtube.com/")) == 991
assert rows[0]["opponent"] == "Moreirense" and rows[-1]["goal_number"] == "991"
meta = json.loads((ROOT / "data/cr7_goals_991.json").read_text())
assert meta["count"] == 991 and meta["wiki_rows"] == 991
sys.path.insert(0, str(ROOT / "cr7-intelligence-v2/backend"))
from fastapi.testclient import TestClient
from app.main import app
c = TestClient(app)
r = c.get("/api/v1/goals", params={"team": "Real Madrid", "status": "pending", "limit": 5}).json()
assert r["total"] == 450, r["total"]
r = c.get("/api/v1/goals", params={"q": "Moreirense"}).json()
assert r["total"] == 2
r = c.get("/api/v1/goals", params={"year": "2013", "status": "pending"}).json()
assert r["total"] == 69, r["total"]
print("PASS cr7_goals_991: 991 records, team sums exact, 991 video links, import+search ok")
