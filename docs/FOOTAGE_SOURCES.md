# Alternative footage sources (no licensed CR7 footage) — 17 Dec 2026

Boss approved alternative-footage testing. Nothing uploaded publicly;
clips live only in `cr7-intelligence-v2/backend/storage/test_footage/`.

## Stock clips downloaded (Mixkit Stock Video Free License)
License as stated on each clip page: "Free Download — download this free
stock video clip for commercial or personal use, under the Mixkit Stock
Video Free License." Attribution not required; recorded here anyway.
Do not resell unaltered copies or imply endorsement by people shown.

1. **Football player moving forward** (Mixkit #2921)
   - Page: https://mixkit.co/free-stock-video/football-player-moving-forward-2921/
   - File: https://assets.mixkit.co/videos/2921/2921-720.mp4
   - Local: `storage/test_footage/mixkit-2921-football-player-moving-forward-720.mp4`
   - 12.6s, 1280x720, 24fps. Player advancing with ball toward camera.
2. **Top view of football courts at night** (Mixkit #1613)
   - Page: https://mixkit.co/free-stock-video/top-view-of-football-courts-at-night-1613/
   - File: https://assets.mixkit.co/videos/1613/1613-720.mp4
   - Local: `storage/test_footage/mixkit-1613-football-courts-night-720.mp4`
   - 20.0s, 1280x720, 24fps. Aerial night courts, players tiny with long shadows.

Pexels was checked first (Pexels license: free personal/commercial use,
no attribution) but its download endpoint returned binary with no readable
text to the fetch tool, so Mixkit direct files were used instead.

## Results (existing analyze pipeline, yolov8n COCO, conf 0.30, 2fps sampling)
Full numbers: `storage/test_footage/stock_footage_results.json`;
evidence frames: `storage/test_footage/evidence/<clip>/`.

- Clip 2921 (close player): 25 sampled frames, 43 detections —
  person 22 (22/25 frames, avg conf 0.859), sports ball 20 (20/25 frames,
  avg conf 0.850), 1 false "fire hydrant". Tracks: ball=1, person=2.
  General COCO model works well when player/ball are large in frame.
- Clip 1613 (aerial night): 40 sampled frames, 3 detections, all false
  "airplane" (avg conf 0.489); person 0, ball 0. Players are a few pixels
  with long shadows — COCO model fails at broadcast/aerial distance.
  This is the honest gap a football-specific model must close.

## Public labelled dataset attempt
- **box2boxcam football ball detection dataset** (Hugging Face
  `Totorotibo84/box2boxcam-football-ball-detection-dataset`), author's own
  footage + annotations under **CC BY 4.0**; third-party frames are
  annotations-only and were NOT downloaded. No account/API key needed.
- Download was very slow/timeouts: subset obtained = 14 train images
  (closeup) + 13 labels in `storage/football_dataset_box2boxcam/`
  (one image missing its label due to timeout — QA flags it).
  Full set is 2,361 images; re-run `scripts/fetch_football_dataset.py`
  to resume (it skips files already present).
- Roboflow football datasets (CC BY 4.0) exist but download needs a
  Roboflow account/API key — not signed up, per instructions.
