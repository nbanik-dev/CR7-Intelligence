"""Fetch a small subset of CC BY 4.0 box2boxcam football ball dataset from HF (no account)."""
import json, urllib.request
from pathlib import Path
REPO = "Totorotibo84/box2boxcam-football-ball-detection-dataset"
BASE = f"https://huggingface.co/datasets/{REPO}"
OUT = Path(__file__).resolve().parents[1] / "cr7-intelligence-v2/backend/storage/football_dataset_box2boxcam"
OUT.mkdir(parents=True, exist_ok=True)

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "cr7-intelligence-local-test"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

tree = json.loads(get(f"https://huggingface.co/api/datasets/{REPO}/tree/main?recursive=true"))
files = [x["path"] for x in tree if x.get("type") == "file"]
print("repo files", len(files))
# metadata + yaml + stats always
want = [f for f in files if f in ("metadata.csv", "dataset.yaml", "stats.json", "README.md")]
# subset: first 80 train images starting closeup_ (larger balls, CPU friendly) + labels
imgs = sorted([f for f in files if f.startswith("images/train/closeup_") and f.endswith(".jpg")])[:40]
val = sorted([f for f in files if f.startswith("images/val/") and f.endswith(".jpg")])[:10]
for f in imgs + val:
    want.append(f)
    want.append(f.replace("images/", "labels/").replace(".jpg", ".txt"))
got = 0
for f in want:
    dest = OUT / f
    if dest.is_file() and dest.stat().st_size > 0:
        got += 1; continue
    dest.parent.mkdir(parents=True, exist_ok=True)
    try:
        dest.write_bytes(get(f"{BASE}/resolve/main/{f}"))
        got += 1
    except Exception as e:
        print("FAIL", f, e)
print("downloaded/present", got, "of", len(want), "to", OUT)
print("train imgs", len(list((OUT/'images/train').glob('*.jpg'))), "val imgs", len(list((OUT/'images/val').glob('*.jpg'))))
