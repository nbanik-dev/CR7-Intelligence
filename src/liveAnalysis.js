import { CALIBRATION } from "./calibrationData.js";
import { SIUU } from "./siuuData.js";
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
// Scan clock = REAL seconds inside the segment (0..segment.seconds).
// Fixed 15s scale removed 18 Dec: #991 segment is 11s, scan ran 15s and
// phases lagged into replay footage. SIUU/GOAL = goalTime-start per goal.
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
    // Boss 18 Dec: exact goal quickly — 6s buildup, goal+4 end (boss: 1s showed only celebration).
    // #991: start 1066.5, goal 1072.5, end 1076.5.
    const goalTime = cal[2];
    const prev = CALIBRATION[goalId - 1], next = CALIBRATION[goalId + 1];
    // Live audit 18 Dec (991/991): goal-6 start showed prev-goal replay/
    // celebration in 436/991. Source_t is the attempt clip start, so start
    // there when it gives 2.5-6s buildup; longer attempts cap at goal-6,
    // source_t after goal (replay timestamp, e.g. #991) uses goal-6.
    const offset = goalTime - cal[1];
    const buildup = offset >= 0 ? Math.min(6, Math.max(2.5, offset)) : 6;
    let start = Math.max(0, goalTime - buildup);
    if (prev && prev[0] === cal[0]) start = Math.max(start, Math.min(goalTime - 0.5, prev[2] + 2));
    // Boss 18 Dec: video was OFF before his SIUU jump in all videos.
    // End goal+6 includes run-up + SIUU jump + landing where the source
    // clip shows it, capped before next clip/goal (never next goal).
    let end = goalTime + 6;
    // #991 official SPL video (06gbKbveDcI, frame-checked 18 Dec): attempt
    // 541, live goal 547, SIUU jump 551 — end 552.5 includes jump+landing,
    // stops before crowd cut 555. Same format as other goals otherwise.
    if (goalId === 991) end = goalTime + 5.5;
    if (next && next[0] === cal[0]) {
      end = Math.min(end, Math.max(goalTime + 1.2, next[2] - 3));
      if (next[1] > goalTime + 1.2) end = Math.min(end, Math.max(goalTime + 1.2, next[1] - 0.5));
    }
    // SIUU audit 18 Dec (991/991 frame-checked): jump visible in 103 clips.
    // Extend end to landing so video never stops before his SIUU; graphic
    // fires exactly at jump time. No jump in footage (888): graphic after
    // goal in celebration (boss approved).
    const siuu = SIUU[goalId];
    if (siuu) end = Math.max(end, siuu[1] + 0.5);
    return { start, end, seconds: end - start, goalAt: cal[1], goalTime, videoId: cal[0], siuuTime: siuu ? siuu[0] : null, handChecked: true, calibrated: true };
  }
  const t = String(url || "").match(/[?&](?:t|start)=(\d+)s?/);
  const goalAt = t ? Number(t[1]) : 0;
  const vid = (String(url || "").match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/) || [])[1];
  const ov = SEGMENT_OVERRIDES[`${vid}:${goalAt}`];
  if (ov) { const start=Math.max(0,ov.goalTime-6), end=ov.goalTime+4; return { ...ov, start, end, seconds: end-start, goalAt }; }
  // Source timestamp marks the START of the goal clip/build-up, not the goal
  // moment (boss QA: ending at t+6 cut videos before the goal). Start just
  // before it and run long enough to include goal + celebration, capped
  // before the next goal's timestamp in a compilation (clipSeconds).
  const goalTime = goalAt + ESTIMATED_GOAL_OFFSET;
  const start = Math.max(0, goalTime - 6);
  const end = goalTime + 6;
  const seconds = end - start;
  return { start, end, seconds, goalAt, goalTime, estimated: true };
}
// Scan position in REAL segment seconds from ACTUAL player time.
// Duration == segment length exactly; goal moment at goalOffset(segment).
export function scanDuration(segment){ return segment?.seconds ?? Math.max(0,(segment?.end??0)-(segment?.start??0)); }
export function goalOffset(segment){
  if(!segment) return 0;
  const gt = segment.goalTime ?? (segment.start + scanDuration(segment)*0.63);
  return Math.min(scanDuration(segment), Math.max(0, gt - segment.start));
}
// Boss 18 Dec: SIUU during CELEBRATION after the goal, never before/at goal.
// = celebration phase start (goal + ~2s, compressed on short segments).
export function siuuAt(segment){
  // Frame-checked jump (103 goals incl #991 jump 551): graphic exactly then.
  if (segment?.siuuTime != null) return segment.siuuTime - segment.start;
  // Graphic exactly at his SIUU jump (~goal+4), never after segment end:
  // short capped segments put it 1.2s before end (landing still shown).
  const g=goalOffset(segment), d=scanDuration(segment);
  return Math.max(g+0.8, Math.min(g+4, d-1.2));
}
export function scanTAt(playerTime, segment) {
  if (!segment || playerTime == null) return 0;
  return Math.min(scanDuration(segment), Math.max(0, playerTime - segment.start));
}
export function scanPlayerTime(scanT, segment) {
  return segment.start + Math.min(scanDuration(segment), Math.max(0, scanT));
}
// Phases mapped to actual goal moment: approach, contact ~2s before goal,
// ball path ~1s before/at goal, GOAL at goal, celebration after.
export function scanPhaseTimes(segment){
  const g=goalOffset(segment), d=scanDuration(segment);
  const at=(v)=>Math.min(d,Math.max(0,v));
  return [["APPROACH / RUN-UP",0],["CONTACT / SHOT",at(g-Math.min(2,g*0.6))],["BALL PATH",at(g-Math.min(1,g*0.3))],["GOAL",g],["CELEBRATION / VERDICT",at(g+Math.min(2.5,Math.max(0.3,(d-g)/2)))]];
}
export const SCAN_PHASE_AT = [["APPROACH / RUN-UP",0],["CONTACT / SHOT",7.5],["BALL PATH",8.5],["GOAL",9.5],["CELEBRATION / VERDICT",12]];
export function scanPhaseAt(t, segment){
  const times = segment ? scanPhaseTimes(segment) : SCAN_PHASE_AT;
  let cur=times[0][0]; for(const [label,at] of times) if(t>=at) cur=label; return cur;
}
export function siuuPlayerTime(segment){ return segment.start + siuuAt(segment); }
export function youtubeEmbed(url, clipSeconds, nonce = 0, goalId = null) {
  if (!url) return "";
  const m = String(url).match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
  if (!m) return "";
  const { start, end } = goalSegment(url, clipSeconds, goalId);
  // One goal only: end stops the compilation at this goal's segment.
  // nonce cache-busts replay remounts so player cannot resume from 0:00.
  return `https://www.youtube-nocookie.com/embed/${m[1]}?playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&autoplay=1&enablejsapi=1&start=${Math.floor(start)}&end=${Math.ceil(end)}${nonce ? `&_r=${nonce}` : ""}`;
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
export function tacticalScenario(goal, segment = null) {
  let scenario;
  const type = goal?.goalType || goal?.situation || "";
  const body = goal?.type || goal?.body_part || "";
  if (type === "penalty") scenario = { label: "PENALTY", keys: [
    [0, 600,215, 560,120, 688,195, 626,195],
    [6, 608,208, 560,120, 688,195, 626,195],
    [7.5, 620,200, 560,120, 686,190, 626,195],
    [9.5, 628,198, 560,120, 672,168, 688,168],
    [15, 650,215, 560,120, 665,175, 688,168]] };
  else if (type === "free-kick") scenario = { label: "FREE KICK", keys: [
    [0, 478,238, 558,168, 682,205, 500,220],
    [6, 488,232, 558,168, 682,205, 500,220],
    [7.5, 498,224, 558,168, 680,200, 500,220],
    [9.5, 505,220, 558,168, 668,165, 688,142],
    [15, 540,235, 558,168, 662,170, 688,142]] };
  else if (/header/i.test(body)) scenario = { label: "HEADER — CROSS FROM THE WING", keys: [
    [0, 520,250, 600,205, 682,195, 655,38],
    [6, 575,215, 605,198, 682,195, 660,70],
    [7.5, 608,188, 618,192, 680,192, 612,182],
    [9.5, 612,190, 620,198, 670,205, 688,178],
    [15, 640,225, 620,210, 665,205, 688,178]] };
  else if (type === "outside-open-play") scenario = { label: "LONG SHOT — OUTSIDE THE BOX", keys: [
    [0, 390,235, 500,200, 682,195, 412,228],
    [6, 435,218, 505,198, 682,195, 452,212],
    [7.5, 462,208, 512,196, 680,192, 470,205],
    [9.5, 468,208, 515,200, 670,168, 688,160],
    [15, 520,230, 520,210, 662,172, 688,160]] };
  else scenario = { label: "OPEN PLAY — FINAL THIRD", keys: [
    [0, 400,245, 540,200, 682,195, 425,238],
    [6, 500,218, 555,195, 682,195, 520,212],
    [7.5, 565,202, 580,196, 680,192, 578,198],
    [9.5, 580,202, 588,205, 668,220, 688,222],
    [15, 625,232, 590,215, 660,220, 688,222]] };
  if (segment) {
    const g=goalOffset(segment), d=scanDuration(segment);
    const times=[0, Math.max(0,g-Math.min(3.5,g*0.8)), Math.max(0,g-Math.min(2,g*0.6)), g, d];
    // ensure monotonic
    for(let i=1;i<times.length;i++) times[i]=Math.max(times[i],times[i-1]);
    scenario.keys = scenario.keys.map((k,i)=>[times[i],...k.slice(1)]);
  }
  return scenario;
}
