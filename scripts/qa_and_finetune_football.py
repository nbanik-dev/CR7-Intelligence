"""QA the downloaded box2boxcam subset + tiny CPU fine-tune proof (labelled)."""
import json, shutil, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "cr7-intelligence-v2/backend"
sys.path.insert(0, str(BACKEND))
from app.dataset_qa import validate_dataset

DS = BACKEND / "storage/football_dataset_box2boxcam"
images = {p.name: p.read_bytes() for p in sorted((DS/"images/train").glob("*.jpg"))}
labels = {p.name: p.read_text() for p in sorted((DS/"labels/train").glob("*.txt"))}
report = validate_dataset(images, labels, ["ball"],
                          {n: "box2boxcam_ccby4_closeup_subset" for n in images})
(DS/"qa_report_subset.json").write_text(json.dumps(report, indent=1, default=str))
print("QA summary:", json.dumps({k: report.get(k) for k in
      ("images", "labels", "errors", "warnings", "class_distribution") if k in report}, default=str)[:800])
print("QA keys:", list(report.keys()))

# tiny fine-tune: only labelled pairs, 10 train / 3 val, 3 epochs CPU
pairs = [n for n in images if n.replace(".jpg", ".txt") in labels]
print("labelled pairs", len(pairs))
work = BACKEND / "storage/football_finetune_proof"
if work.exists(): shutil.rmtree(work)
for split, names in (("train", pairs[:10]), ("val", pairs[10:])):
    (work/f"images/{split}").mkdir(parents=True)
    (work/f"labels/{split}").mkdir(parents=True)
    for n in names:
        shutil.copy(DS/f"images/train/{n}", work/f"images/{split}/{n}")
        shutil.copy(DS/f"labels/train/{n.replace('.jpg','.txt')}",
                    work/f"labels/{split}/{n.replace('.jpg','.txt')}")
(work/"dataset.yaml").write_text(
    f"path: {work}\ntrain: images/train\nval: images/val\nnames:\n  0: ball\n")
from ultralytics import YOLO
model = YOLO(str(BACKEND/"models/yolov8n.pt"))
res = model.train(data=str(work/"dataset.yaml"), epochs=3, imgsz=320, batch=4,
                  device="cpu", workers=0, project=str(work/"runs"), name="proof",
                  exist_ok=True, verbose=False, plots=False)
csv_path = work/"runs/proof/results.csv"
print("results.csv exists", csv_path.is_file())
if csv_path.is_file():
    print(csv_path.read_text().strip().splitlines()[-1])
