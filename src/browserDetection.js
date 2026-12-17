// Browser-side live detection (TensorFlow.js COCO-SSD).
// General COCO model running on the viewer's device: person / sports ball
// boxes only. NOT football-trained, NOT CR7 identity recognition.
let detectorPromise = null;

export function loadBrowserDetector() {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      const tf = await import("@tensorflow/tfjs");
      const cocoSsd = await import("@tensorflow-models/coco-ssd");
      const load = () => Promise.race([
        cocoSsd.load({ base: "lite_mobilenet_v2" }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 45000)),
      ]);
      try {
        await tf.ready();
        return await load();
      } catch (firstError) {
        // WebGL fails on some phones/browsers: fall back to CPU and retry once.
        try { await tf.setBackend("cpu"); await tf.ready(); } catch { /* keep original error path */ }
        return load();
      }
    })();
    detectorPromise.catch(() => { detectorPromise = null; });
  }
  return detectorPromise;
}

const KEEP = { person: 0.45, "sports ball": 0.35 };

export function filterDetections(raw) {
  return (raw || [])
    .filter(d => d.class in KEEP && d.score >= KEEP[d.class])
    .map(d => ({
      class: d.class === "sports ball" ? "ball" : d.class,
      confidence: d.score,
      bbox: d.bbox, // [x, y, width, height] in video pixels
    }));
}

// Tiny IoU tracker: stable-ish #ids across frames, no identity claim.
export class SimpleTracker {
  constructor(maxAgeMs = 1200) { this.tracks = []; this.nextId = 1; this.maxAgeMs = maxAgeMs; }
  update(detections, now = performance.now()) {
    this.tracks = this.tracks.filter(t => now - t.seen <= this.maxAgeMs);
    const used = new Set();
    for (const d of detections) {
      let best = null, bestIou = 0.15;
      for (const t of this.tracks) {
        if (t.class !== d.class || used.has(t.id)) continue;
        const v = iou(t.bbox, d.bbox);
        if (v > bestIou) { bestIou = v; best = t; }
      }
      if (best) { best.bbox = d.bbox; best.seen = now; d.track_id = best.id; used.add(best.id); }
      else {
        const t = { id: this.nextId++, class: d.class, bbox: d.bbox, seen: now };
        this.tracks.push(t); d.track_id = t.id; used.add(t.id);
      }
    }
    return detections;
  }
  reset() { this.tracks = []; this.nextId = 1; }
}

function iou(a, b) {
  const x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]);
  const x2 = Math.min(a[0] + a[2], b[0] + b[2]), y2 = Math.min(a[1] + a[3], b[1] + b[3]);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = a[2] * a[3] + b[2] * b[3] - inter;
  return union > 0 ? inter / union : 0;
}

export function drawDetections(canvas, video, detections) {
  if (!canvas || !video) return;
  const W = video.videoWidth || 1280, H = video.videoHeight || 720;
  if (canvas.width !== W) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const lw = Math.max(2, W / 420), fs = Math.max(15, W / 52);
  ctx.lineWidth = lw; ctx.font = `bold ${fs}px DM Sans, sans-serif`;
  for (const d of detections) {
    const [x, y, w, h] = d.bbox;
    const color = d.class === "ball" ? "#e6c47e" : "#7ee2a8";
    ctx.strokeStyle = color;
    ctx.strokeRect(x, y, w, h);
    const label = `${d.class} #${d.track_id ?? "?"} ${Math.round(d.confidence * 100)}%`;
    const tw = ctx.measureText(label).width + 12;
    const ly = Math.max(0, y - fs - 10);
    ctx.fillStyle = color; ctx.fillRect(x, ly, tw, fs + 10);
    ctx.fillStyle = "#101008"; ctx.fillText(label, x + 6, ly + fs + 2);
  }
}
