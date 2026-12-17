import assert from "node:assert";
import { readFileSync } from "node:fs";
import { activeDetections, insightsAt, youtubeEmbed } from "../cr7-intelligence-v2/src/liveAnalysis.js";

const stock = JSON.parse(readFileSync(new URL("../cr7-intelligence-v2/public/demo-stock-detections.json", import.meta.url)));
const dets = stock.detections;
assert.equal(dets.length, 43);
// t=0 exact sampled frame: ball + person boxes align by timestamp
const at0 = activeDetections(dets, 0);
assert.ok(at0.length >= 2 && at0.every(d => d.timestamp_seconds === 0));
assert.ok(at0.some(d => d.class === "sports ball") && at0.some(d => d.class === "person"));
// t between samples picks nearest frame only
const mid = activeDetections(dets, 0.4);
assert.ok(mid.length && mid.every(d => d.timestamp_seconds === mid[0].timestamp_seconds));
// far beyond clip: nothing
assert.equal(activeDetections(dets, 999).length, 0);
const ins = insightsAt({ id: 991, isDemo: false, type: "Left foot", goalType: "inside-open-play", minute: "82", opponent: "Al Feiha", competition: "Saudi Pro League", date: "2026-12-16", scoreAtGoal: "4–2", result: "4–2", assist: "Samú Costa", shirt: "7" }, 0, dets);
assert.ok(ins.some(x => x.kind === "observed") && ins.some(x => x.kind === "inferred" && /not his thoughts/.test(x.text)));
assert.ok(ins.some(x => x.kind === "detected"));
assert.equal(youtubeEmbed("https://www.youtube.com/watch?v=ziCibhCGvfk&t=1084s"),
  "https://www.youtube-nocookie.com/embed/ziCibhCGvfk?start=1084");
console.log("PASS live sync: overlay timestamp alignment + insights + youtube embed");
