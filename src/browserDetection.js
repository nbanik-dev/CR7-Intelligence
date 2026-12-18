// Browser-side live detection.
// Primary: high-accuracy YOLO11 (Ultralytics, AGPL-3.0) ONNX via
// onnxruntime-web WASM: YOLO11m on phone, YOLO11l on desktop (boss:
// best model, accuracy first, slow is fine; x rejected: 220MB
// download + tab-memory crash risk for +1.3 mAP over l). Still a general COCO model: NOT
// football-trained, NOT CR7 identity recognition.
// Fallback chain: smaller YOLO11 -> TensorFlow.js COCO-SSD mobilenet_v2.
let detectorPromise = null;
// Crash-safe: iOS Safari tab crashed (memory jetsam) under full-rate
// YOLO11 ONNX WebGPU + tensor leak. Fixes kept: WASM only, 1 thread,
// tensor dispose, buffer reuse, throttled inference (slow is fine),
// auto-stop on page leave (App.jsx). That makes the bigger s/m models
// safe to run; interval is long so the tab never saturates.
export const IS_PHONE = typeof navigator !== "undefined" && (
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820));
export const DETECT_INTERVAL_MS = IS_PHONE ? 1200 : 600;

const YOLO_BASE = "https://huggingface.co/unileon-robotics/YOLO11-ONNX/resolve/main/dynamic/";
const YOLO_CHAIN = IS_PHONE ? ["yolo11m", "yolo11s", "yolo11n"] : ["yolo11l", "yolo11m", "yolo11s", "yolo11n"];
const SIZE = 640;
const CLASSES = { 0: "person", 32: "sports ball" };
const THRESH = { person: 0.30, "sports ball": 0.20 };

async function loadYolo(name) {
  const ort = await import("onnxruntime-web/webgpu");
  ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/";
  ort.env.wasm.numThreads = 1;
  const providers = ["wasm"];
  const session = await Promise.race([
    ort.InferenceSession.create(YOLO_BASE + name + ".onnx", { executionProviders: providers, graphOptimizationLevel: "all" }),
    new Promise((_, reject) => setTimeout(() => reject(new Error("yolo timeout")), 120000)),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE; canvas.height = SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const input = new Float32Array(3 * SIZE * SIZE);
  return {
    kind: name + " best accuracy",
    async detect(video) {
      const vw = video.videoWidth, vh = video.videoHeight;
      if (!vw || !vh) return [];
      const scale = Math.min(SIZE / vw, SIZE / vh);
      const dw = Math.round(vw * scale), dh = Math.round(vh * scale);
      const dx = (SIZE - dw) / 2, dy = (SIZE - dh) / 2;
      ctx.fillStyle = "rgb(114,114,114)"; ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.drawImage(video, dx, dy, dw, dh);
      const img = ctx.getImageData(0, 0, SIZE, SIZE).data;
      const plane = SIZE * SIZE;
      for (let i = 0; i < plane; i++) {
        input[i] = img[i * 4] / 255;
        input[plane + i] = img[i * 4 + 1] / 255;
        input[2 * plane + i] = img[i * 4 + 2] / 255;
      }
      const tensor = new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]);
      let out;
      try {
        out = await session.run({ [session.inputNames[0]]: tensor });
        const data = out[session.outputNames[0]].data;
        const n = data.length / 84;
        return decodeYolo(data, n, { scale, dx, dy, vw, vh });
      } finally {
        try { tensor.dispose?.(); } catch {}
        if (out) for (const t of Object.values(out)) { try { t.dispose?.(); } catch {} }
      }
    },
  };
}

// data: [84 x n] cx,cy,w,h + 80 class scores. Returns COCO-SSD-shaped rows.
export function decodeYolo(data, n, { scale, dx, dy, vw, vh }) {
  const rows = [];
  for (let i = 0; i < n; i++) {
    for (const [clsIdx, name] of Object.entries(CLASSES)) {
      const score = data[(4 + Number(clsIdx)) * n + i];
      if (score < THRESH[name]) continue;
      const cx = data[i], cy = data[n + i], w = data[2 * n + i], h = data[3 * n + i];
      const x = (cx - w / 2 - dx) / scale, y = (cy - h / 2 - dy) / scale;
      const bw = w / scale, bh = h / scale;
      if (bw < 4 || bh < 4) continue;
      rows.push({ class: name, score, bbox: [
        Math.max(0, Math.min(vw - 1, x)), Math.max(0, Math.min(vh - 1, y)),
        Math.min(bw, vw), Math.min(bh, vh)] });
    }
  }
  rows.sort((a, b) => b.score - a.score);
  const kept = [];
  for (const r of rows) {
    if (kept.some(k => k.class === r.class && iou(k.bbox, r.bbox) > 0.45)) continue;
    kept.push(r);
    if (kept.length >= 30) break;
  }
  return kept;
}

