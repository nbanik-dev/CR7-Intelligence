"""991 archive SEED: aggregate/milestone records only.

Source: parent web research 17 Dec 2026 (MyKhel, SportsHab, Ronaldo.fyi,
Ronaldo Goal Tracker). These are career aggregates, NOT 991 individually
verified per-goal records. No per-goal opponents/dates are invented.
Note: Opta counts 990 (disputed Al Faisaly own-goal touch); Saudi Pro
League/club count gives 991. Status fields say aggregate/milestone.
"""
from __future__ import annotations

PROVENANCE = ("Aggregate from web research 17 Dec 2026 (MyKhel/SportsHab/"
              "Ronaldo.fyi/Ronaldo Goal Tracker). Not an individually "
              "verified per-goal record. Opta counts 990; club/league count 991.")

TEAM_TOTALS = [  # (club, goals, appearances or None)
    ("Real Madrid", 450, 438), ("Portugal", 146, 234),
    ("Manchester United", 145, 346), ("Al Nassr", 144, 167),
    ("Juventus", 101, 134), ("Sporting CP", 5, 31),
]
COMPETITION_SPLIT = [("League", 613), ("Domestic cups", 57),
                     ("Continental", 175), ("Portugal (international)", 146)]


def seed_rows():
    rows = []
    for club, goals, apps in TEAM_TOTALS:
        rows.append({
            "goal_id": f"AGG-{club.upper().replace(' ', '-')}",
            "club": club, "competition": "Career aggregate (all competitions)",
            "technique": f"aggregate total: {goals} goals in {apps} appearances",
            "source_url": "https://ronaldo.fyi", "verification_status": "aggregate",
            "verified_by": None, "notes": PROVENANCE,
            "match_date": None, "season": None, "opponent": None, "minute": None})
    for comp, goals in COMPETITION_SPLIT:
        rows.append({
            "goal_id": f"AGG-COMP-{comp.upper().replace(' ', '-').replace('(', '').replace(')', '')}",
            "club": None, "competition": comp,
            "technique": f"aggregate total: {goals} goals",
            "source_url": "https://ronaldo.fyi", "verification_status": "aggregate",
            "verified_by": None, "notes": PROVENANCE,
            "match_date": None, "season": None, "opponent": None, "minute": None})
    rows.append({
        "goal_id": "AGG-CAREER-TOTAL", "club": None,
        "competition": "Career aggregate",
        "technique": "aggregate total: 991 goals (845 club + 146 Portugal), 1350 appearances, 0.73 goals/game",
        "source_url": "https://ronaldo.fyi", "verification_status": "aggregate",
        "verified_by": None, "notes": PROVENANCE,
        "match_date": None, "season": None, "opponent": None, "minute": None})
    rows.append({
        "goal_id": "MILESTONE-990-991", "match_date": "2026-12-16",
        "club": "Al Nassr", "opponent": "Al Fayha", "competition": None,
        "technique": "milestone: career goals #990-991 (per tracker research)",
        "source_url": "https://ronaldo.fyi", "verification_status": "milestone",
        "verified_by": None, "notes": PROVENANCE,
        "season": None, "minute": None})
    return rows
