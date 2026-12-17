#!/usr/bin/env python3
"""Curate Iconic 60: 50 Real Madrid+Man Utd + 10 Portugal, matched to 991 dataset.
Selection criteria: famous/iconic moments, finals, El Clasico, hat-tricks, milestone
goals, signature technique. Every pick verified by date+opponent+minute in dataset;
unmatched picks are reported, never invented. Intelligence: observed from dataset,
inferred labelled, measured only dataset facts (no invented speed/xG)."""
import json
from collections import Counter
from pathlib import Path

ROOT = Path.home() / "workspace/cr7-intelligence"
DATA = ROOT / "data/cr7_goals_991.json"
PUBLIC = ROOT / "cr7-intelligence-v2/public/cr7_goals_991.json"

# (date, opponent_substr, minute, why_iconic, inferred_why_shot_worked)
PICKS = [
 ("2018-04-03","Juventus","64","Juventus er biruddhe bicycle kick — career er shobcheye famous goal gulor ekta.","Inferred: Carvajal cross e body full rotate kore overhead contact, Buffon position neyar agei ball top corner e — timing ar athleticism ei shot ta banay."),
 ("2018-06-15","Spain","88","World Cup e Spain er biruddhe hat-trick complete kora free-kick, 3-3 equalizer.","Inferred: wall er upor diye dip kora knuckleball trajectory, De Gea late react kore — placement power er cheye beshi kaj koreche."),
 ("2008-01-30","Portsmouth","12","Portsmouth er biruddhe signature knuckleball free-kick.","Inferred: minimal spin e ball unpredictable vabe move kore, keeper read korte pare nai."),
 ("2011-04-20","Barcelona","103","Copa del Rey final e Barcelona r biruddhe extra-time winning header.","Inferred: Di Maria cross e defender er age jump timing, header downward — Valdes er reach er baire."),
 ("2008-04-01","Roma","39","Roma r biruddhe towering Champions League header, onek uchu theke.","Inferred: Scholes cross e late run ar leap height defender der cheye beshi, downward header e power ashe."),
 ("2009-04-15","FC Porto","06","Porto r biruddhe long-range strike, Puskas Award winner.","Inferred: ball settle kore early strike, keeper line theke dure thakay top corner cover korte pare nai."),
 ("2012-04-21","Barcelona","73","Camp Nou te El Clasico winner, 'calma' celebration.","Inferred: Ozil through ball e first touch angle banay, Valdes egiye ashay near-post finish shohoj hoy."),
 ("2013-11-19","Sweden","79","Sweden playoff e hat-trick complete, Portugal ke World Cup e tola.","Inferred: counter-attack e speed diye defender alada kore, left-foot finish e keeper ke commit koray."),
 ("2008-05-21","Chelsea","26","Champions League final e Chelsea r biruddhe opening header.","Inferred: Brown cross e Essien er upor diye leap, far-post header Cech er reach er baire."),
 ("2017-06-03","Juventus","64","Champions League final e Juventus er biruddhe second goal, 4-1 win.","Inferred: Modric cutback e near-post run, Buffon ke wrong-foot kore first-time finish."),
 ("2016-04-12","Wolfsburg","77","Wolfsburg er biruddhe hat-trick free-kick, 2-0 down theke comeback.","Inferred: low free-kick wall er niche diye, keeper jump expect korechilo — placement ei kaj."),
 ("2017-04-18","Bayern Munich","109","Bayern er biruddhe hat-trick complete, Champions League 100+ goal era.","Inferred: Marcelo cutback e open net, positioning defender der majhe gap khuje pay."),
 ("2014-05-24","Atletico Madrid","120","Champions League final e La Decima seal kora penalty.","Inferred: pressure moment e run-up steady rekhe corner placement — technique er cheye composure."),
 ("2015-09-30","Malmo","29","Career er 500th goal, Malmo r biruddhe.","Inferred: Isco through ball e composed finish, milestone moment eo shot selection simple rakhe."),
 ("2017-08-13","Barcelona","80","Supercopa te Barcelona r biruddhe stunning long-range goal.","Inferred: Pique ke cut inside kore far top corner — defender backtrack koray shooting lane khule."),
 ("2016-07-06","Wales","50","Euro semi-final e Wales er biruddhe header, Portugal final e.","Inferred: Guerreiro cross e leap timing, defender der majhe theke highest point e contact."),
 ("2009-05-05","Arsenal","11","Arsenal er biruddhe long-range free-kick, UCL semi-final.","Inferred: distance theke power+ dip, Almunia position vul thakay near post diye dhuke."),
 ("2009-05-05","Arsenal","61","Arsenal counter-attack goal, Park-Ronaldo break.","Inferred: Rooney low cross e full-speed run, first-time finish e defence recover korte pare nai."),
 ("2021-12-02","Arsenal","52","Career er 800th goal, Arsenal er biruddhe Old Trafford e.","Inferred: Rashford cutback e penalty spot theke composed placement."),
 ("2017-05-02","Atletico Madrid","86","Atletico r biruddhe UCL semi hat-trick complete kora goal.","Inferred: Vazquez cutback e late arrival, defence ball-watch koray free finish."),
 ("2021-09-11","Newcastle United","45+2","Man Utd return match e Newcastle er biruddhe first goal.","Inferred: Greenwood shot rebound e keeper er kache theke react kore tap-in — positioning."),
 ("2004-05-22","Millwall","44","FA Cup final e Millwall er biruddhe header, prothom boro trophy goal.","Inferred: Neville cross e far-post arrival, young Ronaldo r aerial timing."),
 ("2009-08-29","Deportivo","35","Real Madrid debut goal, Deportivo r biruddhe penalty.","Inferred: debut pressure e penalty placement corner e, keeper guess vul."),
 ("2009-09-15","FC Zurich","27","Real Madrid er hoye prothom Champions League goal, free-kick.","Inferred: knuckleball technique Madrid eo prothom thekei weapon."),
 ("2013-02-13","Manchester United","30","Purono club Man Utd er biruddhe Bernabeu te header.","Inferred: Di Maria cross e Evra r upor diye hang-time header, De Gea reach pay nai."),
 ("2014-05-04","Valencia","90","Valencia r biruddhe backheel equalizer, 90th minute.","Inferred: Di Maria cross pichone ashay improvised backheel, keeper near-post expect kore nai."),
 ("2012-04-11","Atletico Madrid","24","Atletico r biruddhe long-range free-kick, hat-trick match er shuru.","Inferred: ball dip kore far corner e, Courtois step niyew reach pay nai."),
 ("2018-05-19","Villarreal","32","Real Madrid er hoye shesh goal (450th), Villarreal er biruddhe.","Inferred: Benzema header knockdown e close-range finish — box positioning."),
 ("2022-03-12","Tottenham Hotspur","81","Tottenham er biruddhe hat-trick complete kora winning header.","Inferred: Telles corner e leap ar downward header, Lloris line e atke jay."),
 ("2021-09-29","Villarreal","90+5","Villarreal er biruddhe 95th minute Champions League winner.","Inferred: Lingard knockdown e close range e composed finish, added-time pressure e."),
 ("2021-11-02","Atalanta","90+1","Atalanta r biruddhe stoppage-time volley equalizer.","Inferred: Greenwood layoff e first-time volley, body shape ball er upor rekhe low finish."),
 ("2007-02-24","Fulham","88","Fulham er biruddhe solo run winner, title race e boro goal.","Inferred: halfway theke dribble kore defender der beat, angle theke finish."),
 ("2007-04-10","Roma","44","Champions League e prothom goal, Roma 7-1 match e.","Inferred: Giggs pass e first-time finish, European stage e breakthrough."),
 ("2007-11-27","Sporting CP","90+3","Purono club Sporting er biruddhe stoppage-time free-kick winner.","Inferred: knuckleball dip, keeper wall er pichone theke late dekhe."),
 ("2008-01-12","Newcastle United","88","Man Utd er hoye prothom hat-trick complete kora goal.","Inferred: Rooney backheel e open finish, hat-trick moment positioning diye ashe."),
 ("2008-03-23","Liverpool","79","Liverpool er biruddhe Old Trafford e header goal.","Inferred: Rooney corner e near-post flick header, Reina react korte pare nai."),
 ("2008-03-29","Aston Villa","16","Aston Villa r biruddhe famous backheel goal.","Inferred: corner scramble e improvised backheel, defence ball expect kore nai oi direction e."),
 ("2009-04-25","Tottenham Hotspur","68","Tottenham er biruddhe 2-0 down theke comeback header.","Inferred: Rooney cross e far-post header, momentum shift er goal."),
 ("2009-05-10","Manchester City","17","Manchester derby te free-kick goal.","Inferred: wall er pashe diye dip, Given position theke sore jay."),
 ("2011-01-09","Villarreal","79","Villarreal er biruddhe hat-trick complete, 4-2 comeback win.","Inferred: Kaka pass e left-foot finish, counter speed defence ke khule dey."),
 ("2011-05-07","Sevilla","75","Sevilla r biruddhe four-goal match er shesh goal.","Inferred: Benzema pass e open finish, movement diye marker hariye fele."),
 ("2012-10-03","Ajax","81","Ajax er biruddhe hat-trick complete kora chip finish.","Inferred: Benzema backheel e keeper egiye ashay delicate chip."),
 ("2013-09-17","Galatasaray","90","Galatasaray r biruddhe hat-trick complete, Istanbul e.","Inferred: counter e defender beat kore left-foot finish."),
 ("2014-04-29","Bayern Munich","90","Bayern er biruddhe semi-final free-kick, Allianz e 4-0.","Inferred: wall er niche diye low free-kick, Neuer jump expect korechilo."),
 ("2015-04-05","Granada","38","Granada r biruddhe five-goal match er long-range strike.","Inferred: distance theke early shot, keeper set howar agei ball corner e."),
 ("2015-09-12","Espanyol","20","Espanyol er biruddhe five-goal match, hat-trick complete 20 minute e.","Inferred: Bale cross e left-foot finish, early hat-trick positioning."),
 ("2015-12-08","Malmo","59","Malmo r biruddhe four-goal match er shesh goal.","Inferred: Isco pass e composed finish, box e movement."),
 ("2013-02-26","Barcelona","57","Camp Nou te Copa semi te Barcelona r biruddhe second goal.","Inferred: Di Maria shot rebound/post theke left-foot finish, counter speed."),
 ("2012-01-25","Barcelona","68","Camp Nou te Copa del Rey te Barcelona r biruddhe goal.","Inferred: Ozil through ball e Valdes er pashe diye finish."),
 ("2015-03-10","Schalke","45","Schalke r biruddhe header, European goal record er dike.","Inferred: Coentrao cross e leap header, defender er age contact."),
 ("2017-09-26","Borussia Dortmund","79","Dortmund er biruddhe second goal, away win.","Inferred: Bale cross e first-time finish, near-post run."),
 ("2018-03-06","Paris Saint-Germain","51","PSG r biruddhe Paris e header, UCL knockout win.","Inferred: Vazquez cross e far-post header, keeper cross misjudge kore."),
 ("2012-02-12","Levante","57","Levante r biruddhe long-range hat-trick goal.","Inferred: distance theke dipping shot, keeper line theke egiye chilo."),
 ("2006-06-17","Iran","80","World Cup e prothom goal, Iran er biruddhe penalty.","Inferred: young Ronaldo penalty placement e composure dekhay."),
 ("2012-06-17","Netherlands","74","Euro 2012 te Netherlands er biruddhe winning goal.","Inferred: Nani cross e dummy/cut kore keeper ke bosiye finish."),
 ("2012-06-21","Czech Republic","79","Euro quarter-final e Czech der biruddhe diving header winner.","Inferred: Moutinho cross e low diving header, defender ball-watch kore."),
 ("2016-06-22","Hungary","50","Euro 2016 te Hungary r biruddhe backheel goal.","Inferred: Joao Mario cross pichone, improvised backheel near post e."),
 ("2019-06-05","Switzerland","25","Nations League semi te Switzerland er biruddhe free-kick, hat-trick match.","Inferred: wall er pashe diye curl, Sommer reach pay nai."),
 ("2019-10-14","Ukraine","72","Career er 700th goal, Ukraine er biruddhe penalty.","Inferred: milestone penalty te placement steady."),
 ("2021-09-01","Republic of Ireland","90+6","Ireland er biruddhe stoppage-time winning header, international record match.","Inferred: Mario Rui cross e far-post leap header, added-time pressure e timing."),
]