async function loadCoco() {
  const tf = await import("@tensorflow/tfjs");
  const cocoSsd = await import("@tensorflow-models/coco-ssd");
  const load = () => Promise.race([
    cocoSsd.load({ base: "mobilenet_v2" }),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 45000)),
  ]);
  try {
    if (IS_PHONE) { try { await tf.setBackend("cpu"); } catch {} }
    await tf.ready();
    const model = await load();
    return { kind: "COCO-SSD fallback", detect: (v, max, min) => model.detect(v, max, min) };
  } catch (firstError) {
    try { await tf.setBackend("cpu"); await tf.ready(); } catch { /* keep original error path */ }
    const model = await load();
    return { kind: "COCO-SSD fallback", detect: (v, max, min) => model.detect(v, max, min) };
  }
}

export function loadBrowserDetector() {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      for (const name of YOLO_CHAIN) {
        try { return await loadYolo(name); } catch { /* try smaller model */ }
      }
      return loadCoco();
    })();
    detectorPromise.catch(() => { detectorPromise = null; });
  }
  return detectorPromise;
}

const KEEP = { person: 0.30, "sports ball": 0.20 };

export function filterDetections(raw) {
  const rows = (raw || [])
    .filter(d => d.class in KEEP && d.score >= KEEP[d.class])
    .map(d => ({
      class: d.class === "sports ball" ? "ball" : d.class,
      confidence: d.score,
      bbox: d.bbox,
    }))
    .sort((a, b) => b.confidence - a.confidence);
  // Drop duplicates IoU-NMS misses: close-up legs split into several
  // "person" boxes mostly contained in the main person box, and a
  // "ball" box identical to a person box is that person, not a ball.
  const kept = [];
  for (const r of rows) {
    const dup = kept.some(k => {
      if (k.class === r.class) {
        const [x, y, w, h] = r.bbox;
        const ix = Math.max(0, Math.min(x + w, k.bbox[0] + k.bbox[2]) - Math.max(x, k.bbox[0]));
        const iy = Math.max(0, Math.min(y + h, k.bbox[1] + k.bbox[3]) - Math.max(y, k.bbox[1]));
        return w * h > 0 && (ix * iy) / (w * h) > 0.85;
      }
      return false;
    });
    const ballIsPerson = r.class === "ball" && rows.some(k => k.class === "person" && iou(k.bbox, r.bbox) > 0.8);
    if (!dup && !ballIsPerson) kept.push(r);
  }
  return kept;
}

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

export function drawDetections(canvas, video, detections, teamByTrack = {}) {
  if (!canvas || !video) return;
  const W = video.videoWidth || 1280, H = video.videoHeight || 720;
  if (canvas.width !== W) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const lw = Math.max(2, W / 420), fs = Math.max(15, W / 52);
  ctx.lineWidth = lw; ctx.font = `bold ${fs}px DM Sans, sans-serif`;
  for (const d of detections) {
    const [x, y, w, h] = d.bbox;
    const team = teamByTrack[d.track_id];
    const color = d.class === "ball" ? "#ffffff" : team === "A" ? "#e6c47e" : team === "B" ? "#6cb8ff" : "#7ee2a8";
    ctx.strokeStyle = color;
    ctx.strokeRect(x, y, w, h);
    const label = `${d.class}${team ? " " + team : ""} #${d.track_id ?? "?"} ${Math.round(d.confidence * 100)}%`;
    const tw = ctx.measureText(label).width + 12;
    const ly = Math.max(0, y - fs - 10);
    ctx.fillStyle = color; ctx.fillRect(x, ly, tw, fs + 10);
    ctx.fillStyle = "#101008"; ctx.fillText(label, x + 6, ly + fs + 2);
  }
}
