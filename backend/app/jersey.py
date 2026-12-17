"""Ronaldo shirt-number context: club + season -> number.

Boss correction (17 Dec 2026): Ronaldo was NOT always #7.
This table only suggests which shirt number to look for in footage of a
given club/season so a HUMAN can confirm and tag a track. It is not face
recognition and never claims automatic identity: another player can wear
the same number in a different season, and numbers change within careers.
Source note: widely reported career shirt numbers (Sporting CP 28,
Manchester United 7, Real Madrid 9 in 2009-10 then 7 from 2010-11 after
Raul left, Juventus 7, Manchester United return 7, Al Nassr 7,
Portugal 17 in early caps then 7). Verify against match footage before
tagging; treat as guidance, not proof of identity.
"""

# (club keys, season start year inclusive, season end year inclusive, number, note)
# Season given as start year, e.g. 2009 means 2009-10.
ENTRIES = [
    {"club": "Sporting CP", "aliases": ["sporting", "sporting cp", "sporting lisbon"],
     "season_from": 2002, "season_to": 2003, "number": 28,
     "note": "Debut club; wore 28, not 7."},
    {"club": "Manchester United", "aliases": ["manchester united", "man utd", "man united", "mufc"],
     "season_from": 2003, "season_to": 2008, "number": 7,
     "note": "First spell; given the iconic 7 shirt."},
    {"club": "Real Madrid", "aliases": ["real madrid", "madrid", "rmcf"],
     "season_from": 2009, "season_to": 2009, "number": 9,
     "note": "First season 2009-10 wore 9 because Raul had 7."},
    {"club": "Real Madrid", "aliases": ["real madrid", "madrid", "rmcf"],
     "season_from": 2010, "season_to": 2017, "number": 7,
     "note": "Took 7 from 2010-11 after Raul left."},
    {"club": "Juventus", "aliases": ["juventus", "juve"],
     "season_from": 2018, "season_to": 2020, "number": 7, "note": "Wore 7 in Turin."},
    {"club": "Manchester United", "aliases": ["manchester united", "man utd", "man united", "mufc"],
     "season_from": 2021, "season_to": 2022, "number": 7,
     "note": "Return spell; Cavani switched to 21 so Ronaldo took 7."},
    {"club": "Al Nassr", "aliases": ["al nassr", "al-nassr", "alnassr"],
     "season_from": 2022, "season_to": 2100, "number": 7, "note": "Wears 7 in Saudi Arabia."},
    {"club": "Portugal", "aliases": ["portugal", "selecao", "selecão"],
     "season_from": 2003, "season_to": 2006, "number": 17,
     "note": "Early caps wore 17 (Luis Figo had 7)."},
    {"club": "Portugal", "aliases": ["portugal", "selecao", "selecão"],
     "season_from": 2007, "season_to": 2100, "number": 7,
     "note": "Portugal 7 since after the 2006 World Cup era."},
]

WARNING = ("Suggestion only: club+season+number narrows which shirt to look for. "
           "A human must confirm against footage before tagging a track as Ronaldo. "
           "This is not face recognition and not automatic identity proof.")


def _season_start(season) -> int | None:
    """Accept 2009, '2009', '2009-10', '2009/2010' -> 2009."""
    if season is None:
        return None
    s = str(season).strip()
    digits = ""
    for ch in s:
        if ch.isdigit():
            digits += ch
            if len(digits) == 4:
                break
        elif digits:
            break
    return int(digits) if len(digits) == 4 else None


def lookup(club: str, season=None) -> dict:
    """Return matching entries for club (+season if given)."""
    key = (club or "").strip().lower()
    year = _season_start(season)
    matches = []
    for e in ENTRIES:
        if key not in e["aliases"] and key != e["club"].lower():
            continue
        if year is not None and not (e["season_from"] <= year <= e["season_to"]):
            continue
        matches.append({k: e[k] for k in ("club", "season_from", "season_to", "number", "note")})
    return {
        "club_query": club, "season_query": season, "season_start_year": year,
        "matches": matches,
        "suggested_number": matches[0]["number"] if len(matches) == 1 else None,
        "warning": WARNING,
    }


def suggest_human_tag(club: str, season, observed_number) -> dict:
    """If the number a human read off a shirt matches the context table,
    suggest (never assert) a human-confirmed tag."""
    res = lookup(club, season)
    try:
        observed = int(observed_number)
    except (TypeError, ValueError):
        observed = None
    match = bool(res["suggested_number"] is not None and observed == res["suggested_number"])
    return {
        **res, "observed_number": observed, "number_matches_context": match,
        "suggested_tag": "Ronaldo (human-confirmed)" if match else None,
        "action": ("Human: check the footage; if this is Ronaldo, tag the track. "
                   "Number match alone is not identity proof." if match else
                   "No tag suggested: number does not match this club/season context, "
                   "or context is ambiguous. Human judgement only."),
    }
