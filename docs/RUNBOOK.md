# CR7 Intelligence — Runbook (verified 17 Dec 2026)

Project root: `~/workspace/cr7-intelligence/cr7-intelligence-v2/`
Original zip untouched: `~/workspace/user/files/CR7_Intelligence_v5_Full_README_Updated.zip`
Plan: `~/workspace/cr7-intelligence/PLAN.md`

## Start (two terminals)
Backend (port 8000):
```bash
cd ~/workspace/cr7-intelligence/cr7-intelligence-v2/backend
.venv/bin/uvicorn app.main:app --port 8000
```
Frontend (port 5173, dev):
```bash
cd ~/workspace/cr7-intelligence/cr7-intelligence-v2
npm run dev
```
Open http://localhost:5173 — API base defaults to http://localhost:8000
(`VITE_API_URL` in `.env.example`). Health: http://localhost:8000/api/v1/health
Production build: `npm run build` then `npm run preview`.

Fresh install: backend `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`;
frontend `npm install`. FFmpeg/ffprobe must be on PATH (verified present).

## What boss sees in UI
Goal Lab (upload video → RUN ANALYSIS → frames, calibration, detection review,
bbox editor, annotations, YOLO export) + new **Dataset QA Dashboard** section:
RUN SYNTHETIC QA DEMO / QA CURRENT JOB DATASET / QA YOLO ZIP /
CHECK TRAINING READINESS / DOWNLOAD QA REPORT.

## Verified (actual output read, not just exit codes)
- Frontend `npm install` + `npm run build` PASS (721→725 kB JS, chunk-size warning only).
- Backend venv install PASS (fastapi 0.115.6, opencv 4.14, numpy 2.5.5).
- Existing pipeline test (`tests/test_existing_pipeline.py`, synthetic testsrc2 video):
  health, goals import/list, analyze→frames_ready (6 frames @2fps, 3s video),
  frame fetch, annotations CRUD, review/export honest 404/409 when empty, calibrate 200.
- Phase 1+2 test (`tests/test_phase1_phase2.py`, synthetic fixtures labelled):
  planted defects caught (invalid class, out-of-bounds, missing image/label),
  zero-area/malformed, exact duplicates, leakage-safe split by source group,
  clean dataset passes, zip QA, job QA honest-empty, training gate BLOCKED with
  reasons, metrics CSV parsing, model registry CRUD + bad-weights rejection.
- Live smoke: uvicorn + vite preview both served; health + synthetic QA responded.

## Bugs fixed
1. `backend/app/main.py` goals import crashed: sqlite cannot bind `HttpUrl`
   → `model_dump(mode="json")`.
2. `backend/app/main.py` frame endpoint: job_id path traversal guard
   (resolved path must stay under frames storage).
3. `backend/app/dataset_qa.py` split balancing left test empty on small
   group counts → fill by ratio to target.

## Built this session (additive; existing pipeline unchanged)
- Phase 1: `backend/app/dataset_qa.py`, endpoints
  `POST /api/v1/jobs/{id}/dataset-qa`, `POST /api/v1/dataset-qa/zip`,
  `POST /api/v1/dataset-qa/synthetic`; frontend QA panel + report download.
- Phase 2 scaffold: `backend/app/training.py`, `POST/GET /api/v1/training/jobs`
  (blocked honestly without dataset/weights/Ultralytics/GPU),
  `POST /api/v1/training/metrics/parse`, `POST/GET /api/v1/models` registry.
- `PLAN.md` mapping README Phases 1–6 to feasible/blocked steps.

## NOT verified / still missing (honest)
- YOLO detection/tracking: weights NOT bundled, Ultralytics NOT installed,
  `YOLO_MODEL_PATH` unset → detections empty by design. No Ronaldo recognition.
- Real footage: only synthetic testsrc2 video tested. No licensed footage.
- Verified 991 archive: NOT included, NOT claimed. Goal import is metadata only.
- Real training/metrics: none run, none faked. CPU-only VM, no GPU.
- Identity recognition, event classification, shot/xG/biomechanics: not built.
- Production hardening: no auth/roles/queues/cloud/monitoring/backups.
  Local prototype only — do not expose publicly as-is (no authentication).
- UI screenshot: not captured (build + live serve + code/API-path check only).