def why_best(match, why):
    """Closing explanation tied to this goal's evidence. Opinion/inferred, no fake stats."""
    bp, gt, comp, minute = match["body_part"], match["goal_type"], match["competition"], str(match["minute"])
    late = minute.startswith(("88","89","90","103","120"))
    if "bicycle" in why: trait = "athleticism ar technique ekshathe — ei boyosheo overhead kick e perfect contact, jeta khub kom player pare"
    elif "backheel" in why: trait = "improvisation — ball pichone ashle o ek muhurte solution ber kore, creativity pressure eo kaj kore"
    elif bp == "Header": trait = "aerial dominance — leap timing ar hang-time defender der cheye alada level er"
    elif gt == "free-kick": trait = "set-piece mastery — bochorer por bochor free-kick weapon hishebe rekheche"
    elif gt == "penalty": trait = "clutch mentality — shobcheye boro pressure moment eo technique steady thake"
    elif bp == "Left foot": trait = "weak-foot quality — left foot eo match-winning finish, tai defender ek dike force korte pare na"
    elif "hat-trick" in why or "four-goal" in why or "five-goal" in why: trait = "relentless scoring — ek match ei bar bar box e pouche finish, hunger kokhono kome na"
    elif late: trait = "clutch + fitness — match er shesh minute eo speed ar composure dutoi thake"
    elif "return" in why or "Purono club" in why: trait = "adaptability — notun/purono team, notun league, shob jaygay giye abar prove kore"
    elif "500th" in why or "700th" in why or "800th" in why or "record" in why: trait = "longevity — doshok er por doshok top level e goal kore jawa, consistency tai ashol record"
    elif "final" in why.lower() or "semi" in why.lower(): trait = "big-match player — final/semi-final er moto boro stage ei shobcheye beshi deliver kore"
    else: trait = "complete forward — speed, positioning ar finishing ekshathe, tai jekono system ei goal pay"
    return (f"Ei goal ta prove kore: {trait}. "
            f"Evidence: {match['team']} vs {match['opponent']}, {comp}, minute {minute}', {bp} ({gt}). "
            f"(Opinion/inferred — goal er evidence theke, fake stat na.)")


