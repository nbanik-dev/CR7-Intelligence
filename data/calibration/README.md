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
