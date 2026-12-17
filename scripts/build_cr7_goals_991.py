#!/usr/bin/env python3
"""Build per-goal CR7 archive (991) from two public sources, cross-checked.

Primary structured source: messivsronaldo.app page-data JSON (991 records,
minute/type/where/videoLink per goal). Cross-check: Wikipedia
'List of senior career goals by Cristiano Ronaldo' wikitext table
(number/date/team/opponent/score/result/competition, rowspan-expanded).
No invented fields: mismatches are reported, gaps stay empty.
"""
import csv, json, re, sys, urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path.home() / "workspace/cr7-intelligence"
OUT = ROOT / "data"
MVR_URL = "https://www.messivsronaldo.app/page-data/ronaldo-all-goals/page-data.json"
MVR_PAGE = "https://www.messivsronaldo.app/ronaldo-all-goals/"
WIKI_API = ("https://en.wikipedia.org/w/api.php?action=parse"
            "&page=List_of_senior_career_goals_by_Cristiano_Ronaldo"
            "&prop=wikitext&format=json&formatversion=2")
WIKI_PAGE = "https://en.wikipedia.org/wiki/List_of_senior_career_goals_by_Cristiano_Ronaldo"
UA = {"User-Agent": "CR7Intelligence-research/1.0 (personal project)"}

