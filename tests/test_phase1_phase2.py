import io, json, sys, zipfile
sys.path.insert(0,"/home/hatch/workspace/cr7-intelligence/cr7-intelligence-v2/backend")
from fastapi.testclient import TestClient
from app.main import app
from app.dataset_qa import validate_dataset
c=TestClient(app)
def check(n,cond,x=""):
    print(("PASS" if cond else "FAIL"),n,x)
    if not cond: raise SystemExit(1)
# synthetic endpoint: planted defects must be caught
r=c.post("/api/v1/dataset-qa/synthetic"); print(r.status_code); d=r.json()
print(json.dumps(d["summary"]), [i["type"] for i in d["issues"]], d["class_distribution"], d["split_counts"])
types={i["type"] for i in d["issues"]}
check("synthetic defects caught", {"invalid_class_id","out_of_bounds_box","missing_image","missing_label"} <= types)
check("synthetic labelled", d["source"]["kind"]=="synthetic_fixture" and "SYNTHETIC" in d["source"]["warning"])
check("exact dup syn_a/syn_b", any(set(g)=={"syn_a.jpg","syn_b.jpg"} for g in d["exact_duplicate_groups"]), str(d["exact_duplicate_groups"]))
check("split no leakage", sum(d["split_counts"].values())==5 and len({tuple(sorted(v)) for v in d["leakage_safe_split"].values()})>=1)
# group leakage explicit: same provenance never in 2 splits
seen={}
for split,files in d["leakage_safe_split"].items():
    for f in files:
        g=[k for k,v in d["provenance_groups"].items() if f in v][0]
        check(f"group {g} single split", seen.setdefault(g,split)==split)
# clean dataset passes
import cv2, numpy as np
def img(v):
    a=np.full((60,80,3),v,np.uint8); cv2.rectangle(a,(10,10),(30,30),(255,255,255),-1)
    return cv2.imencode(".jpg",a)[1].tobytes()
clean=validate_dataset({f"i{k}.jpg":img(k*40) for k in range(3)},
  {f"i{k}.txt":"0 0.5 0.5 0.25 0.33\n" for k in range(3)},["player"],
  {f"i{k}.jpg":f"match{k}" for k in range(3)})
print("clean",clean["passed"],clean["issues"],clean["split_counts"])
check("clean passes", clean["passed"] and clean["summary"]["valid_boxes"]==3)
# zero-area + malformed
bad=validate_dataset({"a.jpg":img(1)},{"a.txt":"0 0.5 0.5 0 0.2\nnonsense\n"},["player"])
check("zero/malformed", {"zero_area_box","malformed_label"} <= {i["type"] for i in bad["issues"]})
# zip QA
buf=io.BytesIO()
with zipfile.ZipFile(buf,"w") as z:
    z.writestr("images/x.jpg",img(9)); z.writestr("labels/x.txt","0 0.5 0.5 0.2 0.2\n"); z.writestr("classes.txt","player\n")
r=c.post("/api/v1/dataset-qa/zip",files={"file":("ds.zip",buf.getvalue(),"application/zip")})
print("zip",r.status_code,r.json()["summary"],r.json()["passed"]); check("zip qa",r.status_code==200 and r.json()["passed"])
# job QA empty (previous synthetic job has no detections) -> honest note
r=c.post("/api/v1/jobs/8b1531fc-fb86-457c-a8af-e2eb4543e655/dataset-qa")
print("job qa",r.status_code,r.json()["summary"],r.json().get("note")); check("job qa honest empty",r.status_code==200 and r.json()["summary"]["images"]==0)
# Phase 2 gate: blocked without dataset/weights/ultralytics
r=c.post("/api/v1/training/jobs",json={"device":"cuda"}); d=r.json(); print("training",d)
check("training blocked honestly", d["status"]=="blocked" and len(d["problems"])>=3)
r=c.get("/api/v1/training/jobs"); check("training list",r.json()["count"]>=1)
# metrics parse synthetic csv
csv_text="epoch,metrics/precision(B),metrics/recall(B),metrics/mAP50(B),metrics/mAP50-95(B)\n1,0.5,0.4,0.45,0.25\n2,0.6,0.55,0.58,0.33\n"
r=c.post("/api/v1/training/metrics/parse",json={"results_csv":csv_text}); print("metrics",r.json())
check("metrics parse",r.json()["map50"]==0.58 and r.json()["epochs_completed"]==2)
r=c.post("/api/v1/training/metrics/parse",json={"results_csv":"a,b\n1,2\n"}); check("metrics reject junk",r.status_code==422)
r=c.post("/api/v1/models",json={"name":"synthetic-registry-test","dataset_version":"synthetic-v0","notes":"test only, no weights"})
print("model",r.status_code,r.json()); check("model register",r.status_code==201)
r=c.get("/api/v1/models"); check("model list",any(m["name"]=="synthetic-registry-test" for m in r.json()["items"]))
r=c.post("/api/v1/models",json={"name":"bad","weights_path":"/nope.pt"}); check("model bad weights rejected",r.status_code==422)
print("ALL PHASE1+2 TESTS PASS")
