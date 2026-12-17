from __future__ import annotations
import csv, io, json, os, shutil, sqlite3, subprocess, uuid, zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import BackgroundTasks, FastAPI, File, HTTPException, UploadFile, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, HttpUrl

ROOT = Path(__file__).resolve().parents[1]
STORAGE = ROOT / "storage"
UPLOADS = STORAGE / "uploads"
FRAMES = STORAGE / "frames"
DB = STORAGE / "cr7_intelligence.sqlite3"
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "500"))
MODELS_DIR = ROOT / "models"
DEFAULT_MODEL = MODELS_DIR / "yolov8n.pt"  # general COCO model, NOT football/CR7-specific

def detector_model_path() -> str:
    env = os.getenv("YOLO_MODEL_PATH", "").strip()
    if env: return env
    return str(DEFAULT_MODEL) if DEFAULT_MODEL.is_file() else ""
for folder in (UPLOADS, FRAMES): folder.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="CR7 Intelligence API", version="0.3.0", description="Evidence-first football video analysis prototype")
_cors = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=_cors, allow_origin_regex=r"https://.*\.vercel\.app", allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

# Local-prototype hardening: optional shared-token guard for mutating endpoints
# (set CR7_API_TOKEN) + simple per-IP rate limit. CORS already localhost-only.
import time as _time
from collections import defaultdict as _dd
from fastapi import Request as _Request
from fastapi.responses import JSONResponse as _JSONResponse
_rate_hits = _dd(list)
@app.middleware("http")
async def _guard(request: _Request, call_next):
    if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        token = os.getenv("CR7_API_TOKEN", "").strip()
        if token and request.headers.get("x-api-token", "") != token:
            return _JSONResponse({"detail": "Missing or wrong X-API-Token"}, status_code=401)
        limit = int(os.getenv("CR7_RATE_LIMIT_PER_MIN", "120"))
        ip = request.client.host if request.client else "unknown"
        now = _time.time(); hits = [t for t in _rate_hits[ip] if now - t < 60]
        if len(hits) >= limit:
            return _JSONResponse({"detail": "Rate limit exceeded"}, status_code=429)
        hits.append(now); _rate_hits[ip] = hits
    return await call_next(request)


def db() -> sqlite3.Connection:
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con


def init_db() -> None:
    with db() as con:
        con.executescript("""
        CREATE TABLE IF NOT EXISTS analysis_jobs (
          id TEXT PRIMARY KEY, filename TEXT NOT NULL, status TEXT NOT NULL,
          created_at TEXT NOT NULL, updated_at TEXT NOT NULL, result_json TEXT,
          error TEXT
        );
        CREATE TABLE IF NOT EXISTS goals (
          goal_id TEXT PRIMARY KEY, match_date TEXT, season TEXT, club TEXT,
          opponent TEXT, competition TEXT, minute TEXT, technique TEXT,
          source_url TEXT NOT NULL, verification_status TEXT NOT NULL DEFAULT 'pending',
          verified_by TEXT, notes TEXT
        );
        CREATE TABLE IF NOT EXISTS annotations (
          id TEXT PRIMARY KEY, job_id TEXT NOT NULL, timestamp_seconds REAL NOT NULL,
          event_type TEXT NOT NULL, note TEXT NOT NULL, created_at TEXT NOT NULL,
          FOREIGN KEY(job_id) REFERENCES analysis_jobs(id)
        );
        CREATE TABLE IF NOT EXISTS detection_reviews (
          id TEXT PRIMARY KEY, job_id TEXT NOT NULL, detection_index INTEGER NOT NULL,
          decision TEXT NOT NULL, corrected_class TEXT, corrected_bbox_json TEXT,
          reviewer_note TEXT NOT NULL DEFAULT '', original_detection_json TEXT NOT NULL,
          created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
          UNIQUE(job_id, detection_index), FOREIGN KEY(job_id) REFERENCES analysis_jobs(id)
        );
        CREATE TABLE IF NOT EXISTS model_registry (
          id TEXT PRIMARY KEY, name TEXT NOT NULL, weights_path TEXT, dataset_version TEXT,
          metrics_json TEXT, created_at TEXT NOT NULL, notes TEXT
        );
        CREATE TABLE IF NOT EXISTS track_tags (
          id TEXT PRIMARY KEY, job_id TEXT NOT NULL, track_id INTEGER NOT NULL,
          label TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'human_tag_not_ai_recognition',
          created_at TEXT NOT NULL, UNIQUE(job_id, track_id),
          FOREIGN KEY(job_id) REFERENCES analysis_jobs(id)
        );
        CREATE TABLE IF NOT EXISTS training_jobs (
          id TEXT PRIMARY KEY, status TEXT NOT NULL, config_json TEXT NOT NULL,
          problems_json TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
        );
        """)
        cols={r[1] for r in con.execute("PRAGMA table_info(goals)")}
        for col,typ in [("iconic","INTEGER NOT NULL DEFAULT 0"),("iconic_rank","INTEGER"),("iconic_reason","TEXT")]:
            if col not in cols: con.execute(f"ALTER TABLE goals ADD COLUMN {col} {typ}")

init_db()


def update_job(job_id: str, status: str, result: dict[str, Any] | None = None, error: str | None = None) -> None:
    now = datetime.now(timezone.utc).isoformat()
    with db() as con:
        con.execute("UPDATE analysis_jobs SET status=?, updated_at=?, result_json=?, error=? WHERE id=?",
                    (status, now, json.dumps(result) if result is not None else None, error, job_id))



