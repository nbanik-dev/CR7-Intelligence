import json, time, sys
sys.path.insert(0, "/home/hatch/workspace/cr7-intelligence/cr7-intelligence-v2/backend")
from fastapi.testclient import TestClient
from app.main import app
c = TestClient(app)
def check(name, cond, extra=""):
    print(("PASS" if cond else "FAIL"), name, extra)
    if not cond: raise SystemExit(1)
r=c.get("/api/v1/health"); print(r.status_code, r.text); check("health", r.status_code==200 and r.json()["ffmpeg_available"])
r=c.post("/api/v1/goals/import", json=[{"goal_id":"TEST-001","match_date":"2026-12-17","club":"Synthetic FC","opponent":"Test","source_url":"https://example.com/goal1","verification_status":"pending"}])
print(r.status_code, r.text); check("goals import", r.status_code==200)
r=c.get("/api/v1/goals", params={"q":"TEST-001"}); print(r.status_code, r.text[:300]); check("goals list", any(i["goal_id"]=="TEST-001" for i in r.json()["items"]))
with open("/tmp/cr7_test.mp4","rb") as f:
    r=c.post("/api/v1/analyze", files={"file":("test.mp4",f,"video/mp4")})
print(r.status_code, r.text); check("analyze", r.status_code==202)
job=r.json()["job_id"]
for _ in range(30):
    r=c.get(f"/api/v1/jobs/{job}"); s=r.json()["status"]
    if s not in ("queued","processing"): break
    time.sleep(0.5)
print("job", s, json.dumps(r.json()["result"])[:400] if r.json()["result"] else r.json()["error"])
check("frames_ready", s in ("frames_ready","detection_complete") and r.json()["result"]["sampled_frames"]>=5)
check("detector ran (gap fix)", r.json()["result"]["detection_status"]=="tracked")
frame=r.json()["result"]["frame_manifest"][0]["filename"]
r=c.get(f"/api/v1/jobs/{job}/frames/{frame}"); check("frame fetch", r.status_code==200 and r.headers["content-type"]=="image/jpeg", str(len(r.content)))
r=c.get(f"/api/v1/jobs/..%2F..%2Fuploads/frame_00001.jpg"); print("traversal probe", r.status_code)
r=c.post(f"/api/v1/jobs/{job}/annotations", json={"timestamp_seconds":1.5,"event_type":"Shot","note":"synthetic"}); print(r.status_code,r.text); check("annotation",r.status_code==201)
ann=r.json()["id"]
r=c.get(f"/api/v1/jobs/{job}/annotations"); check("annotations list", r.json()["count"]==1)
r=c.delete(f"/api/v1/jobs/{job}/annotations/{ann}"); check("annotation delete", r.status_code==200)
r=c.post(f"/api/v1/jobs/{job}/detection-reviews", json={"detection_index":0,"decision":"correct"}); print("review no detections",r.status_code,r.text); check("review 404 empty", r.status_code==404)
r=c.get(f"/api/v1/jobs/{job}/dataset-export"); print("export empty",r.status_code,r.text); check("export 409 empty", r.status_code==409)
r=c.post(f"/api/v1/jobs/{job}/calibrate", json={"image_points":[[0,360],[640,360],[640,0],[0,0]]}); print("calibrate",r.status_code,r.text[:200]); check("calibrate", r.status_code==200)
print("JOB_ID", job)
print("ALL EXISTING TESTS PASS")
