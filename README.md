# CR7 Intelligence

Evidence-first CR7 991 goals research workspace. Independent fan/research project — not affiliated with Cristiano Ronaldo, his clubs, leagues, or representatives. Upload only footage you own or are authorized to process.

## What works

- **991 per-goal archive** (`data/cr7_goals_991.csv` / `.json`): goal 1–991 chronological — date, team, opponent, competition, minute, body part, assist, shirt number, YouTube video link (976 with timestamp). Per-team exact: Real Madrid 450, Portugal 146, Manchester United 145, Al Nassr 144, Juventus 101, Sporting CP 5 = 991. Status: `source_checked/review_pending`. Opta counts 990 (Al Faisaly own-goal dispute); league/club count is 991.
- **Iconic 60** (`data/iconic_goals.json`): Real Madrid 30 + Manchester United 20 + Portugal 10, each with intelligence (observed/inferred labelled) and a closing WHY HE IS THE BEST section tied to that goal's evidence.
- **Goal Lab**: goal select → video link/embed cue + Live Intelligence panel; local video upload → frame extraction (FFmpeg), YOLO detection/tracking, evidence frames, pitch calibration, event timeline, human detection review + bbox correction, reviewed YOLO dataset export.
- **Dataset QA dashboard**: image/label validation, duplicates, class distribution, leakage-safe splits, QA report.
- **Jersey history**: senior + youth team/season/number records (Sporting 28, Real Madrid 9 then 7, Portugal 17 then 7, U17 7, U21 11, Olympic 7) with identity-hint endpoint — a hint, never identity proof, not face recognition.
- **Live frame analysis** endpoint + official video library (UEFA / Manchester United collections).
- Training readiness gate, metrics parser, model registry (synthetic proof only — no fake metrics).

## Honest limits

- No face-recognition / Ronaldo identity AI. Identity = jersey context + human tag.
- No licensed CR7 match footage bundled; per-goal video links point to YouTube.
- General COCO YOLO model (weights not in repo — download `yolov8n.pt` to `backend/models/`); aerial/broadcast-distance detection is weak until football-specific training on labelled data.
- No validated xG / biomechanics / shot-speed science; speed estimate only with pitch calibration, labelled with method + uncertainty.
- Local prototype: SQLite, no auth/roles/cloud queues. Do not expose publicly without hardening.

## Run

```bash
# backend
cd backend && python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --port 8000
# frontend (second terminal, repo root)
npm install && npm run dev   # http://localhost:5173
```

Optional detector: place YOLO weights at `backend/models/yolov8n.pt` or set `YOLO_MODEL_PATH`. Optional API token guard: `CR7_API_TOKEN`.

## Tests

```bash
for t in tests/test_*.py; do backend/.venv/bin/python "$t"; done
node tests/test_live_sync.mjs
npm run build
```

Labels used everywhere: Observed / Detected / Human-reviewed / Measured / Inferred. The system never claims to know what Ronaldo was thinking.

## Live AI Box model
Primary detector: YOLO11n (Ultralytics, AGPL-3.0) ONNX running in the
browser via onnxruntime-web (WebGPU, WASM fallback), model served from
Hugging Face (`unileon-robotics/YOLO11-ONNX`, AGPL-3.0). If it fails to
load, the box falls back to TensorFlow.js COCO-SSD lite. General COCO
model: person/ball boxes only, no identity recognition.
