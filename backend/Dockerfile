# CR7 Intelligence API — Render free web service
FROM python:3.12-slim

# ffmpeg/ffprobe for frame extraction; tesseract for jersey OCR attempt;
# libgl/glib for opencv-python-headless runtime
RUN apt-get update && apt-get install -y --no-install-recommends \
        ffmpeg tesseract-ocr libgl1 libglib2.0-0 curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
# Optional detector (large CPU torch). Uncomment to enable YOLO detection;
# without it the API still runs and honestly reports detector not configured.
# RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu \
#     && pip install --no-cache-dir ultralytics

COPY app ./app
COPY models/README.md ./models/README.md
# Model weights (yolov8n.pt, 6.3MB) are NOT in git/image by default.
# To enable: commit backend/models/yolov8n.pt or set YOLO_MODEL_PATH to a
# mounted/downloaded file. Ultralytics can also auto-download yolov8n.pt on
# first use if the optional install above is enabled.
RUN mkdir -p storage/uploads storage/frames models

ENV PORT=8000 \
    MAX_UPLOAD_MB=100 \
    PYTHONUNBUFFERED=1
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
    CMD curl -f "http://localhost:${PORT}/api/v1/health" || exit 1
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