## Gap fixes (17 Dec 2026, boss: "Gap ta thik koren")
- Detection FIXED: ultralytics 8.4.244 + torch 2.5.1+cpu installed in backend
  venv (PyPI CUDA wheel download truncated; CPU index used). `backend/models/
  yolov8n.pt` (COCO general model, AGPL-3.0 — see models/README.md) is the
  default detector; override with YOLO_MODEL_PATH. Proof: bus.jpg sample
  (ultralytics.com) → bus 0.873 + 3 persons; analyze E2E on bus video →
  detection_complete, 16 detections, 4 tracks. NOT football/CR7-specific;
  ball detection unreliable.
- Training proof FIXED (synthetic only): 32-image SYNTHETIC shapes dataset
  (`scripts/make_synthetic_dataset.py`, QA passed), 3 epochs CPU imgsz320,
  results.csv in `backend/storage/runs/synthetic_proof/` — precision 0.784,
  recall 1.0, mAP50 1.0, mAP50-95 0.784 ON SYNTHETIC SHAPES ONLY. Registered
  as `yolov8n-synthetic-proof-v1`. Says nothing about real football.
- 991 archive PARTIAL: `POST /api/v1/archive/seed` imports 11 aggregate +
  1 milestone records (team totals sum 991, competition split, #990-991 vs
  Al Fayha 2026-12-16), status=aggregate/milestone, provenance noted.
  UI: SEED AGGREGATE ARCHIVE button. NOT 991 individual verified records.
- Identity PARTIAL (human only): `POST /jobs/{id}/track-tags` — human tags a
  track "Ronaldo (human-confirmed)"; source=human_tag_not_ai_recognition.
  No AI identity recognition exists.
- Event/sports-science PARTIAL (labelled): `POST /jobs/{id}/insights` —
  speed estimates from calibrated homography tracks (method+uncertainty),
  ball-to-goal shot/goal candidates (inferred, needs human confirmation).
  Tested synthetic: 5.0 m/s exact, 1 candidate. No xG/biomechanics/spin.
- Hardening PARTIAL: CORS localhost-only (already), upload ext+500MB limit
  (already), optional CR7_API_TOKEN guard on mutating endpoints (401 tested),
  per-IP rate limit CR7_RATE_LIMIT_PER_MIN (default 120). Still local
  prototype: no user accounts/roles/queues/cloud/backups. Do not expose.
- Tests: existing pipeline (updated for detector-on), phase1+2, gap fixes —
  ALL PASS. Frontend build PASS.
- Still blocked: CR7 identity AI, verified per-goal 991 archive, licensed
  real footage validation, football-specific detector quality, production
  deployment. Needs boss-supplied footage rights/dataset + source records.

## Alternative footage test (17 Dec 2026, boss approved)
- Sources/license/results: `~/workspace/cr7-intelligence/FOOTAGE_SOURCES.md`.
  Mixkit Stock Video Free License clips in `backend/storage/test_footage/`:
  #2921 player close-up (12.6s) + #1613 aerial night courts (20s).
- Analyze results (`storage/test_footage/stock_footage_results.json`, evidence
  frames in `storage/test_footage/evidence/`): close clip 25 frames,
  person 22/25, sports ball 20/25, tracks ball+person; aerial clip 40 frames,
  person 0, ball 0, 3 false "airplane" — COCO yolov8n fails at aerial distance.
- Dataset: box2boxcam CC BY 4.0 (HF, no account) subset downloaded slowly:
  14 train images/13 labels, QA report in dataset folder (1 missing label
  flagged, near-duplicates found). Resume: `scripts/fetch_football_dataset.py`.
  Roboflow sets need account/API key — not signed up.
- Tiny fine-tune proof on 13 labelled pairs (10/3, 3 epochs CPU, imgsz320):
  results in `storage/football_finetune_proof/runs/proof/results.csv`
  (P 0.996/R 1.0/mAP50 1.0 on 3 near-duplicate close-up val frames — inflated,
  proof of pipeline only, NOT football quality).