def run_analysis(job_id: str, video_path: Path) -> None:
    """Extract timestamped frames and optionally detect/track people and the ball."""
    job_frames = FRAMES / job_id
    job_frames.mkdir(parents=True, exist_ok=True)
    try:
        ffmpeg, ffprobe = shutil.which("ffmpeg"), shutil.which("ffprobe")
        if not ffmpeg or not ffprobe:
            update_job(job_id, "needs_ffmpeg", {
                "stage": "media_validation",
                "message": "Install FFmpeg and FFprobe, then restart the API.",
                "detections": [], "analysis_claims": []
            })
            return

        probe = subprocess.run(
            [ffprobe, "-v", "error", "-show_entries", "format=duration:stream=avg_frame_rate",
             "-of", "json", str(video_path)],
            capture_output=True, text=True, timeout=30
        )
        if probe.returncode:
            raise RuntimeError("Could not read video metadata. Check that the file is valid.")
        metadata = json.loads(probe.stdout or "{}")
        duration = float(metadata.get("format", {}).get("duration") or 0)
        if duration <= 0:
            raise RuntimeError("Video duration is missing or invalid.")

        # Two samples per second, capped to keep local analysis bounded.
        sample_fps = float(os.getenv("SAMPLE_FPS", "2"))
        max_frames = int(os.getenv("MAX_ANALYSIS_FRAMES", "240"))
        command = [
            ffmpeg, "-hide_banner", "-loglevel", "error", "-i", str(video_path),
            "-vf", f"fps={sample_fps},scale='min(1280,iw)':-2",
            "-frames:v", str(max_frames), "-q:v", "3",
            str(job_frames / "frame_%05d.jpg")
        ]
        extracted = subprocess.run(command, capture_output=True, text=True, timeout=600)
        if extracted.returncode:
            raise RuntimeError(extracted.stderr[-1200:] or "Frame extraction failed")
        frame_files = sorted(job_frames.glob("*.jpg"))
        if not frame_files:
            raise RuntimeError("No evidence frames were extracted.")

        detections: list[dict[str, Any]] = []
        model_path = detector_model_path()
        detection_state = "not_configured"
        detection_note = "Frames extracted. Configure a compatible local YOLO model to detect and track objects."
        if model_path and Path(model_path).is_file():
            try:
                from ultralytics import YOLO
                model = YOLO(model_path)
                conf = float(os.getenv("DETECTION_CONFIDENCE", "0.30"))
                for frame_index, frame in enumerate(frame_files):
                    timestamp = round(frame_index / sample_fps, 3)
                    predictions = model.track(
                        source=str(frame), persist=True, tracker="bytetrack.yaml",
                        verbose=False, conf=conf
                    )
                    for prediction in predictions:
                        if prediction.boxes is None:
                            continue
                        names = prediction.names
                        for box in prediction.boxes:
                            cls_id = int(box.cls[0])
                            class_name = str(names.get(cls_id, cls_id))
                            track_id = int(box.id[0]) if box.id is not None else None
                            xyxy = [round(float(v), 2) for v in box.xyxy[0].tolist()]
                            detections.append({
                                "frame": frame.name,
                                "frame_index": frame_index,
                                "timestamp_seconds": timestamp,
                                "class_id": cls_id,
                                "class": class_name,
                                "track_id": track_id,
                                "confidence": round(float(box.conf[0]), 4),
                                "bbox_xyxy": xyxy,
                                "center_xy": [round((xyxy[0]+xyxy[2])/2, 2), round((xyxy[1]+xyxy[3])/2, 2)]
                            })
                detection_state = "tracked"
                detection_note = (
                    "Object detector and ByteTrack ran. Class quality depends on the supplied weights; "
                    "generic COCO weights may miss or misclassify a small football. Review evidence before interpretation."
                )
            except Exception as exc:
                detection_state = "model_error"
                detection_note = f"Detector/tracker could not run: {type(exc).__name__}: {exc}"

        result = {
            "stage": "tracking_complete" if detection_state == "tracked" else "frame_extraction_complete",
            "duration_seconds": round(duration, 3),
            "sampled_frames": len(frame_files),
            "frames_per_second": sample_fps,
            "detection_status": detection_state,
            "detection_note": detection_note,
            "detections": detections,
            "tracked_object_count": len({d["track_id"] for d in detections if d["track_id"] is not None}),
            "frame_manifest": [
                {"filename": f.name, "timestamp_seconds": round(i / sample_fps, 3)}
                for i, f in enumerate(frame_files)
            ],
            "camera_calibration": {"status": "not_calibrated", "pitch_coordinates": None},
            "measurements": [],
            "analysis_claims": [],
            "next_required_steps": [
                "Review player and ball detections against source frames",
                "Submit four visible pitch-corner image coordinates for homography calibration",
                "Validate track identities across occlusion and camera cuts",
                "Only then derive pitch positions, shot geometry, and pressure estimates"
            ]
        }
        update_job(job_id, "detection_complete" if detection_state == "tracked" else "frames_ready", result)
    except Exception as exc:
        update_job(job_id, "failed", error=f"{type(exc).__name__}: {exc}")


class CalibrationRequest(BaseModel):
    # Image coordinates of pitch corners in order: near-left, near-right, far-right, far-left.
    image_points: list[list[float]]
    pitch_length_m: float = 105.0
    pitch_width_m: float = 68.0


