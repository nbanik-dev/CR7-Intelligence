"""Phase 1 Dataset QA: validate YOLO image/label pairs. Pure logic, no I/O claims."""
from __future__ import annotations
import hashlib
from collections import Counter, defaultdict
from pathlib import Path

IMG_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}

def average_hash(image_bytes: bytes) -> str | None:
    """8x8 average hash hex, or None if undecodable. Near-duplicate signal only."""
    try:
        import cv2, numpy as np
        arr = cv2.imdecode(np.frombuffer(image_bytes, np.uint8), cv2.IMREAD_GRAYSCALE)
        if arr is None: return None
        small = cv2.resize(arr, (8, 8), interpolation=cv2.INTER_AREA)
        bits = (small > small.mean()).flatten()
        return "".join(f"{int(''.join('1' if b else '0' for b in bits[i:i+4]),2):x}" for i in range(0, 64, 4))
    except Exception:
        return None

def _hamming(a: str, b: str) -> int:
    return bin(int(a, 16) ^ int(b, 16)).count("1")

def validate_dataset(images: dict[str, bytes], labels: dict[str, str], classes: list[str],
                     provenance: dict[str, str] | None = None,
                     reviewer_coverage: dict | None = None,
                     near_dup_threshold: int = 5) -> dict:
    """images/labels keyed by filename (labels: .txt name -> text)."""
    provenance = provenance or {}
    issues = []
    def issue(kind, file, detail): issues.append({"type": kind, "file": file, "detail": detail})
    img_stems = {Path(n).stem: n for n in images}
    lab_stems = {Path(n).stem: n for n in labels}
    for stem, name in img_stems.items():
        if stem not in lab_stems: issue("missing_label", name, "image has no label file")
    for stem, name in lab_stems.items():
        if stem not in img_stems: issue("missing_image", name, "label has no image file")
    dist = Counter(); boxes = 0; empty_labels = []
    for name, text in labels.items():
        lines = [l.strip() for l in text.splitlines() if l.strip()]
        if not lines: empty_labels.append(name)
        for i, line in enumerate(lines, 1):
            parts = line.split()
            if len(parts) != 5:
                issue("malformed_label", name, f"line {i}: expected 5 fields, got {len(parts)}"); continue
            try:
                cid = int(parts[0]); x, y, w, h = map(float, parts[1:])
            except ValueError:
                issue("malformed_label", name, f"line {i}: non-numeric values"); continue
            if cid < 0 or (classes and cid >= len(classes)):
                issue("invalid_class_id", name, f"line {i}: class {cid} outside 0..{len(classes)-1}"); continue
            if w <= 0 or h <= 0:
                issue("zero_area_box", name, f"line {i}: width/height must be > 0"); continue
            eps = 1e-6
            if not (0-eps <= x <= 1+eps and 0-eps <= y <= 1+eps and w <= 1+eps and h <= 1+eps
                    and x-w/2 >= -eps and x+w/2 <= 1+eps and y-h/2 >= -eps and y+h/2 <= 1+eps):
                issue("out_of_bounds_box", name, f"line {i}: box extends outside normalized image"); continue
            boxes += 1
            dist[classes[cid] if classes else str(cid)] += 1
    # duplicates
    hashes = {n: hashlib.sha256(b).hexdigest() for n, b in images.items()}
    by_hash = defaultdict(list)
    for n, h in hashes.items(): by_hash[h].append(n)
    exact_dups = [sorted(v) for v in by_hash.values() if len(v) > 1]
    ahashes = {n: average_hash(b) for n, b in images.items()}
    near_dups = []
    names = [n for n, h in ahashes.items() if h]
    exact_pairs = {tuple(sorted(g)) for g in exact_dups}
    for i in range(len(names)):
        for j in range(i+1, len(names)):
            if hashes[names[i]] == hashes[names[j]]: continue
            d = _hamming(ahashes[names[i]], ahashes[names[j]])
            if d <= near_dup_threshold:
                near_dups.append({"files": [names[i], names[j]], "hamming_distance": d})
    # leakage-safe split by source group
    groups = defaultdict(list)
    for n in images: groups[provenance.get(n, "unknown")].append(n)
    split = {"train": [], "val": [], "test": []}
    if len(groups) >= 3:
        ordered = sorted(groups, key=lambda g: hashlib.sha256(g.encode()).hexdigest())
        total = sum(len(v) for v in groups.values()) or 1
        # greedy fill toward 70/15/15 by group size, whole groups only
        targets = {"train": .70*total, "val": .15*total, "test": .15*total}
        for g in ordered:
            pick = min(targets, key=lambda k: len(split[k]) / targets[k] if targets[k] else 9)
            split[pick].extend(sorted(groups[g]))
    else:
        split["train"] = sorted(images)
    split_counts = {k: len(v) for k, v in split.items()}
    errors = [i for i in issues]
    return {
        "passed": len(errors) == 0,
        "summary": {"images": len(images), "label_files": len(labels), "valid_boxes": boxes,
                    "classes": classes, "empty_labels": empty_labels, "issue_count": len(issues)},
        "issues": issues,
        "class_distribution": dict(dist),
        "exact_duplicate_groups": exact_dups,
        "near_duplicate_pairs": near_dups,
        "provenance_groups": {g: sorted(v) for g, v in groups.items()},
        "leakage_safe_split": split, "split_counts": split_counts,
        "split_warning": None if len(groups) >= 3 else
            "Fewer than 3 source groups: all images assigned to train. Add more source videos/matches for a leakage-safe val/test split.",
        "reviewer_coverage": reviewer_coverage,
    }
