import assert from "node:assert";
import { decodeYolo, filterDetections } from "../src/browserDetection.js";

// 2 candidates: person at center, ball lower-left; duplicate person for NMS.
const n = 3, data = new Float32Array(84 * n);
const set = (i, cx, cy, w, h, cls, score) => {
  data[i] = cx; data[n + i] = cy; data[2 * n + i] = w; data[3 * n + i] = h;
  data[(4 + cls) * n + i] = score;
};
set(0, 320, 320, 100, 200, 0, 0.9);
set(1, 322, 320, 100, 200, 0, 0.8); // duplicate -> NMS drops
set(2, 100, 500, 30, 30, 32, 0.6);
const rows = decodeYolo(data, n, { scale: 0.5, dx: 0, dy: 80, vw: 1280, vh: 960 });
assert.equal(rows.length, 2, JSON.stringify(rows));
assert.equal(rows[0].class, "person");
assert.deepEqual(rows[0].bbox, [540, 280, 200, 400]);
assert.equal(rows[1].class, "sports ball");
const filtered = filterDetections(rows);
assert.equal(filtered[1].class, "ball");
console.log("yolo decode + NMS + filter: PASS", rows);

// Close-up duplicate persons (contained) + ball box identical to person drop
const dup = filterDetections([
  { class: "person", score: 0.72, bbox: [325, 2, 169, 505] },
  { class: "person", score: 0.58, bbox: [340, 1, 536, 505] },
  { class: "person", score: 0.53, bbox: [671, 2, 200, 490] },
  { class: "person", score: 0.33, bbox: [436, 216, 248, 252] },
  { class: "sports ball", score: 0.29, bbox: [436, 216, 248, 246] },
]);
assert.equal(dup.filter(d => d.class === "person").length, 2, JSON.stringify(dup));
assert.equal(dup.filter(d => d.class === "ball").length, 0, JSON.stringify(dup));
console.log("containment dedupe: PASS", dup);
