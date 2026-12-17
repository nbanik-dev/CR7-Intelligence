"""Phase 2 scaffold: config validation, honest runner gate, metrics parsing.
Never fabricates training or metrics. Real training requires a QA-passed
dataset, Ultralytics runtime, weights, and suitable compute."""
from __future__ import annotations
import csv, io, os, shutil
from pathlib import Path

def validate_training_config(cfg: dict) -> list[str]:
    problems = []
    if not cfg.get("dataset_yaml"): problems.append("dataset_yaml is required")
    elif not Path(cfg["dataset_yaml"]).is_file(): problems.append(f"dataset_yaml not found: {cfg['dataset_yaml']}")
    if not cfg.get("base_weights"): problems.append("base_weights is required (not bundled)")
    elif not Path(cfg["base_weights"]).is_file(): problems.append(f"base_weights not found: {cfg['base_weights']}")
    if not (320 <= int(cfg.get("image_size", 640)) <= 1280): problems.append("image_size must be 320-1280")
    if not (1 <= int(cfg.get("epochs", 50)) <= 1000): problems.append("epochs must be 1-1000")
    if not (1 <= int(cfg.get("batch_size", 16)) <= 256): problems.append("batch_size must be 1-256")
    if cfg.get("device", "cpu") not in {"cpu", "cuda", "mps"}: problems.append("device must be cpu/cuda/mps")
    try:
        import ultralytics  # noqa
    except Exception:
        problems.append("ultralytics runtime is not installed")
    if cfg.get("device") == "cuda" and not shutil.which("nvidia-smi"):
        problems.append("device=cuda requested but no NVIDIA GPU detected (nvidia-smi missing)")
    return problems

def parse_results_csv(text: str) -> dict:
    """Parse a real Ultralytics results.csv. Returns last-epoch metrics only."""
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows: raise ValueError("results.csv has no data rows")
    last = { (k or "").strip(): (v or "").strip() for k, v in rows[-1].items() }
    def pick(*keys):
        for k in keys:
            if k in last and last[k] not in ("", None):
                try: return float(last[k])
                except ValueError: pass
        return None
    metrics = {
        "epochs_completed": len(rows),
        "precision": pick("metrics/precision(B)", "precision"),
        "recall": pick("metrics/recall(B)", "recall"),
        "map50": pick("metrics/mAP50(B)", "mAP50"),
        "map50_95": pick("metrics/mAP50-95(B)", "mAP50-95"),
    }
    if all(v is None for k, v in metrics.items() if k != "epochs_completed"):
        raise ValueError("No recognized metric columns (precision/recall/mAP) in results.csv")
    metrics["source"] = "parsed from supplied results.csv; not independently verified"
    return metrics
