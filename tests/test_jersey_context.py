"""Jersey context tests: club+season+number, boss correction not always 7."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "cr7-intelligence-v2", "backend"))
from fastapi.testclient import TestClient
from app.main import app
from app.jersey import lookup, suggest_human_tag

assert lookup("Sporting CP", 2002)["suggested_number"] == 28
assert lookup("Real Madrid", "2009-10")["suggested_number"] == 9
assert lookup("Real Madrid", "2015-16")["suggested_number"] == 7
assert lookup("Portugal", 2004)["suggested_number"] == 17
assert lookup("Portugal", 2022)["suggested_number"] == 7
assert lookup("Manchester United", 2007)["suggested_number"] == 7
assert lookup("Manchester United", 2021)["suggested_number"] == 7
assert lookup("Juventus", 2019)["suggested_number"] == 7
assert lookup("Al Nassr", 2024)["suggested_number"] == 7
assert lookup("Real Madrid")["suggested_number"] is None  # ambiguous without season
assert lookup("Unknown FC", 2020)["matches"] == []

s = suggest_human_tag("Real Madrid", "2009-10", 9)
assert s["number_matches_context"] and s["suggested_tag"] == "Ronaldo (human-confirmed)"
s2 = suggest_human_tag("Real Madrid", "2009-10", 7)
assert not s2["number_matches_context"] and s2["suggested_tag"] is None
assert "not face recognition" in s["warning"].lower()

c = TestClient(app)
r = c.get("/api/v1/jersey-context", params={"club": "Sporting CP", "season": "2002-03"})
assert r.status_code == 200 and r.json()["suggested_number"] == 28, r.text
r = c.get("/api/v1/jersey-context")
assert r.status_code == 200 and len(r.json()["entries"]) == 9
print("ALL JERSEY TESTS PASS")
