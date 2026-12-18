# CR7 991 goal timing calibration — started 18 Dec 2026 ~02:54 Dhaka
Boss order: all 991 goal videos dekhe goal moment thik kora.
Scope: 991 goals, 343 unique YouTube videos, 975 with source t=, 16 without.
Already hand-checked (6): #649 +3.5, #102 +3.0, #295 +5.5, #600 +4.5, #605 +5.0, #991 -4.2
Method per goal: download section t-6..t+20 (worst mp4), 1fps labeled frame sheet,
visual read, goal moment = ball in net / celebration start. Failures recorded honestly.
Batches: iconic-remaining, 001-100, 101-200, 201-300 running first; then 301-991.
Results JSON per batch in this folder; merge into src/liveAnalysis.js overrides when verified.

## DONE 18 Dec 2026 ~04:50 Dhaka
991/991 goals frame-checked, 0 failed. Iconic 60/60. Median offset +6.5s,
10 negative (source t after goal), worst #533 -23.5s. 58 goals use alt video
(primary geo-blocked) — app now loads calibrated video. Merged into
src/calibrationData.js; segment = goal_time-8 .. goal_time+7, scan SIUU at
exact goal_time. Replay: loadVideoById segment + explicit seek + delayed
verify + scan sync restart. CR7 SHIRT label clarified. Iconic->Goal Lab
select shows only 60 iconic (+SHOW ALL 991 button).
Build pass, live sync + segment tests pass. Pushed to GitHub main via
connector snapshot (boss allowed) to trigger Vercel deploy.

## Live-vs-replay audit 18 Dec 2026 (boss order)
991/991 goal videos frame-checked again (1fps sheets goal-8..goal+6, segment
start/goal/end judged live vs replay). Counts: start live_attempt 555,
celebration 149, prev_goal 116, other 101, replay 63, crowd 7; goal live 966,
replay 25; end celebration 633, replay 186, live_play 116, other 56.
19 replay goals corrected to live goal_time in src/calibrationData.js
(190,231,302,443,533,534,579,583,655,684,746,774,783,793,814,829,838,859,901)
plus timing fixes 307,502 and #991 live 1072.5. Unresolved 6 with no live
footage in source: 482,780,781,784,785,791 (need alternate video).
Segment rule changed: start at attempt clip start (source_t, 2.5-6s buildup),
end goal+3 celebration; SIUU at celebration phase after goal; segment-end
pause enforcer re-pauses YouTube until stopped. Per-goal verdicts:
live-audit-*.json in this folder.

## SIUU jump audit 18 Dec 2026 (boss order)
991/991 goals frame-checked (1fps sheets goal-2..goal+14, every sheet read
visually). SIUU jump visible in source clip: 103 goals — graphic fires
exactly at jump second (src/siuuData.js), segment end extended to landing.
No jump in footage: 888 (no_siuu_celebration 563, replay_cut 195,
next_clip_cut 74, crowd_cut 47, not_visible 9) — graphic after goal in
celebration (boss approved). Per-goal verdicts: siuu-audit-*.json.
