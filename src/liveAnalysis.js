import { CALIBRATION } from "./calibrationData.js";
// Pure sync logic for Live Analysis Player (unit-tested in tests/test_live_sync.mjs)
export function activeDetections(detections, t, windowSec = 0.26) {
  if (!Array.isArray(detections)) return [];
  // nearest sampled frame within window (detections sampled at 2fps)
  let best = null, bestDt = Infinity;
  for (const d of detections) {
    const dt = Math.abs((d.timestamp_seconds ?? 0) - t);
    if (dt < bestDt) { bestDt = dt; best = d.timestamp_seconds; }
  }
  if (best === null || bestDt > windowSec) return [];
  return detections.filter(d => d.timestamp_seconds === best);
}

export const GOAL_CLIP_SECONDS = 18;
export const SIUU_AT = 9.5; // scan-scale goal moment
// Hand-checked segment overrides (boss QA, frame-checked): source timestamp
// is NOT always clip start. Goal #991: t=1084 is already AFTER the goal
// (ball in net ~1079.8, crowd/replay after) — old segment 1082-1100 showed
// crowd while scan/tactics played approach/shot. Real segment below.
// Hand-checked 18 Dec 2026 by frame sheet (1fps) on downloaded sections:
// goal moment = source t + offset. Sample offsets: #649 +3.5, #102 +3,
// #295 +5.5, #600 +4.5, #605 +5 (median +4.5). All other goals use the
// median and are labelled estimated in the UI — scan is a guide, not tracking.
export const ESTIMATED_GOAL_OFFSET = 4.5;
const SEGMENT_OVERRIDES = {
  "ziCibhCGvfk:1084": { start: 1075, end: 1095, goalTime: 1079.8, handChecked: true },
  "c_JlCriK3fY:35": { start: 31, end: 47, goalTime: 38.5, handChecked: true },
  "JC90NBGC_bA:1658": { start: 1654, end: 1670, goalTime: 1661, handChecked: true },
  "Iw1xeMPru4k:772": { start: 768, end: 784, goalTime: 777.5, handChecked: true },
  "G4vcAxJA0-8:43": { start: 39, end: 55, goalTime: 47.5, handChecked: true },
  "ClS9ul7ZM-w:84": { start: 80, end: 96, goalTime: 89, handChecked: true },
};
export function calibratedVideoUrl(goalId, fallbackUrl) {
  const c = CALIBRATION[goalId];
  if (!c) return fallbackUrl;
  return `https://www.youtube.com/watch?v=${c[0]}&t=${Math.floor(c[1])}s`;
}
export function goalSegment(url, clipSeconds = 16, goalId = null) {
  const cal = goalId != null ? CALIBRATION[goalId] : null;
  if (cal) {
    // Frame recheck 18 Dec: #991 calibration 1079.8 was the REPLAY angle
    // goal moment. Live goal is ~1072.5 (buildup 1065, ball in net 1073,
    // replay angles 1074+). Boss saw replay footage — exact live segment:
    if (Number(goalId) === 991) return { start: 1065, end: 1076, seconds: 11, goalAt: cal[1], goalTime: 1072.5, handChecked: true, calibrated: true };
    const goalTime = cal[2];
    // Only THIS goal's portion (boss): in compilations goals can be ~7s
    // apart, so cap the segment before the next goal and after the
    // previous goal on the same video.
    const prev = CALIBRATION[goalId - 1], next = CALIBRATION[goalId + 1];
    let start = Math.max(0, Math.floor(goalTime - 6));
    if (prev && prev[0] === cal[0]) start = Math.max(start, Math.min(Math.floor(goalTime - 2), Math.ceil(prev[2] + 1)));
    let end = Math.ceil(goalTime + 5);
    if (next && next[0] === cal[0]) end = Math.min(end, Math.max(Math.ceil(goalTime + 2.5), Math.floor(next[2] - 3)));
    return { start, end, seconds: end - start, goalAt: cal[1], goalTime, handChecked: true, calibrated: true };
  }
  const t = String(url || "").match(/[?&](?:t|start)=(\d+)s?/);
  const goalAt = t ? Number(t[1]) : 0;
  const vid = (String(url || "").match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/) || [])[1];
  const ov = SEGMENT_OVERRIDES[`${vid}:${goalAt}`];
  if (ov) return { ...ov, seconds: ov.end - ov.start, goalAt };
  // Source timestamp marks the START of the goal clip/build-up, not the goal
  // moment (boss QA: ending at t+6 cut videos before the goal). Start just
  // before it and run long enough to include goal + celebration, capped
  // before the next goal's timestamp in a compilation (clipSeconds).
  const start = Math.max(0, goalAt - 4);
  const after = Math.max(4, Math.min(12, clipSeconds || 12));
  const end = goalAt + after;
  const seconds = end - start;
  const goalTime = Math.min(end - 1, Math.max(start + 1, goalAt + ESTIMATED_GOAL_OFFSET));
  return { start, end, seconds, goalAt, goalTime, estimated: true };
}
// Scan position (0-15 scale) from the ACTUAL player time — never a free timer.
// Piecewise so the real goal moment always lands at SIUU_AT (9.5): approach/
// contact/ball-path before it, celebration after — tactics share this clock.
export function scanTAt(playerTime, segment) {
  if (!segment || playerTime == null || playerTime <= segment.start) return 0;
  if (playerTime >= segment.end) return 15;
  const gt = segment.goalTime ?? (segment.start + (SIUU_AT / 15) * segment.seconds);
  if (playerTime <= gt) return ((playerTime - segment.start) / Math.max(0.1, gt - segment.start)) * SIUU_AT;
  return SIUU_AT + ((playerTime - gt) / Math.max(0.1, segment.end - gt)) * (15 - SIUU_AT);
}
export function scanPlayerTime(scanT, segment) {
  const gt = segment.goalTime ?? (segment.start + (SIUU_AT / 15) * segment.seconds);
  if (scanT <= SIUU_AT) return segment.start + (scanT / SIUU_AT) * (gt - segment.start);
  return gt + ((scanT - SIUU_AT) / (15 - SIUU_AT)) * (segment.end - gt);
}
// Single phase clock shared by scan HUD, intelligence and tactical pitch.
export const SCAN_PHASE_AT = [["APPROACH / RUN-UP",0],["CONTACT / SHOT",7.5],["BALL PATH",8.5],["GOAL",9.5],["CELEBRATION / VERDICT",12]];
export function scanPhaseAt(t){ let cur=SCAN_PHASE_AT[0][0]; for(const [label,at] of SCAN_PHASE_AT) if(t>=at) cur=label; return cur; }
// Player time at which SIUU fires — always inside the segment, even for
// shortened compilation clips (previously goalAt+9 was past the end for
// 95 goals, so SIUU/GOAL never fired or fired out of sync).
export function siuuPlayerTime(segment){ return segment.goalTime ?? (segment.start + (SIUU_AT/15)*segment.seconds); }
export function youtubeEmbed(url, clipSeconds, nonce = 0) {
  if (!url) return "";
  const m = String(url).match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
  if (!m) return "";
  const { start, end } = goalSegment(url, clipSeconds);
  // One goal only: end stops the compilation at this goal's segment.
  // nonce cache-busts replay remounts so player cannot resume from 0:00.
  return `https://www.youtube-nocookie.com/embed/${m[1]}?playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&autoplay=1&enablejsapi=1&start=${start}&end=${end}${nonce ? `&_r=${nonce}` : ""}`;
}

