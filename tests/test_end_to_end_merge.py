import sys
sys.path.insert(0, "/home/hatch/workspace/cr7-intelligence/cr7-intelligence-v2/backend")
from fastapi.testclient import TestClient
from app.main import app
c = TestClient(app)
def test_video_sources_official_only():
    r = c.get("/api/v1/video-sources"); assert r.status_code == 200
    d = r.json(); assert d["policy"] == "official_only" and len(d["items"]) == 2
    assert {i["publisher"] for i in d["items"]} == {"UEFA", "Manchester United"}
def test_goals_template():
    r = c.get("/api/v1/goals/template.csv"); assert r.status_code == 200
    assert r.text.startswith("goal_no,match_date,opponent")
def test_live_frame_rejects_garbage():
    r = c.post("/api/v1/live/analyze-frame", files={"frame": ("x.jpg", b"notanimage", "image/jpeg")})
    assert r.status_code == 415
def test_live_frame_runs():
    import cv2, numpy as np
    img = np.zeros((360, 640, 3), dtype=np.uint8); img[:] = (0, 120, 0)
    ok, buf = cv2.imencode(".jpg", img); assert ok
    r = c.post("/api/v1/live/analyze-frame", files={"frame": ("f.jpg", buf.tobytes(), "image/jpeg")})
    assert r.status_code == 200, r.text
    d = r.json(); assert d["width"] == 640 and "detections" in d
    print("live available:", d["available"], "detections:", len(d["detections"]))
if __name__ == "__main__":
    test_video_sources_official_only(); test_goals_template()
    test_live_frame_rejects_garbage(); test_live_frame_runs(); print("PASS")