- Jersey context: `backend/app/jersey.py` + `GET /api/v1/jersey-context`
  (club+season+number; Sporting 28, Real 2009-10 #9 then 7, Portugal 17 then 7).
  Human-tag suggestion only, no face recognition. UI note in archive section.
- Tests: jersey + existing + phase1/2 + gap ALL PASS; frontend build PASS.

## Per-goal 991 archive + Live Analysis Player (17 Dec 2026)
- Dataset: `data/cr7_goals_991.csv` / `.json` — 991 records, goal_number 1-991 chronological.
  Per-team exact: Real Madrid 450, Portugal 146, Man Utd 145, Al Nassr 144, Juventus 101, Sporting CP 5.
  Fields: date, team, opponent, competition, minute, score/result, venue, body_part, penalty/free_kick, assist, shirt, video_url.
  Sources: messivsronaldo.app page-data (minute/type/video per goal) cross-checked vs Wikipedia
  senior career goals list (991 rows parsed). 10 mismatches listed in JSON (8 one-day date diffs, 2 wiki parse cells).
  Video links: 991/991 YouTube links as listed by source (timestamps where given) — NOT guaranteed official channels.
  Status: source_checked/review_pending. Opta counts 990 (Al Faisaly own-goal dispute); league/club count 991.
- Rebuild: `python3 scripts/build_cr7_goals_991.py` · Import to backend: `backend/.venv/bin/python scripts/import_cr7_goals_991.py`
  (991 upserted as cr7-1..cr7-991, status pending; 13 older aggregate/milestone seed rows remain, total goals table 1004).
- Search API: `GET /api/v1/goals?q=&team=&competition=&year=&status=&limit=` returns {count,total,items}.
- Frontend archive loads `/cr7_goals_991.json`, search team/opponent/competition/year, renders first 100 matches.
  Selecting a goal opens Goal Lab: YouTube embed (nocookie, start time from link) on top + LIVE INTELLIGENCE panel
  (observed shot type/body/minute/assist; inferred why-this-shot labelled, never private thoughts).
- Live overlay proof: LOAD STOCK DEMO button — Mixkit free-license clip + precomputed detections
  (`public/demo-stock.mp4`, `public/demo-stock-detections.json`, 43 detections). Canvas boxes sync by
  currentTime to nearest 2fps sampled frame; insight panel updates during playback.
  Sync logic: `src/liveAnalysis.js`, tested `node tests/test_live_sync.mjs`.
- Tests: `tests/test_cr7_goals_991.py` PASS, live sync PASS, existing/phase/gap/jersey PASS, frontend build PASS.
- Gaps: video links not verified official; 8 date mismatches unresolved; YouTube embed time-sync is start-offset only
  (live overlay sync works on local/stock video); speed only when pitch calibrated; no face ID.

## Iconic 60 (17 Dec 2026)
- Boss ask: Real Madrid + Man Utd 50 iconic + kichu Portugal. Curated 60: Real Madrid 30,
  Manchester United 20, Portugal 10. Criteria: finals, El Clasico, hat-tricks, milestones,
  signature technique. Every pick matched by date+opponent+minute to the 991 dataset; 0 unmatched.
- Files: `data/iconic_goals.json` / `data/iconic_goals.md` (Bangla-friendly, rank/goal#/date/
  team vs opponent/competition/why/video). Rebuild: `python3 scripts/build_iconic_goals.py`.
- Intelligence per iconic goal: observed (shot type/body part/minute/assist/score, from dataset),
  inferred why-shot-worked (labelled, never private thoughts), measured = dataset facts only
  (no invented speed/xG). Closing `why_he_is_best` section per goal: what that goal proves
  (athleticism/heading/clutch/longevity/adaptability...), opinion/inferred labelled.
- Dataset tagged: iconic/iconic_rank/iconic_reason/why_he_is_best/intelligence in
  `data/cr7_goals_991.json` + frontend `public/cr7_goals_991.json`.
- Backend: goals table iconic columns (migration), import carries them,
  `GET /api/v1/goals?iconic=true` returns 60 ordered by iconic_rank.
- Frontend: archive "★ ICONIC 60" filter chip (rank order, ★ ICONIC #n row status);
  Goal Lab Live Intelligence panel shows observed/inferred + WHY HE IS THE BEST at the end.
- Tests: `tests/test_iconic_goals.py` PASS (60, split 30/20/10, API total 60), frontend build PASS.
