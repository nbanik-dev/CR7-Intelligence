# Models
- `yolov8n.pt` — Ultralytics YOLOv8n pretrained on COCO (general objects).
  Downloaded from github.com/ultralytics/assets releases v8.3.0.
  License: Ultralytics code/weights are AGPL-3.0 (enterprise license available
  from Ultralytics). Check terms before any commercial/public use.
- This is NOT a football-specific or CR7-specific model. Person detection is
  reasonable; small football ("sports ball") detection is unreliable.
- Backend uses it by default (override with YOLO_MODEL_PATH).
