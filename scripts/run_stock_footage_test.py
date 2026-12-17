"""Run analyze pipeline on free-license Mixkit stock clips, summarise honestly."""
import json, os, shutil, sys
from collections import Counter
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "cr7-intelligence-v2" / "backend"))
from fastapi.testclient import TestClient
from app.main import app, FRAMES

c = TestClient(app)
footage = ROOT / "cr7-intelligence-v2/backend/storage/test_footage"
clips = sorted(footage.glob("mixkit-*.mp4"))
assert clips, "no clips"
out = []
for clip in clips:
    with open(clip, "rb") as f:
        r = c.post("/api/v1/analyze", files={"file": (clip.name, f, "video/mp4")})
    assert r.status_code == 202, r.text
    job_id = r.json()["job_id"]
    job = c.get(f"/api/v1/jobs/{job_id}").json()
    res = job.get("result") or {}
    dets = res.get("detections", [])
    by_class = Counter(d["class"] for d in dets)
    frames_with = {}
    for cls in by_class:
        frames_with[cls] = len({d["frame"] for d in dets if d["class"] == cls})
    conf = {}
    for cls in by_class:
        cs = [d["confidence"] for d in dets if d["class"] == cls]
        conf[cls] = {"min": min(cs), "max": max(cs), "avg": round(sum(cs)/len(cs), 3)}
    # evidence: copy 3 frames spread out, plus best ball frame if any
    ev_dir = footage / "evidence" / clip.stem
    ev_dir.mkdir(parents=True, exist_ok=True)
    manifest = res.get("frame_manifest", [])
    picks = []
    if manifest:
        for i in [0, len(manifest)//2, len(manifest)-1]:
            picks.append(manifest[i]["filename"])
    ball = [d for d in dets if d["class"] == "sports ball"]
    if ball:
        picks.append(max(ball, key=lambda d: d["confidence"])["frame"])
    saved = []
    for name in dict.fromkeys(picks):
        src = FRAMES / job_id / name
        if src.is_file():
            shutil.copy(src, ev_dir / name); saved.append(name)
    summary = {
        "clip": clip.name, "job_id": job_id, "status": job.get("status"),
        "duration_seconds": res.get("duration_seconds"),
        "sampled_frames": res.get("sampled_frames"),
        "detection_status": res.get("detection_status"),
        "detections_total": len(dets), "by_class": dict(by_class),
        "frames_with_class": frames_with, "confidence": conf,
        "tracks": res.get("tracked_object_count"),
        "track_ids_by_class": {cls: sorted({d["track_id"] for d in dets if d["class"]==cls and d["track_id"] is not None}) for cls in by_class},
        "evidence_frames": saved,
    }
    out.append(summary)
    print(json.dumps(summary, indent=1))
(footage / "stock_footage_results.json").write_text(json.dumps(out, indent=1))
print("saved", footage / "stock_footage_results.json")