@app.post("/api/v1/jobs/{job_id}/calibrate")
def calibrate_job(job_id: str, request: CalibrationRequest):
    """Map detected image-space centers to pitch metres using four manually selected corners."""
    if len(request.image_points) != 4 or any(len(pt) != 2 for pt in request.image_points):
        raise HTTPException(422, "image_points must contain exactly four [x, y] points.")
    if not (80 <= request.pitch_length_m <= 120 and 45 <= request.pitch_width_m <= 90):
        raise HTTPException(422, "Pitch dimensions are outside plausible regulation ranges.")
    with db() as con:
        row = con.execute("SELECT result_json FROM analysis_jobs WHERE id=?", (job_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Job not found")
    if not row["result_json"]:
        raise HTTPException(409, "Analysis has no result to calibrate.")
    try:
        import cv2
        import numpy as np
        source = np.asarray(request.image_points, dtype=np.float32)
        target = np.asarray([
            [0, 0], [request.pitch_length_m, 0],
            [request.pitch_length_m, request.pitch_width_m], [0, request.pitch_width_m]
        ], dtype=np.float32)
        homography = cv2.getPerspectiveTransform(source, target)
        result = json.loads(row["result_json"])
        calibrated = []
        for detection in result.get("detections", []):
            x, y = detection.get("center_xy", [None, None])
            if x is None:
                continue
            point = np.asarray([[[x, y]]], dtype=np.float32)
            mapped = cv2.perspectiveTransform(point, homography)[0][0]
            detection["pitch_xy_m"] = [round(float(mapped[0]), 2), round(float(mapped[1]), 2)]
            calibrated.append(detection)
        result["camera_calibration"] = {
            "status": "calibrated",
            "pitch_length_m": request.pitch_length_m,
            "pitch_width_m": request.pitch_width_m,
            "image_points": request.image_points,
            "method": "four-point planar homography",
            "warning": "Valid only for the selected camera view and a planar pitch region. Recalibrate after camera cuts; verify corner correspondence."
        }
        result["detections"] = calibrated
        result["pitch_mapped_detection_count"] = len(calibrated)
        update_job(job_id, "calibrated", result)
        return {"job_id": job_id, "status": "calibrated", "mapped_detections": len(calibrated), "calibration": result["camera_calibration"]}
    except ImportError:
        raise HTTPException(503, "Install opencv-python-headless and numpy to enable pitch calibration.")
    except Exception as exc:
        raise HTTPException(422, f"Calibration failed: {type(exc).__name__}: {exc}")


@app.get("/api/v1/jobs/{job_id}/frames/{filename}")
def get_evidence_frame(job_id: str, filename: str):
    if not filename.startswith("frame_") or not filename.endswith(".jpg") or "/" in filename or "\\\\" in filename:
        raise HTTPException(400, "Invalid frame filename")
    path = (FRAMES / job_id / filename).resolve()
    if FRAMES.resolve() not in path.parents:
        raise HTTPException(400, "Invalid job id")
    if not path.is_file():
        raise HTTPException(404, "Frame not found")
    from fastapi.responses import FileResponse
    return FileResponse(path, media_type="image/jpeg")


@app.get("/api/v1/health")
def health():
    return {"status": "ok", "service": "cr7-intelligence-api", "ffmpeg_available": bool(shutil.which("ffmpeg")), "detector_configured": bool(detector_model_path()), "detector_model": Path(detector_model_path()).name if detector_model_path() else None, "detector_note": "General COCO YOLO model; not football/CR7-specific, ball detection unreliable"}


@app.post("/api/v1/analyze", status_code=202)
async def analyze_video(background: BackgroundTasks, file: UploadFile = File(...)):
    if not file.filename: raise HTTPException(400, "Filename is required")
    suffix = Path(file.filename).suffix.lower()
    if suffix not in {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"}:
        raise HTTPException(415, "Unsupported video extension")
    job_id = str(uuid.uuid4())
    destination = UPLOADS / f"{job_id}{suffix}"
    size = 0
    try:
        with destination.open("wb") as out:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_UPLOAD_MB * 1024 * 1024:
                    out.close(); destination.unlink(missing_ok=True)
                    raise HTTPException(413, f"Video exceeds {MAX_UPLOAD_MB} MB limit")
                out.write(chunk)
    finally:
        await file.close()
    now = datetime.now(timezone.utc).isoformat()
    with db() as con:
        con.execute("INSERT INTO analysis_jobs(id,filename,status,created_at,updated_at) VALUES(?,?,?,?,?)", (job_id, file.filename, "queued", now, now))
    background.add_task(run_analysis, job_id, destination)
    return {"job_id": job_id, "status": "queued", "message": "Video accepted. Frame extraction will run in the background."}


@app.get("/api/v1/jobs/{job_id}")
def get_job(job_id: str):
    with db() as con: row = con.execute("SELECT * FROM analysis_jobs WHERE id=?", (job_id,)).fetchone()
    if not row: raise HTTPException(404, "Job not found")
    return {"job_id": row["id"], "filename": row["filename"], "status": row["status"], "created_at": row["created_at"], "updated_at": row["updated_at"], "result": json.loads(row["result_json"]) if row["result_json"] else None, "error": row["error"]}


class DetectionReviewRequest(BaseModel):
    detection_index: int
    decision: str
    corrected_class: str | None = None
    corrected_bbox_xyxy: list[float] | None = None
    reviewer_note: str = ""


@app.post("/api/v1/jobs/{job_id}/detection-reviews", status_code=201)
def save_detection_review(job_id: str, request: DetectionReviewRequest):
    if request.detection_index < 0:
        raise HTTPException(422, "detection_index must be zero or greater")
    if request.decision not in {"correct", "false_positive"}:
        raise HTTPException(422, "decision must be correct or false_positive")
    if request.corrected_class is not None and len(request.corrected_class.strip()) > 80:
        raise HTTPException(422, "corrected_class must be 80 characters or fewer")
    if request.corrected_bbox_xyxy is not None:
        if len(request.corrected_bbox_xyxy) != 4 or not all(0 <= v <= 100000 for v in request.corrected_bbox_xyxy):
            raise HTTPException(422, "corrected_bbox_xyxy must contain four non-negative pixel coordinates")
        x1, y1, x2, y2 = request.corrected_bbox_xyxy
        if x2 <= x1 or y2 <= y1:
            raise HTTPException(422, "Bounding box must have positive width and height")
    note = request.reviewer_note.strip()
    if len(note) > 1000:
        raise HTTPException(422, "reviewer_note must be 1,000 characters or fewer")
    with db() as con:
        row = con.execute("SELECT result_json FROM analysis_jobs WHERE id=?", (job_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Analysis job not found")
        result = json.loads(row["result_json"] or "{}")
        detections = result.get("detections", [])
        if request.detection_index >= len(detections):
            raise HTTPException(404, "Detection index not found in this job")
        original = detections[request.detection_index]
        now = datetime.now(timezone.utc).isoformat()
        review_id = str(uuid.uuid4())
        con.execute("""INSERT INTO detection_reviews
          (id,job_id,detection_index,decision,corrected_class,corrected_bbox_json,reviewer_note,original_detection_json,created_at,updated_at)
          VALUES(?,?,?,?,?,?,?,?,?,?)
          ON CONFLICT(job_id,detection_index) DO UPDATE SET decision=excluded.decision,
          corrected_class=excluded.corrected_class,corrected_bbox_json=excluded.corrected_bbox_json,
          reviewer_note=excluded.reviewer_note,original_detection_json=excluded.original_detection_json,updated_at=excluded.updated_at""",
          (review_id, job_id, request.detection_index, request.decision,
           request.corrected_class.strip() if request.corrected_class else None,
           json.dumps(request.corrected_bbox_xyxy) if request.corrected_bbox_xyxy else None,
           note, json.dumps(original), now, now))
        saved = con.execute("SELECT * FROM detection_reviews WHERE job_id=? AND detection_index=?", (job_id, request.detection_index)).fetchone()
    item = dict(saved)
    item["corrected_bbox_xyxy"] = json.loads(item.pop("corrected_bbox_json")) if item.get("corrected_bbox_json") else None
    item["original_detection"] = json.loads(item.pop("original_detection_json"))
    return item


@app.get("/api/v1/jobs/{job_id}/detection-reviews")
def list_detection_reviews(job_id: str):
    with db() as con:
        exists = con.execute("SELECT id FROM analysis_jobs WHERE id=?", (job_id,)).fetchone()
        if not exists:
            raise HTTPException(404, "Analysis job not found")
        rows = con.execute("SELECT * FROM detection_reviews WHERE job_id=? ORDER BY detection_index", (job_id,)).fetchall()
    items = []
    for row in rows:
        item = dict(row)
        item["corrected_bbox_xyxy"] = json.loads(item.pop("corrected_bbox_json")) if item.get("corrected_bbox_json") else None
        item["original_detection"] = json.loads(item.pop("original_detection_json"))
        items.append(item)
    return {"count": len(items), "items": items}


@app.get("/api/v1/jobs/{job_id}/dataset-export")
def export_reviewed_dataset(job_id: str, reviewed_only: bool = Query(True)):
    """Export reviewed detections as a YOLO-format ZIP with source frames and provenance."""
    with db() as con:
        row = con.execute("SELECT result_json FROM analysis_jobs WHERE id=?", (job_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Analysis job not found")
        result = json.loads(row["result_json"] or "{}")
        reviews = {r["detection_index"]: dict(r) for r in con.execute(
            "SELECT * FROM detection_reviews WHERE job_id=?", (job_id,)).fetchall()}

    detections = result.get("detections", [])
    selected = []
    class_names = set()
    for idx, det in enumerate(detections):
        review = reviews.get(idx)
        if review and review["decision"] == "false_positive":
            continue
        if reviewed_only and (not review or review["decision"] != "correct"):
            continue
        bbox = json.loads(review["corrected_bbox_json"]) if review and review.get("corrected_bbox_json") else det.get("bbox_xyxy")
        label = (review.get("corrected_class") if review else None) or det.get("class") or "object"
        if not bbox or len(bbox) != 4:
            continue
        frame_name = det.get("frame")
        frame_path = FRAMES / job_id / str(frame_name)
        if not frame_path.is_file():
            continue
        selected.append((idx, det, review, bbox, str(label), frame_path))
        class_names.add(str(label))

    if not selected:
        detail = "No eligible reviewed detections. Save at least one accepted human review first." if reviewed_only else "No exportable detections were found."
        raise HTTPException(409, detail)

    try:
        import cv2
    except Exception:
        raise HTTPException(503, "OpenCV is required for dataset export. Install backend requirements.")

    classes = sorted(class_names)
    class_ids = {name: i for i, name in enumerate(classes)}
    by_frame = {}
    for item in selected:
        by_frame.setdefault(item[1]["frame"], []).append(item)

    memory = io.BytesIO()
    manifest = []
    with zipfile.ZipFile(memory, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for frame_name, frame_items in by_frame.items():
            frame_path = frame_items[0][5]
            image = cv2.imread(str(frame_path))
            if image is None:
                continue
            height, width = image.shape[:2]
            image_arc = f"images/{frame_name}"
            archive.write(frame_path, image_arc)
            label_lines = []
            for idx, det, review, bbox, label, _ in frame_items:
                x1, y1, x2, y2 = [float(v) for v in bbox]
                x1, x2 = max(0.0, min(width, x1)), max(0.0, min(width, x2))
                y1, y2 = max(0.0, min(height, y1)), max(0.0, min(height, y2))
                if x2 <= x1 or y2 <= y1:
                    continue
                xc, yc = ((x1+x2)/2)/width, ((y1+y2)/2)/height
                bw, bh = (x2-x1)/width, (y2-y1)/height
                label_lines.append(f"{class_ids[label]} {xc:.6f} {yc:.6f} {bw:.6f} {bh:.6f}")
                manifest.append({"detection_index":idx,"frame":frame_name,"timestamp_seconds":det.get("timestamp_seconds"),
                    "class":label,"review_status":"human_reviewed" if review else "unreviewed",
                    "reviewer_note":review.get("reviewer_note","") if review else ""})
            if label_lines:
                archive.writestr(f"labels/{Path(frame_name).stem}.txt", "\n".join(label_lines)+"\n")
        archive.writestr("classes.txt", "\n".join(classes)+"\n")
        archive.writestr("dataset.yaml", "path: .\ntrain: images\nval: images\nnames:\n" + "".join(f"  {i}: {name}\n" for name, i in class_ids.items()))
        archive.writestr("review_manifest.json", json.dumps({"job_id":job_id,"reviewed_only":reviewed_only,
            "warning":"Prototype export. Split train/validation data by match, not random adjacent frames. Verify labels before training.",
            "items":manifest}, indent=2))
        archive.writestr("README.txt", "CR7 Intelligence YOLO dataset export\nLabels are normalized YOLO xywh.\nOnly human-accepted detections are included when reviewed_only=true.\nInspect labels and split by match/video to prevent leakage.\n")
    memory.seek(0)
    filename = f"cr7_dataset_{job_id[:8]}_{'reviewed' if reviewed_only else 'all'}.zip"
    return StreamingResponse(memory, media_type="application/zip", headers={"Content-Disposition":f'attachment; filename="{filename}"'})


class GoalImportRow(BaseModel):
    goal_id: str
    match_date: str | None = None
    season: str | None = None
    club: str | None = None
    opponent: str | None = None
    competition: str | None = None
    minute: str | None = None
    technique: str | None = None
    source_url: HttpUrl
    verification_status: str = "pending"
    verified_by: str | None = None
    notes: str | None = None
    iconic: bool = False
    iconic_rank: int | None = None
    iconic_reason: str | None = None


@app.post("/api/v1/goals/import")
def import_goals(rows: list[GoalImportRow]):
    if len(rows) > 1000: raise HTTPException(413, "Import is limited to 1,000 rows per request")
    inserted = 0
    with db() as con:
        for row in rows:
            data = row.model_dump(mode="json")  # HttpUrl -> str for sqlite binding
            if data["verification_status"] not in {"pending", "verified", "rejected"}:
                raise HTTPException(422, "verification_status must be pending, verified, or rejected")
            data["iconic"]=1 if data.get("iconic") else 0
            con.execute("""INSERT INTO goals(goal_id,match_date,season,club,opponent,competition,minute,technique,source_url,verification_status,verified_by,notes,iconic,iconic_rank,iconic_reason)
            VALUES(:goal_id,:match_date,:season,:club,:opponent,:competition,:minute,:technique,:source_url,:verification_status,:verified_by,:notes,:iconic,:iconic_rank,:iconic_reason)
            ON CONFLICT(goal_id) DO UPDATE SET match_date=excluded.match_date,season=excluded.season,club=excluded.club,opponent=excluded.opponent,competition=excluded.competition,minute=excluded.minute,technique=excluded.technique,source_url=excluded.source_url,verification_status=excluded.verification_status,verified_by=excluded.verified_by,notes=excluded.notes,iconic=excluded.iconic,iconic_rank=excluded.iconic_rank,iconic_reason=excluded.iconic_reason""", data)
            inserted += 1
    return {"upserted": inserted, "verified": sum(1 for r in rows if r.verification_status == "verified"), "message": "Records are stored with source provenance. Mark verified only after independent source review."}


@app.get("/api/v1/goals")
def list_goals(status: str | None = None, limit: int = 100, offset: int = 0,
               q: str | None = None, team: str | None = None,
               competition: str | None = None, year: str | None = None,
               iconic: bool | None = None):
    if limit < 1 or limit > 1000: raise HTTPException(422, "limit must be 1–1000")
    where, args = [], []
    if status:
        where.append("verification_status=?"); args.append(status)
    if iconic is not None:
        where.append("iconic=?"); args.append(1 if iconic else 0)
    if team:
        where.append("club=?"); args.append(team)
    if competition:
        where.append("competition LIKE ?"); args.append(f"%{competition}%")
    if year:
        where.append("match_date LIKE ?"); args.append(f"{year}%")
    if q:
        where.append("(opponent LIKE ? OR club LIKE ? OR competition LIKE ? OR goal_id LIKE ?)")
        args.extend([f"%{q}%"] * 4)
    query = "SELECT * FROM goals" + (" WHERE " + " AND ".join(where) if where else "")
    with db() as con:
        total = con.execute(query.replace("SELECT *", "SELECT COUNT(*)"), args).fetchone()[0]
        rows = [dict(r) for r in con.execute(
            query + (" ORDER BY iconic_rank LIMIT ? OFFSET ?" if iconic else " ORDER BY match_date, goal_id LIMIT ? OFFSET ?"),
            args + [limit, offset]).fetchall()]
    return {"count": len(rows), "total": total, "items": rows}


class AnnotationCreate(BaseModel):
    timestamp_seconds: float
    event_type: str
    note: str = ""


ALLOWED_EVENT_TYPES = {
    "Build-up", "Run", "Pass", "Cross", "Shot", "Save", "Goal",
    "Defensive action", "Set piece", "Other"
}


@app.post("/api/v1/jobs/{job_id}/annotations", status_code=201)
def create_annotation(job_id: str, request: AnnotationCreate):
    if request.timestamp_seconds < 0:
        raise HTTPException(422, "timestamp_seconds must be zero or greater")
    if request.event_type not in ALLOWED_EVENT_TYPES:
        raise HTTPException(422, "Unsupported event_type")
    note = request.note.strip()
    if len(note) > 1000:
        raise HTTPException(422, "note must be 1,000 characters or fewer")
    with db() as con:
        exists = con.execute("SELECT id FROM analysis_jobs WHERE id=?", (job_id,)).fetchone()
        if not exists:
            raise HTTPException(404, "Analysis job not found")
        annotation_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc).isoformat()
        con.execute(
            "INSERT INTO annotations(id,job_id,timestamp_seconds,event_type,note,created_at) VALUES(?,?,?,?,?,?)",
            (annotation_id, job_id, request.timestamp_seconds, request.event_type, note, created_at)
        )
        row = con.execute("SELECT * FROM annotations WHERE id=?", (annotation_id,)).fetchone()
    return dict(row)


@app.get("/api/v1/jobs/{job_id}/annotations")
def list_annotations(job_id: str):
    with db() as con:
        exists = con.execute("SELECT id FROM analysis_jobs WHERE id=?", (job_id,)).fetchone()
        if not exists:
            raise HTTPException(404, "Analysis job not found")
        rows = [dict(row) for row in con.execute(
            "SELECT * FROM annotations WHERE job_id=? ORDER BY timestamp_seconds,id", (job_id,)
        ).fetchall()]
    return {"count": len(rows), "items": rows}


@app.delete("/api/v1/jobs/{job_id}/annotations/{annotation_id}")
def delete_annotation(job_id: str, annotation_id: str):
    with db() as con:
        cursor = con.execute("DELETE FROM annotations WHERE id=? AND job_id=?", (annotation_id, job_id))
        if cursor.rowcount == 0:
            raise HTTPException(404, "Annotation not found")
    return {"deleted": annotation_id}


# ---------- Phase 1: Dataset QA Dashboard (additive) ----------
from .dataset_qa import validate_dataset
from .training import validate_training_config, parse_results_csv

def _job_dataset(job_id: str):
    """Build in-memory YOLO dataset from reviewed detections (same selection as export)."""
    with db() as con:
        row = con.execute("SELECT filename,result_json FROM analysis_jobs WHERE id=?", (job_id,)).fetchone()
        if not row: raise HTTPException(404, "Analysis job not found")
        result = json.loads(row["result_json"] or "{}")
        reviews = {r["detection_index"]: dict(r) for r in con.execute(
            "SELECT * FROM detection_reviews WHERE job_id=?", (job_id,)).fetchall()}
    detections = result.get("detections", [])
    selected, class_names = [], set()
    for idx, det in enumerate(detections):
        review = reviews.get(idx)
        if not review or review["decision"] != "correct": continue
        bbox = json.loads(review["corrected_bbox_json"]) if review.get("corrected_bbox_json") else det.get("bbox_xyxy")
        label = review.get("corrected_class") or det.get("class") or "object"
        frame_path = FRAMES / job_id / str(det.get("frame"))
        if not bbox or len(bbox) != 4 or not frame_path.is_file(): continue
        selected.append((det, bbox, str(label), frame_path)); class_names.add(str(label))
    classes = sorted(class_names); class_ids = {n: i for i, n in enumerate(classes)}
    images, labels, provenance = {}, {}, {}
    try:
        import cv2
    except Exception:
        raise HTTPException(503, "OpenCV is required for dataset QA.")
    for det, bbox, label, frame_path in selected:
        name = frame_path.name
        if name not in images:
            images[name] = frame_path.read_bytes(); labels[Path(name).stem + ".txt"] = ""
            provenance[name] = row["filename"] or job_id
        img = cv2.imread(str(frame_path)); h, w = img.shape[:2]
        x1, y1, x2, y2 = [float(v) for v in bbox]
        xc, yc = ((x1+x2)/2)/w, ((y1+y2)/2)/h; bw, bh = (x2-x1)/w, (y2-y1)/h
        labels[Path(name).stem + ".txt"] += f"{class_ids[label]} {xc:.6f} {yc:.6f} {bw:.6f} {bh:.6f}\n"
    coverage = {"detections_total": len(detections), "reviewed": len(reviews),
                "accepted": sum(1 for r in reviews.values() if r["decision"] == "correct"),
                "false_positive": sum(1 for r in reviews.values() if r["decision"] == "false_positive"),
                "coverage_pct": round(100*len(reviews)/len(detections), 1) if detections else 0}
    return images, labels, classes, provenance, coverage

@app.post("/api/v1/jobs/{job_id}/dataset-qa")
def dataset_qa_for_job(job_id: str):
    images, labels, classes, provenance, coverage = _job_dataset(job_id)
    report = validate_dataset(images, labels, classes, provenance, coverage)
    report["source"] = {"kind": "job_reviewed_dataset", "job_id": job_id}
    if not images:
        report["note"] = "No human-accepted detections yet. Run analysis with a detector, review detections, then QA."
    return report

@app.post("/api/v1/dataset-qa/zip")
async def dataset_qa_zip(file: UploadFile = File(...)):
    data = await file.read()
    if len(data) > 200 * 1024 * 1024: raise HTTPException(413, "Zip exceeds 200 MB QA limit")
    try: archive = zipfile.ZipFile(io.BytesIO(data))
    except Exception: raise HTTPException(422, "Uploaded file is not a valid zip")
    images, labels, classes = {}, {}, []
    for info in archive.infolist():
        name = Path(info.filename).name
        if info.is_dir() or not name: continue
        if name == "classes.txt":
            classes = [l.strip() for l in archive.read(info).decode("utf-8", "replace").splitlines() if l.strip()]
        elif Path(name).suffix.lower() in {".jpg", ".jpeg", ".png", ".bmp", ".webp"}:
            images[name] = archive.read(info)
        elif Path(name).suffix.lower() == ".txt":
            labels[name] = archive.read(info).decode("utf-8", "replace")
    report = validate_dataset(images, labels, classes,
                              {n: file.filename or "uploaded_zip" for n in images})
    report["source"] = {"kind": "uploaded_zip", "filename": file.filename}
    return report

@app.post("/api/v1/dataset-qa/synthetic")
def dataset_qa_synthetic():
    """Clearly-labelled synthetic fixture so the QA panel can be seen/tested."""
    import cv2, numpy as np
    def img(color, box=True):
        a = np.full((120, 160, 3), color, np.uint8)
        if box: cv2.rectangle(a, (40, 30), (100, 90), (255, 255, 255), -1)
        ok, buf = cv2.imencode(".jpg", a); return buf.tobytes()
    images = {"syn_a.jpg": img(30), "syn_b.jpg": img(30), "syn_c.jpg": img(200),
              "syn_d.jpg": img(90), "syn_e.jpg": img(150)}
    labels = {"syn_a.txt": "0 0.4375 0.5 0.375 0.5\n1 0.5 0.5 0.2 0.2\n",
              "syn_b.txt": "0 0.4375 0.5 0.375 0.5\n",
              "syn_c.txt": "5 0.5 0.5 0.2 0.2\n",          # invalid class (synthetic defect)
              "syn_d.txt": "0 0.95 0.5 0.3 0.3\n",           # out of bounds (synthetic defect)
              "orphan.txt": "0 0.5 0.5 0.2 0.2\n"}           # missing image; syn_e missing label
    report = validate_dataset(images, labels, ["player", "ball"],
        {"syn_a.jpg": "synthetic_match_1", "syn_b.jpg": "synthetic_match_1",
         "syn_c.jpg": "synthetic_match_2", "syn_d.jpg": "synthetic_match_3", "syn_e.jpg": "synthetic_match_3"},
        {"detections_total": 5, "reviewed": 4, "accepted": 4, "false_positive": 0, "coverage_pct": 80.0})
    report["source"] = {"kind": "synthetic_fixture", "warning": "SYNTHETIC demo data with planted defects. Not real footage or labels."}
    return report

# ---------- Phase 2 scaffold: training gate + registry (no fake training) ----------
class TrainingConfig(BaseModel):
    dataset_yaml: str | None = None
    base_weights: str | None = None
    image_size: int = 640
    epochs: int = 50
    batch_size: int = 16
    device: str = "cpu"

@app.post("/api/v1/training/jobs", status_code=201)
def create_training_job(cfg: TrainingConfig):
    problems = validate_training_config(cfg.model_dump())
    status = "blocked" if problems else "ready_not_started"
    now = datetime.now(timezone.utc).isoformat(); job_id = str(uuid.uuid4())
    with db() as con:
        con.execute("INSERT INTO training_jobs(id,status,config_json,problems_json,created_at,updated_at) VALUES(?,?,?,?,?,?)",
                    (job_id, status, json.dumps(cfg.model_dump()), json.dumps(problems), now, now))
    return {"id": job_id, "status": status, "problems": problems,
            "message": ("Training NOT started. Fix the listed problems first." if problems else
                        "Config valid. Runner is scaffold-only in this build; no training was started and no metrics exist.")}

@app.get("/api/v1/training/jobs")
def list_training_jobs():
    with db() as con: rows = [dict(r) for r in con.execute("SELECT * FROM training_jobs ORDER BY created_at DESC LIMIT 50").fetchall()]
    for r in rows: r["config"] = json.loads(r.pop("config_json")); r["problems"] = json.loads(r.pop("problems_json") or "[]")
    return {"count": len(rows), "items": rows}

class MetricsParseRequest(BaseModel):
    results_csv: str

@app.post("/api/v1/training/metrics/parse")
def parse_metrics(req: MetricsParseRequest):
    try: return parse_results_csv(req.results_csv)
    except ValueError as exc: raise HTTPException(422, str(exc))

class ModelRegisterRequest(BaseModel):
    name: str
    weights_path: str | None = None
    dataset_version: str | None = None
    metrics: dict | None = None
    notes: str | None = None

@app.post("/api/v1/models", status_code=201)
def register_model(req: ModelRegisterRequest):
    if req.weights_path and not Path(req.weights_path).is_file():
        raise HTTPException(422, f"weights_path not found: {req.weights_path}")
    mid = str(uuid.uuid4()); now = datetime.now(timezone.utc).isoformat()
    with db() as con:
        con.execute("INSERT INTO model_registry(id,name,weights_path,dataset_version,metrics_json,created_at,notes) VALUES(?,?,?,?,?,?,?)",
                    (mid, req.name, req.weights_path, req.dataset_version,
                     json.dumps(req.metrics) if req.metrics else None, now, req.notes))
    return {"id": mid, "name": req.name, "registered_at": now,
            "warning": "Registry entry only. Metrics are stored as supplied; verify on a held-out test set before claiming quality."}

@app.get("/api/v1/models")
def list_models():
    with db() as con: rows = [dict(r) for r in con.execute("SELECT * FROM model_registry ORDER BY created_at DESC LIMIT 50").fetchall()]
    for r in rows: r["metrics"] = json.loads(r.pop("metrics_json")) if r.get("metrics_json") else None
    return {"count": len(rows), "items": rows}


# ---------- Gap fixes: human track tags, insights, archive seed (additive) ----------
from .analysis import estimate_speeds, event_candidates
from .archive_seed import seed_rows

class TrackTagRequest(BaseModel):
    track_id: int
    label: str  # e.g. "Ronaldo (human-confirmed)" — human tag, never AI recognition

@app.post("/api/v1/jobs/{job_id}/track-tags", status_code=201)
def tag_track(job_id: str, request: TrackTagRequest):
    label = request.label.strip()
    if not label or len(label) > 80: raise HTTPException(422, "label must be 1-80 characters")
    with db() as con:
        if not con.execute("SELECT id FROM analysis_jobs WHERE id=?", (job_id,)).fetchone():
            raise HTTPException(404, "Analysis job not found")
        now = datetime.now(timezone.utc).isoformat()
        con.execute("""INSERT INTO track_tags(id,job_id,track_id,label,created_at) VALUES(?,?,?,?,?)
          ON CONFLICT(job_id,track_id) DO UPDATE SET label=excluded.label, created_at=excluded.created_at""",
          (str(uuid.uuid4()), job_id, request.track_id, label, now))
        row = con.execute("SELECT * FROM track_tags WHERE job_id=? AND track_id=?", (job_id, request.track_id)).fetchone()
    return {**dict(row), "warning": "Human-applied tag. The system does NOT recognise Ronaldo or any player identity."}

@app.get("/api/v1/jobs/{job_id}/track-tags")
def list_track_tags(job_id: str):
    with db() as con: rows = [dict(r) for r in con.execute(
        "SELECT * FROM track_tags WHERE job_id=? ORDER BY track_id", (job_id,)).fetchall()]
    return {"count": len(rows), "items": rows}

@app.post("/api/v1/jobs/{job_id}/insights")
def job_insights(job_id: str):
    """Estimated speeds + inferred event candidates. Needs calibration first."""
    with db() as con:
        row = con.execute("SELECT result_json FROM analysis_jobs WHERE id=?", (job_id,)).fetchone()
        if not row: raise HTTPException(404, "Analysis job not found")
        tags = {r["track_id"]: r["label"] for r in con.execute(
            "SELECT track_id,label FROM track_tags WHERE job_id=?", (job_id,)).fetchall()}
    result = json.loads(row["result_json"] or "{}")
    detections = result.get("detections", [])
    calib = result.get("camera_calibration", {})
    speeds = estimate_speeds(detections)
    for sp in speeds: sp["human_tag"] = tags.get(sp["track_id"])
    return {
        "job_id": job_id,
        "calibration_status": calib.get("status", "not_calibrated"),
        "speed_estimates": speeds,
        "event_candidates": event_candidates(
            detections, calib.get("pitch_length_m", 105.0), calib.get("pitch_width_m", 68.0)),
        "human_track_tags": tags,
        "labels": {"speed": "estimated", "events": "inferred_candidate",
                   "identity": "human tag only — no AI recognition"},
        "note": ("Calibrate the pitch first; without pitch_xy_m there are no speed/event estimates."
                 if calib.get("status") != "calibrated" else
                 "Estimates from calibrated tracks. Confirm events against footage."),
    }

@app.post("/api/v1/archive/seed")
def archive_seed():
    """Import aggregate/milestone seed records (NOT 991 individual records)."""
    rows = seed_rows()
    with db() as con:
        for d in rows:
            con.execute("""INSERT INTO goals(goal_id,match_date,season,club,opponent,competition,minute,technique,source_url,verification_status,verified_by,notes)
            VALUES(:goal_id,:match_date,:season,:club,:opponent,:competition,:minute,:technique,:source_url,:verification_status,:verified_by,:notes)
            ON CONFLICT(goal_id) DO UPDATE SET club=excluded.club,opponent=excluded.opponent,competition=excluded.competition,technique=excluded.technique,source_url=excluded.source_url,verification_status=excluded.verification_status,notes=excluded.notes""", d)
    return {"seeded": len(rows),
            "aggregate": sum(1 for r in rows if r["verification_status"] == "aggregate"),
            "milestone": sum(1 for r in rows if r["verification_status"] == "milestone"),
            "warning": "Seed = career aggregates + milestone only. This is NOT a verified archive of 991 individual goals."}

@app.get("/api/v1/archive/seed-status")
def archive_seed_status():
    with db() as con:
        counts = {r["verification_status"]: r["n"] for r in con.execute(
            "SELECT verification_status, COUNT(*) n FROM goals GROUP BY verification_status").fetchall()}
    return {"records_by_status": counts, "target_goals": 991,
            "verified_individual_records": counts.get("verified", 0),
            "note": "Aggregate/milestone seed records are not individual verified goals."}

# ---------- Jersey context (club+season+number, human tag suggestion) ----------
from .jersey import ENTRIES as JERSEY_ENTRIES, lookup as jersey_lookup, suggest_human_tag

@app.get("/api/v1/jersey-context")
def jersey_context(club: str | None = None, season: str | None = None,
                   observed_number: int | None = None):
    """Ronaldo shirt number by club+season (not always 7). Suggestion for
    human tagging only — not face recognition, not identity proof."""
    if not club:
        return {"entries": [{k: e[k] for k in ("club", "season_from", "season_to", "number", "note")}
                             for e in JERSEY_ENTRIES],
                "warning": "Club+season+number guidance for human tagging. Not identity recognition."}
    if observed_number is not None:
        return suggest_human_tag(club, season, observed_number)
    return jersey_lookup(club, season)


# ---------- v8 Team + Jersey History (senior/youth, aliases) ----------
class JerseyIdentityHintRequest(BaseModel):
    observed_number: int
    team: str | None = None
    season: str | None = None
    competition_level: str = "senior"

@app.get("/api/v1/identity/jersey-history")
def jersey_identity_history(competition_level: str = Query(default="all", pattern="^(all|senior|youth)$")):
    """Ronaldo squad-number history, youth records separated (v8)."""
    from .jersey_identity import get_jersey_history
    return get_jersey_history(competition_level)

@app.post("/api/v1/identity/jersey-hint")
def jersey_identity_hint(request: JerseyIdentityHintRequest):
    """Candidate hint only — not automated identification, not face recognition."""
    from .jersey_identity import identify_jersey_candidate
    try:
        return identify_jersey_candidate(
            observed_number=request.observed_number, team=request.team,
            season=request.season, competition_level=request.competition_level)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


# ---------- End-to-end merge: live frame AI + official sources + template ----------
# From CR7_Intelligence_End_to_End.zip. Live frame analysis runs our bundled
# general YOLO model; jersey OCR is attempted only if tesseract is installed.
_live_model_cache: dict[str, Any] = {}

def _jersey_ocr_attempt(img, bbox) -> dict[str, Any]:
    """Best-effort shirt-number OCR on upper-body crop. Honest unavailable
    state when tesseract is missing; never identity proof."""
    if not shutil.which("tesseract"):
        return {"number": None, "text": "", "confidence": 0,
                "status": "unavailable: tesseract not installed"}
    try:
        import cv2 as _cv2
        x1, y1, x2, y2 = [int(v) for v in bbox]
        crop = img[max(y1,0):y1+max((y2-y1)//2,1), max(x1,0):max(x2,1)]
        if crop.size == 0:
            return {"number": None, "text": "", "confidence": 0, "status": "empty_crop"}
        gray = _cv2.cvtColor(crop, _cv2.COLOR_BGR2GRAY)
        gray = _cv2.resize(gray, None, fx=3, fy=3)
        _, bw = _cv2.threshold(gray, 0, 255, _cv2.THRESH_OTSU)
        tmp = STORAGE / f"ocr_{uuid.uuid4().hex}.png"
        _cv2.imwrite(str(tmp), bw)
        try:
            out = subprocess.run(["tesseract", str(tmp), "stdout", "--psm", "11",
                                  "-c", "tessedit_char_whitelist=0123456789"],
                                 capture_output=True, text=True, timeout=10)
            text = "".join(ch for ch in out.stdout if ch.isdigit())
            number = int(text) if text and len(text) <= 2 else None
            return {"number": number, "text": text,
                    "confidence": 0.3 if number else 0, "status": "ocr_attempt_low_confidence"}
        finally:
            tmp.unlink(missing_ok=True)
    except Exception as exc:
        return {"number": None, "text": "", "confidence": 0, "status": f"ocr_failed: {exc}"}

@app.post("/api/v1/live/analyze-frame")
async def live_analyze_frame(frame: UploadFile = File(...)):
    """Single-frame person/ball detection for in-browser live preview.
    Frame-by-frame inference, not tracking, not Ronaldo identification."""
    raw = await frame.read()
    if len(raw) > 8 * 1024 * 1024:
        raise HTTPException(413, "Frame exceeds 8 MB")
    try:
        import cv2 as _cv2, numpy as _np
    except Exception as exc:
        raise HTTPException(503, f"OpenCV unavailable: {exc}") from exc
    img = _cv2.imdecode(_np.frombuffer(raw, dtype=_np.uint8), _cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(415, "Could not decode image frame")
    height, width = int(img.shape[0]), int(img.shape[1])
    model_path = detector_model_path()
    if not model_path or not Path(model_path).is_file():
        return {"available": False, "mode": "visual_metrics_only",
                "message": "Live object AI is not configured. No identity inference was made.",
                "width": width, "height": height, "detections": []}
    try:
        from ultralytics import YOLO
        if _live_model_cache.get("path") != model_path:
            _live_model_cache.clear()
            _live_model_cache["path"] = model_path
            _live_model_cache["model"] = YOLO(model_path)
        model = _live_model_cache["model"]
        result = model.predict(img, verbose=False, conf=0.25)[0]
        out = []
        for b in result.boxes:
            cls = int(b.cls[0]); name = model.names.get(cls, str(cls))
            if name not in ("person", "sports ball", "ball"):
                continue
            bbox = [round(float(v), 1) for v in b.xyxy[0].tolist()]
            det = {"class": name, "bbox": bbox,
                   "confidence": round(float(b.conf[0]), 3)}
            if name == "person":
                det["jersey_ocr"] = _jersey_ocr_attempt(img, bbox)
            out.append(det)
        return {"available": True, "mode": "yolo_live_frame",
                "width": width, "height": height, "detections": out,
                "note": "Single-frame detections, not persistent tracking or identity verification. General COCO model, not football/CR7-specific."}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(503, f"Live AI inference failed: {exc}") from exc

@app.get("/api/v1/video-sources")
def official_video_sources():
    """Official publisher collections only (end-to-end merge). Collection
    videos are not proof of an individual goal timestamp."""
    return {
        "policy": "official_only",
        "notice": "Collection videos are not proof of an individual goal timestamp. Verify match, team, season and shirt number before linking a clip to a goal record.",
        "items": [
            {"id": "PrSqDhIYE2Y", "title": "1 HOUR Of Cristiano Ronaldo Goals!",
             "publisher": "UEFA", "kind": "career_collection",
             "scope": "Selected UEFA club and Portugal competition goals",
             "url": "https://www.youtube.com/watch?v=PrSqDhIYE2Y"},
            {"id": "OW1P7cuxW6A", "title": "Cristiano Ronaldo: All The Goals 2007/08",
             "publisher": "Manchester United", "kind": "season_collection",
             "scope": "Every Ronaldo goal for Manchester United in the 2007/08 season",
             "url": "https://www.youtube.com/watch?v=OW1P7cuxW6A"},
        ],
    }

@app.get("/api/v1/goals/template.csv")
def goals_template_csv():
    """Archive CSV import template (end-to-end merge)."""
    header = "goal_no,match_date,opponent,team,competition,minute,goal_type,source_url,source_note,verified\n"
    return StreamingResponse(io.BytesIO(header.encode()), media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=goal_archive_template.csv"})
