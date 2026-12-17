"""Honest scaffolds: speed estimate + event candidates from calibrated tracks.

Everything here is labelled estimated/inferred. No identity recognition:
a track becomes "Ronaldo" only via an explicit human tag (track_tags table).
Speed requires pitch_xy_m (four-point homography calibration) + timestamps.
"""
from __future__ import annotations
import math, statistics
from collections import defaultdict

BALL_CLASSES = {"sports ball", "ball", "football"}
MAX_PLAUSIBLE_MS = 15.0  # above this, segment is flagged, not trusted


def _tracks(detections):
    tracks = defaultdict(list)
    for d in detections:
        if d.get("track_id") is None or not d.get("pitch_xy_m"):
            continue
        tracks[d["track_id"]].append(d)
    for pts in tracks.values():
        pts.sort(key=lambda d: d.get("timestamp_seconds", 0))
    return tracks


def estimate_speeds(detections):
    """Per-track speed from calibrated pitch positions. Estimated, not measured."""
    out = []
    for track_id, pts in sorted(_tracks(detections).items()):
        speeds, flagged = [], 0
        for a, b in zip(pts, pts[1:]):
            dt = float(b["timestamp_seconds"]) - float(a["timestamp_seconds"])
            if dt <= 0:
                continue
            dist = math.dist(a["pitch_xy_m"], b["pitch_xy_m"])
            v = dist / dt
            if v > MAX_PLAUSIBLE_MS:
                flagged += 1
                continue
            speeds.append(v)
        if not speeds:
            continue
        out.append({
            "track_id": track_id,
            "class": pts[0].get("class"),
            "points": len(pts),
            "median_speed_ms": round(statistics.median(speeds), 2),
            "max_speed_ms": round(max(speeds), 2),
            "max_speed_kmh": round(max(speeds) * 3.6, 1),
            "implausible_segments_flagged": flagged,
            "label": "estimated",
            "method": "distance between homography-mapped bbox centres / time between sampled frames",
            "uncertainty": "Depends on calibration accuracy, bbox centre vs feet position, "
                           "frame sampling rate and track identity switches. Not a validated measurement.",
        })
    return out


def event_candidates(detections, pitch_length_m=105.0, pitch_width_m=68.0):
    """Heuristic shot/goal candidates: ball track approaching a goal centre.

    Inferred only — a human must confirm. Requires calibrated ball positions.
    """
    goals = [(0.0, pitch_width_m / 2), (pitch_length_m, pitch_width_m / 2)]
    candidates = []
    for track_id, pts in sorted(_tracks(detections).items()):
        if str(pts[0].get("class", "")).lower() not in BALL_CLASSES or len(pts) < 2:
            continue
        for gi, goal in enumerate(goals):
            dists = [math.dist(p["pitch_xy_m"], goal) for p in pts]
            approaching = all(b <= a + 0.5 for a, b in zip(dists, dists[1:]))
            if approaching and dists[-1] < 12.0 and dists[0] - dists[-1] > 5.0:
                candidates.append({
                    "track_id": track_id,
                    "event_type_candidate": "Shot/Goal candidate",
                    "goal_end": "left" if gi == 0 else "right",
                    "start_timestamp_seconds": pts[0]["timestamp_seconds"],
                    "end_timestamp_seconds": pts[-1]["timestamp_seconds"],
                    "final_distance_to_goal_m": round(dists[-1], 2),
                    "label": "inferred_candidate",
                    "status": "needs_human_confirmation",
                    "method": "calibrated ball track monotonically approaching goal centre, ending within 12 m",
                    "warning": "Heuristic only. Generic detector ball boxes are unreliable; "
                               "confirm against footage before recording any event.",
                })
    return candidates
