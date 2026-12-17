"""Evidence-first Cristiano Ronaldo squad-number history.

A shirt number is a contextual clue, never standalone proof of identity.
Youth and Olympic records are isolated from the senior first-team archive.
"""
from __future__ import annotations
from typing import Optional

SENIOR_SHIRT_HISTORY = [
    {"team": "sporting cp", "number": 28, "start_season": "2002/03", "end_season": "2002/03", "competition_level": "senior", "team_type": "club"},
    {"team": "manchester united", "number": 7, "start_season": "2003/04", "end_season": "2008/09", "competition_level": "senior", "team_type": "club"},
    {"team": "real madrid", "number": 9, "start_season": "2009/10", "end_season": "2009/10", "competition_level": "senior", "team_type": "club"},
    {"team": "real madrid", "number": 7, "start_season": "2010/11", "end_season": "2017/18", "competition_level": "senior", "team_type": "club"},
    {"team": "juventus", "number": 7, "start_season": "2018/19", "end_season": "2020/21", "competition_level": "senior", "team_type": "club"},
    {"team": "manchester united", "number": 7, "start_season": "2021/22", "end_season": "2022/23", "competition_level": "senior", "team_type": "club"},
    {"team": "al nassr", "number": 7, "start_season": "2022/23", "end_season": None, "competition_level": "senior", "team_type": "club"},
    {"team": "portugal", "number": 17, "start_season": "2003/04", "end_season": "2006/07", "competition_level": "senior", "team_type": "national_team"},
    {"team": "portugal", "number": 7, "start_season": "2007/08", "end_season": None, "competition_level": "senior", "team_type": "national_team"},
]

YOUTH_SHIRT_HISTORY = [
    {"team": "portugal u17", "number": 7, "competition_level": "youth", "team_type": "youth_national_team"},
    {"team": "portugal u21", "number": 11, "competition_level": "youth", "team_type": "youth_national_team"},
    {"team": "portugal olympic", "number": 7, "competition_level": "youth", "team_type": "olympic_team"},
]

ALIASES = {
    "sporting": "sporting cp", "sporting lisbon": "sporting cp", "sporting clube de portugal": "sporting cp",
    "man utd": "manchester united", "man united": "manchester united", "manchester utd": "manchester united",
    "real": "real madrid", "juve": "juventus", "al-nassr": "al nassr", "al nassr fc": "al nassr",
    "portugal national team": "portugal", "portugal nt": "portugal", "portugal olympic team": "portugal olympic",
}


def normalize_team(team: Optional[str]) -> Optional[str]:
    if not team:
        return None
    key = " ".join(team.lower().replace("_", " ").split())
    return ALIASES.get(key, key)


def get_jersey_history(competition_level: str = "all") -> dict:
    if competition_level not in {"all", "senior", "youth"}:
        raise ValueError("competition_level must be all, senior, or youth")
    records = SENIOR_SHIRT_HISTORY + YOUTH_SHIRT_HISTORY if competition_level == "all" else (SENIOR_SHIRT_HISTORY if competition_level == "senior" else YOUTH_SHIRT_HISTORY)
    return {
        "player": "Cristiano Ronaldo",
        "scope": "documented squad-number history; not every individual kit variant",
        "competition_level": competition_level,
        "count": len(records),
        "items": [entry.copy() for entry in records],
        "identity_warning": "A matching shirt number does not prove the player is Cristiano Ronaldo. Confirm team, season, match, visual track continuity and source footage.",
    }


def identify_jersey_candidate(observed_number: int, team: Optional[str] = None,
                              season: Optional[str] = None, competition_level: str = "senior") -> dict:
    if observed_number < 0 or observed_number > 99:
        raise ValueError("Jersey number must be between 0 and 99")
    if competition_level not in {"senior", "youth"}:
        raise ValueError("competition_level must be senior or youth")
    history = SENIOR_SHIRT_HISTORY if competition_level == "senior" else YOUTH_SHIRT_HISTORY
    normalized_team = normalize_team(team)
    matches = [entry.copy() for entry in history if entry["number"] == observed_number]
    if normalized_team:
        matches = [m for m in matches if m["team"] == normalized_team]
    if season:
        matches = [m for m in matches if m.get("start_season") is None or
                   (m["start_season"] <= season and (m.get("end_season") is None or season <= m["end_season"]))]
    if not matches:
        return {"candidate": "not_supported_by_known_shirt_history", "review_status": "unconfirmed",
                "observed_number": observed_number,
                "context": {"team": normalized_team, "season": season, "competition_level": competition_level},
                "matching_history": [], "warning": "No matching Ronaldo shirt-history entry. Do not assign Ronaldo identity."}
    context_complete = bool(normalized_team and season)
    return {"candidate": "cristiano_ronaldo_possible",
            "review_status": "strong_contextual_hint" if context_complete else "ambiguous_number_match",
            "observed_number": observed_number,
            "context": {"team": normalized_team, "season": season, "competition_level": competition_level},
            "matching_history": matches,
            "warning": "Jersey number is supporting evidence only; verify kit, match context, track continuity and source footage."}
