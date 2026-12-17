#!/usr/bin/env python3
"""Import data/cr7_goals_991.json into backend goals archive via import API."""
import json, sys
from pathlib import Path
ROOT = Path.home() / "workspace/cr7-intelligence"
sys.path.insert(0, str(ROOT / "cr7-intelligence-v2/backend"))
from fastapi.testclient import TestClient
from app.main import app

data = json.loads((ROOT / "data/cr7_goals_991.json").read_text())["goals"]
rows = [{
    "goal_id": f"cr7-{g['goal_number']}", "match_date": g["date"], "season": g["season"],
    "club": g["team"], "opponent": g["opponent"], "competition": g["competition"],
    "minute": str(g["minute"]), "technique": f"{g['body_part']} · {g['goal_type']}",
    "source_url": g["goal_page_url"], "verification_status": "pending",
    "notes": f"goal #{g['goal_number']} result {g['result']} shirt {g['shirt_number']} "
             f"video {g['video_url']} status source_checked/review_pending",
    "iconic": bool(g.get("iconic")), "iconic_rank": g.get("iconic_rank"),
    "iconic_reason": g.get("iconic_reason") or None,
} for g in data]
client = TestClient(app)
total = 0
for i in range(0, len(rows), 500):
    r = client.post("/api/v1/goals/import", json=rows[i:i+500])
    r.raise_for_status(); total += r.json()["upserted"]
print("upserted", total)
for params in [{}, {"team": "Real Madrid"}, {"q": "Moreirense"}, {"year": "2013"},
               {"competition": "Champions League"}, {"iconic": "true"}]:
    r = client.get("/api/v1/goals", params={**params, "limit": 5}); r.raise_for_status()
    print(params, "total", r.json()["total"])
