"""Generate a tiny SYNTHETIC YOLO dataset (white rectangle 'player' + circle
'ball' on noisy backgrounds). For training-pipeline proof ONLY — metrics from
this say nothing about real football detection."""
import random, sys
from pathlib import Path
import cv2, numpy as np

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "backend/storage/synthetic_dataset")
random.seed(7); np.random.seed(7)
for split, n in [("train", 24), ("val", 8)]:
    (OUT / "images" / split).mkdir(parents=True, exist_ok=True)
    (OUT / "labels" / split).mkdir(parents=True, exist_ok=True)
    for i in range(n):
        img = np.random.randint(20, 90, (320, 320, 3), dtype=np.uint8)
        labels = []
        x, y, w, h = random.randint(20, 200), random.randint(40, 160), 60, 120
        cv2.rectangle(img, (x, y), (x + w, y + h), (240, 240, 240), -1)
        labels.append(f"0 {(x+w/2)/320:.6f} {(y+h/2)/320:.6f} {w/320:.6f} {h/320:.6f}")
        cx, cy, r = random.randint(30, 290), random.randint(200, 290), 14
        cv2.circle(img, (cx, cy), r, (30, 30, 220), -1)
        labels.append(f"1 {cx/320:.6f} {cy/320:.6f} {2*r/320:.6f} {2*r/320:.6f}")
        cv2.imwrite(str(OUT / "images" / split / f"syn_{split}_{i:03d}.jpg"), img)
        (OUT / "labels" / split / f"syn_{split}_{i:03d}.txt").write_text("\n".join(labels) + "\n")
(OUT / "dataset.yaml").write_text(
    f"path: {OUT.resolve()}\ntrain: images/train\nval: images/val\nnames:\n  0: player\n  1: ball\n")
(OUT / "README_SYNTHETIC.txt").write_text(
    "SYNTHETIC shapes dataset. Training metrics from this are pipeline proof only.\n")
print("synthetic dataset at", OUT)
