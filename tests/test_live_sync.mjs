import assert from "node:assert";
import { readFileSync } from "node:fs";
import { activeDetections, insightsAt, youtubeEmbed, goalSegment, scanTAt, scanPlayerTime, scanPhaseAt, tacticalScenario } from "../src/liveAnalysis.js";

const stock = JSON.parse(readFileSync(new URL("../public/demo-stock-detections.json", import.meta.url)));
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
// Goal #991 official SPL segment 541-552.5, goal 547, SIUU jump 551
const seg991 = goalSegment("https://www.youtube.com/watch?v=06gbKbveDcI&t=541s", 16, 991);
assert.deepEqual([seg991.start, seg991.end, seg991.goalTime], [541, 552.5, 547]);
assert.ok(youtubeEmbed("https://www.youtube.com/watch?v=06gbKbveDcI&t=541s", 16, 7, 991).includes("start=541&end=553&_r=7"));
assert.equal(scanPhaseAt(scanTAt(541.1, seg991), seg991), "APPROACH / RUN-UP");
assert.ok(Math.abs(scanTAt(547, seg991) - 6) < 0.01);
assert.equal(scanPhaseAt(scanTAt(547.1, seg991), seg991), "GOAL");
assert.ok(Math.abs(scanPlayerTime(6, seg991) - 547) < 0.01);
assert.equal(scanTAt(552.5, seg991), 11.5);
assert.equal(tacticalScenario({ goalType: "inside-open-play", type: "Left foot" }).label, "OPEN PLAY — FINAL THIRD");
console.log("PASS live sync: overlay timestamp alignment + insights + youtube embed");
