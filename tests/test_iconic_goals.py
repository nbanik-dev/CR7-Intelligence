#!/usr/bin/env python3
import json, sys
from collections import Counter
from pathlib import Path
ROOT = Path.home() / "workspace/cr7-intelligence"
iconic = json.loads((ROOT / "data/iconic_goals.json").read_text())
goals = json.loads((ROOT / "data/cr7_goals_991.json").read_text())["goals"]
by_num = {g["goal_number"]: g for g in goals}
assert iconic["count"] == 60 and len(iconic["goals"]) == 60, iconic["count"]
assert not iconic["unmatched"], iconic["unmatched"]
split = Counter(r["team"] for r in iconic["goals"])
assert split == {"Real Madrid": 30, "Manchester United": 20, "Portugal": 10}, split
assert [r["iconic_rank"] for r in iconic["goals"]] == list(range(1, 61))
for r in iconic["goals"]:
    g = by_num[r["goal_number"]]  # exists
    assert g["date"] == r["date"] and g["opponent"] == r["opponent"] and g["team"] == r["team"]
    assert g["iconic"] is True and g["iconic_rank"] == r["iconic_rank"]
    intel = r["intelligence"]
    assert intel["observed"] and intel["inferred"] and "private thoughts" in intel["evidence_policy"]
    assert "speed" not in json.dumps(intel["measured"]).lower() or "no invented" in intel["measured"]["note"]
    assert r["video_url"].startswith("http") and r["why_he_is_best"] and "Opinion/inferred" in r["why_he_is_best"]
assert sum(1 for g in goals if g.get("iconic")) == 60
sys.path.insert(0, str(ROOT / "cr7-intelligence-v2/backend"))
from fastapi.testclient import TestClient
from app.main import app
c = TestClient(app)
r = c.get("/api/v1/goals", params={"iconic": "true", "limit": 100}); r.raise_for_status()
assert r.json()["total"] == 60, r.json()["total"]
assert r.json()["items"][0]["iconic_rank"] == 1
print("iconic tests PASS", dict(split), "api total", r.json()["total"])