export function insightsAt(goal, t, detections) {
  const active = activeDetections(detections, t);
  const ball = active.find(d => /ball/i.test(d.class));
  const person = active.find(d => d.class === "person");
  const out = [];
  if (goal && !goal.isDemo) {
    out.push({ kind: "observed", text: `Goal #${goal.id}: ${goal.type} · ${goal.goalType || ""} · minute ${goal.minute}' vs ${goal.opponent} (${goal.competition}, ${goal.date}). Score ${goal.scoreAtGoal || ""}, result ${goal.result || ""}.` });
    if (goal.assist) out.push({ kind: "observed", text: `Assist: ${goal.assist}` });
    if (goal.shirt) out.push({ kind: "observed", text: `CR7 Shirt: #${goal.shirt}` });
    if (goal.iconic && goal.whyIconic) out.push({ kind: "observed", text: `★ Iconic #${goal.iconicRank}: ${goal.whyIconic}` });
    if (goal.intelligence?.inferred?.length) out.push({ kind: "inferred", text: goal.intelligence.inferred[0] });
    else out.push({ kind: "inferred", text: `Why this shot (inferred, not his thoughts): ${goal.goalType === "penalty" ? "penalty — placement/power choice under pressure" : goal.goalType === "free-kick" ? "free kick — trajectory over/around the wall" : goal.type === "Header" ? "aerial contact timed to the cross" : "first-time/early strike can beat the keeper before he sets"}.` });
  }
  if (active.length) {
    out.push({ kind: "detected", text: `t=${t.toFixed(1)}s · ${active.length} detection(s): ${active.map(d => `${d.class}#${d.track_id ?? "?"} ${Math.round((d.confidence || 0) * 100)}%`).join(", ")}` });
    if (ball && person) out.push({ kind: "detected", text: `Ball centre (${Math.round(ball.center_xy[0])},${Math.round(ball.center_xy[1])}) · player centre (${Math.round(person.center_xy[0])},${Math.round(person.center_xy[1])}) in frame pixels.` });
  } else if (detections?.length) {
    out.push({ kind: "detected", text: `t=${t.toFixed(1)}s · no sampled detection at this moment (2fps sampling).` });
  }
  return out;
}

// Tactical scenario per goal type — positions match the actual situation,
// not one generic midfield run for every goal. Pitch is 700x390, goal right.
// Keyframes: [scanT, attackerX,Y, defenderX,Y, keeperX,Y, ballX,Y]
export function tacticalScenario(goal) {
  const type = goal?.goalType || goal?.situation || "";
  const body = goal?.type || goal?.body_part || "";
  if (type === "penalty") return { label: "PENALTY", keys: [
    [0, 600,215, 560,120, 688,195, 626,195],
    [6, 608,208, 560,120, 688,195, 626,195],
    [7.5, 620,200, 560,120, 686,190, 626,195],
    [9.5, 628,198, 560,120, 672,168, 688,168],
    [15, 650,215, 560,120, 665,175, 688,168]] };
  if (type === "free-kick") return { label: "FREE KICK", keys: [
    [0, 478,238, 558,168, 682,205, 500,220],
    [6, 488,232, 558,168, 682,205, 500,220],
    [7.5, 498,224, 558,168, 680,200, 500,220],
    [9.5, 505,220, 558,168, 668,165, 688,142],
    [15, 540,235, 558,168, 662,170, 688,142]] };
  if (/header/i.test(body)) return { label: "HEADER — CROSS FROM THE WING", keys: [
    [0, 520,250, 600,205, 682,195, 655,38],
    [6, 575,215, 605,198, 682,195, 660,70],
    [7.5, 608,188, 618,192, 680,192, 612,182],
    [9.5, 612,190, 620,198, 670,205, 688,178],
    [15, 640,225, 620,210, 665,205, 688,178]] };
  if (type === "outside-open-play") return { label: "LONG SHOT — OUTSIDE THE BOX", keys: [
    [0, 390,235, 500,200, 682,195, 412,228],
    [6, 435,218, 505,198, 682,195, 452,212],
    [7.5, 462,208, 512,196, 680,192, 470,205],
    [9.5, 468,208, 515,200, 670,168, 688,160],
    [15, 520,230, 520,210, 662,172, 688,160]] };
  return { label: "OPEN PLAY — FINAL THIRD", keys: [
    [0, 400,245, 540,200, 682,195, 425,238],
    [6, 500,218, 555,195, 682,195, 520,212],
    [7.5, 565,202, 580,196, 680,192, 578,198],
    [9.5, 580,202, 588,205, 668,220, 688,222],
    [15, 625,232, 590,215, 660,220, 688,222]] };
}