def main():
    payload = json.loads(DATA.read_text())
    goals = payload["goals"]
    by_key = {}
    for g in goals:
        by_key.setdefault((g["date"], g["opponent"], str(g["minute"])), g)
    iconic, unmatched = [], []
    for rank, (date, opp, minute, why, inferred) in enumerate(PICKS, 1):
        match = next((g for (d, o, m), g in by_key.items()
                      if d == date and opp.lower() in o.lower() and m == minute), None)
        if not match:
            unmatched.append({"rank": rank, "date": date, "opponent": opp, "minute": minute,
                              "reason": "No dataset record with this date+opponent+minute"})
            continue
        observed = [
            f"{match['body_part']} finish, {match['goal_type']}, minute {match['minute']}'.",
            f"Score at goal {match['score_at_goal'] or '—'}, final result {match['result']}.",
            f"Assist: {match['assist']}." if match["assist"] else "No assist recorded in dataset.",
            f"Shirt number {match['shirt_number']} ({match['team']}, {match['season']}).",
        ]
        rec = {
            "iconic_rank": rank, "goal_number": match["goal_number"], "date": match["date"],
            "team": match["team"], "opponent": match["opponent"],
            "competition": match["competition"], "minute": match["minute"],
            "why_iconic": why, "why_he_is_best": why_best(match, why), "video_url": match["video_url"],
            "intelligence": {
                "observed": observed,
                "inferred": [inferred],
                "measured": {"minute": match["minute"], "score_at_goal": match["score_at_goal"],
                             "result": match["result"],
                             "note": "Dataset facts only — no invented speed/xG."},
                "evidence_policy": "Observed = dataset. Inferred = labelled interpretation, never Ronaldo's private thoughts.",
            },
        }
        iconic.append(rec)
    split = Counter(r["team"] for r in iconic)
    out = {
        "title": "Iconic 60 — 50 Real Madrid + Manchester United, 10 Portugal",
        "criteria": "Famous/iconic moments: finals, El Clasico, hat-tricks, milestone goals, signature technique. Matched by date+opponent+minute to cr7_goals_991.json; unmatched listed, never invented.",
        "count": len(iconic), "team_split": dict(split), "unmatched": unmatched, "goals": iconic,
    }
    (ROOT / "data/iconic_goals.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
    # Tag dataset + public copy
    tags = {r["goal_number"]: r for r in iconic}
    for g in goals:
        t = tags.get(g["goal_number"])
        g["iconic"] = bool(t)
        g["iconic_rank"] = t["iconic_rank"] if t else None
        g["iconic_reason"] = t["why_iconic"] if t else ""
        g["why_he_is_best"] = t["why_he_is_best"] if t else ""
        g["intelligence"] = ({**t["intelligence"], "why_he_is_best": t["why_he_is_best"]} if t else None)
    DATA.write_text(json.dumps(payload, indent=1, ensure_ascii=False))
    PUBLIC.write_text(json.dumps(goals, ensure_ascii=False))
    # Bangla-friendly markdown
    lines = ["# Iconic 60 — Real Madrid + Man Utd 50, Portugal 10", "",
             f"Team split: {dict(split)} · Total {len(iconic)} · Unmatched {len(unmatched)}", "",
             "Criteria: finals, El Clasico, hat-trick, milestone goal, signature technique. "
             "Prottekta dataset e date+opponent+minute diye match kora — invent kora na.", ""]
    for r in iconic:
        lines += [f"## {r['iconic_rank']}. Goal #{r['goal_number']} — {r['team']} vs {r['opponent']} ({r['date']})",
                  f"- Competition: {r['competition']} · Minute {r['minute']}'",
                  f"- Keno iconic: {r['why_iconic']}",
                  f"- Observed: {' '.join(r['intelligence']['observed'])}",
                  f"- Inferred: {r['intelligence']['inferred'][0]}",
                  f"- WHY HE IS THE BEST: {r['why_he_is_best']}",
                  f"- Video: {r['video_url']}", ""]
    if unmatched:
        lines += ["## Unmatched", *[f"- {u}" for u in unmatched]]
    (ROOT / "data/iconic_goals.md").write_text("\n".join(lines))
    print("iconic", len(iconic), dict(split), "unmatched", unmatched)

if __name__ == "__main__":
    main()