def fetch(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()

def clean_wiki(cell):
    s = cell
    s = re.sub(r"\{\{#invoke:flag\|icon\|[A-Z]+\}\}", "", s)
    s = re.sub(r"\{\{(?:won|lost|draw)\|([^}]+)\}\}", r"\1", s)
    s = re.sub(r"\[\[([^|\]]+)\|([^\]]+)\]\]", r"\2", s)
    s = re.sub(r"\[\[([^\]]+)\]\]", r"\1", s)
    s = re.sub(r"\{\{[^}]+\}\}", "", s)
    s = re.sub(r"<ref[^>]*>.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"'''?", "", s)
    return re.sub(r"\s+", " ", s).strip()

def parse_wiki(wikitext):
    start = wikitext.find("All senior career goals scored by Cristiano Ronaldo")
    table = wikitext[start:]
    end = table.find("\n|}")
    table = table[:end]
    rows, carry = [], {}  # col -> [remaining, value]
    for chunk in re.split(r"\n\|-", table):
        cells = []
        for line in chunk.splitlines():
            line = line.strip()
            if line.startswith("!") and 'scope="col"' not in line:
                cells.append(re.sub(r'^scope="row"\s*\|?\s*', "", line[1:].strip()))
            elif line.startswith("|") and not line.startswith("|+") and not line.startswith("{|"):
                # inline || splits
                parts = line[1:].split("||")
                cells.extend(p.strip() for p in parts)
        # header / empty chunks (number cell may carry style attrs)
        first = re.sub(r'^(?:style="[^"]*"\s*\|?\s*)', "", cells[0]) if cells else ""
        if not cells or not re.fullmatch(r"\d+", clean_wiki(first) or "x"):
            continue
        cells[0] = first
        parsed = []
        for c in cells:
            m = re.match(r'(?:rowspan="(\d+)")?\s*(?:style="[^"]*")?\s*'
                         r'(?:align="?center"?)?\s*(?:style="[^"]*")?\s*\|?\s*(.*)', c, re.S)
            span = int(m.group(1)) if m and m.group(1) else 1
            val = clean_wiki(m.group(2) if m else c)
            parsed.append((span, val))
        # expand into 8 columns using carry
        row, idx = [None] * 8, 0
        for col in range(8):
            if col in carry and carry[col][0] > 0:
                row[col] = carry[col][1]
                carry[col][0] -= 1
                if carry[col][0] == 0:
                    del carry[col]
            elif idx < len(parsed):
                span, val = parsed[idx]; idx += 1
                row[col] = val
                if span > 1:
                    carry[col] = [span - 1, val]
        rows.append(row)
    return rows

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    mvr = json.loads(fetch(MVR_URL))["result"]["pageContext"]["goals"]
    wiki_text = json.loads(fetch(WIKI_API))["parse"]["wikitext"]
    wiki = parse_wiki(wiki_text)
    print(f"messivsronaldo records: {len(mvr)}  wikipedia rows: {len(wiki)}")
    wiki_by_no = {}
    for r in wiki:
        try:
            wiki_by_no[int(r[0])] = r
        except (TypeError, ValueError):
            pass

    records, mismatches = [], []
    for g in sorted(mvr, key=lambda x: x["number"]):
        n = g["number"]
        date = f"{g['year']}-{g['month']}-{g['day']}"
        w = wiki_by_no.get(n)
        if w:
            # wiki: No, Date, Venue, Team, Opponent, Score, Result, Competition
            from datetime import datetime
            try:
                wdate = datetime.strptime(w[1], "%d %B %Y").strftime("%Y-%m-%d")
            except Exception:
                wdate = w[1]
            if wdate != date:
                mismatches.append({"goal": n, "field": "date", "mvr": date, "wiki": wdate})
            wt = (w[3] or "").lower().replace("-", " ")
            gt = g["team"].lower().replace("-", " ")
            if wt and wt not in gt and gt not in wt:
                mismatches.append({"goal": n, "field": "team", "mvr": g["team"], "wiki": w[3]})
        body = {"right": "Right foot", "left": "Left foot", "head": "Header",
                "other": "Other"}.get(g["type"], g["type"])
        where = g["where"] or ""
        records.append({
            "goal_number": n,
            "date": date,
            "season": g["season"],
            "team": g["team"],
            "opponent": g["opponent"],
            "competition": g["competition"],
            "round": g["round"] or "",
            "minute": g["goalTime"],
            "score_before": g["scoreBefore"],
            "score_at_goal": (w[5] if w else ""),
            "result": (w[6] if w else f"{g['scoreTeam']}–{g['scoreOpponent']}"),
            "venue": (w[2] if w else ", ".join(x for x in [g["stadium"], g["city"], g["country"]] if x)),
            "home_away": g["homeAway"],
            "goal_type": where,
            "body_part": body,
            "penalty": "yes" if where == "penalty" else "no",
            "free_kick": "yes" if where == "free-kick" else "no",
            "assist": g["assistedBy"] or "",
            "shirt_number": g["shirt"],
            "video_url": g["videoLink"] or "",
            "video_url_alt": g["videoLink2"] or "",
            "goal_page_url": "https://www.messivsronaldo.app" + g["path"],
            "source_url": MVR_PAGE,
            "crosscheck_source_url": WIKI_PAGE,
            "verification_status": "source_checked/review_pending",
            "notes": "Video link as listed by source (YouTube, may not be official channel); "
                     "Opta counts 990 (Al Faisaly own-goal dispute), league/club count 991.",
        })

    fields = list(records[0].keys())
    with open(OUT / "cr7_goals_991.csv", "w", newline="", encoding="utf-8") as f:
        wr = csv.DictWriter(f, fieldnames=fields); wr.writeheader(); wr.writerows(records)
    (OUT / "cr7_goals_991.json").write_text(json.dumps(
        {"generated_from": [MVR_URL, WIKI_PAGE], "count": len(records),
         "per_team": dict(Counter(r["team"] for r in records)),
         "video_link_count": sum(1 for r in records if r["video_url"]),
         "wiki_rows": len(wiki), "mismatches": mismatches, "goals": records},
        ensure_ascii=False, indent=1), encoding="utf-8")
    print("per_team", Counter(r["team"] for r in records))
    print("video links", sum(1 for r in records if r["video_url"]))
    print("mismatches", len(mismatches), mismatches[:10])
    # also copy JSON into frontend public data for archive UI
    pub = ROOT / "cr7-intelligence-v2/public"
    pub.mkdir(exist_ok=True)
    (pub / "cr7_goals_991.json").write_text(json.dumps(records, ensure_ascii=False), encoding="utf-8")
    print("wrote", OUT / "cr7_goals_991.csv")

if __name__ == "__main__":
    main()
