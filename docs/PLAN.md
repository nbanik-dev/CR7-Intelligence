# CR7 Intelligence — Build Plan (17 Dec 2026)

Boss instruction: run as README says, keep existing pipeline/features as-is,
only build the missing parts. This plan maps README §14 Phases 1–6 to concrete
steps on this machine: CPU-only VM (no GPU), no YOLO weights bundled, no
verified 991 archive, no licensed footage archive.

## Already working (verified 17 Dec 2026, see RUNBOOK.md)
React+Vite frontend build; FastAPI+SQLite backend; video upload → FFmpeg frame
extraction; annotations; detection review + bbox editor; YOLO dataset export;
pitch calibration (homography); goal metadata import/list.

## Phase 1 — Dataset QA Dashboard  [BUILDING NOW — feasible fully on CPU]
1. Pure QA logic module `backend/app/dataset_qa.py`:
   image/label pair validation, missing label/image, invalid class ID,
   malformed lines, zero-area + out-of-bounds boxes, empty labels,
   class distribution, exact-duplicate (SHA-256) and near-duplicate
   (average-hash Hamming) frame detection, provenance by source video/match,
   leakage-safe train/val/test split by source group (never split a group),
   reviewer coverage from detection reviews.
2. Endpoints: QA on a job's reviewed dataset, QA on an uploaded YOLO zip,
   clearly-labelled synthetic-fixture QA (demo/test only), QA report JSON.
3. Frontend panel: run QA, see issues/distribution/duplicates/split, download report.
4. Tests with synthetic fixtures (labelled synthetic).

## Phase 2 — Model Training and Evaluation  [SCAFFOLD ONLY — honest limits]
Feasible now: training config validation, job records, a runner that fails
clearly when dataset/weights/Ultralytics/compute are missing, metrics parsing
from a real results.csv, model registry table.
NOT feasible honestly now: actual training (no dataset, no weights, CPU-only,
Ultralytics not installed), precision/recall/mAP claims, baseline comparison.
No fake metrics, ever. Real training needs: QA-passed dataset (Phase 1),
licensed weights/runtime, GPU or long CPU run accepted by boss.

## Phase 3 — Football-specific vision  [BLOCKED on data/weights]
Needs licensed football footage dataset + detector weights; benchmark
player/referee/goalkeeper/ball separately; tracking/camera-cut handling.
Buildable later once boss supplies footage rights + weights.

## Phase 4 — Goal event understanding  [BLOCKED on labels]
Needs human-verified event labels linked to timestamps/evidence. Annotation UI
exists; event classifier needs labelled dataset first.

## Phase 5 — Evidence-based analysis  [BLOCKED on calibration quality]
Measurements only when calibration + tracking quality support them, with
uncertainty. Homography exists; shot/xG/biomechanics claims are NOT built.

## Phase 6 — Verified 991 archive + production  [BLOCKED on sources/rights]
Needs reliable licensed source-linked records for all 991, independent review,
auth/roles/queues/cloud/monitoring/backups/security review, real-footage E2E.
Goal import exists; archive itself is not included and not claimed.

## Order
Phase 1 → Phase 2 scaffold → (boss supplies dataset/weights/footage) →
Phase 2 real training → Phase 3 → 4 → 5 → 6.

## Gap-fix update (17 Dec 2026)
Detection: DONE (yolov8n COCO default + ultralytics/torch CPU, E2E proof).
Training: synthetic proof DONE (3 epochs, real results.csv, registry).
Archive: aggregate/milestone seed DONE; per-goal verified archive BLOCKED on sources.
Identity: human track-tag DONE; AI recognition BLOCKED (no identity model/data).
Events/science: calibrated speed estimate + inferred candidates DONE; xG etc BLOCKED.
Hardening: token guard + rate limit DONE; production BLOCKED (auth/queues/cloud).

## Update 17 Dec 2026 — alternative footage
Stock-footage validation done (Mixkit free license): COCO detector strong on
close player/ball, fails aerial. Football-specific data path started with
CC BY 4.0 box2boxcam subset + QA + tiny fine-tune proof. Next: finish dataset
download (resume script), train on full train split, evaluate on held-out
test split, compare vs COCO baseline on stock clips. Jersey club+season+number
context added for human tagging. Still blocked: CR7 identity AI (not built),
verified per-goal 991 archive, licensed CR7 footage, production deployment.

## Update 17 Dec 2026 — 991 per-goal archive DONE (source_checked/review_pending)
991/991 records + 991 video links, team sums exact, imported to backend, searchable in UI.
Live Analysis Player: goal video embed on top, insight panel; local/stock video canvas overlay sync proof.
Remaining: official-channel verification of video links, 8 date mismatches, per-goal human review to move pending→verified.
