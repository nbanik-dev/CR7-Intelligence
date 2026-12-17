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
export function goalSegment(url, clipSeconds = 16) {
  const t = String(url || "").match(/[?&](?:t|start)=(\d+)s?/);
  const goalAt = t ? Number(t[1]) : 0;
  // Source timestamp marks the START of the goal clip/build-up, not the goal
  // moment (boss QA: ending at t+6 cut videos before the goal). Start just
  // before it and run long enough to include goal + celebration, capped
  // before the next goal's timestamp in a compilation (clipSeconds).
  const start = Math.max(0, goalAt - 2);
  const after = Math.max(4, Math.min(16, clipSeconds || 16));
  const end = goalAt + after;
  return { start, end, seconds: end - start, goalAt };
}
// Scan position (0-15 scale) from the ACTUAL player time — never a free timer.
export function scanTAt(playerTime, segment) {
  if (!segment || playerTime == null || playerTime < segment.start) return 0;
  return Math.max(0, Math.min(15, ((playerTime - segment.start) / segment.seconds) * 15));
}
export const SIUU_AT = 9.5; // scan-scale goal moment (63% of segment)
// Single phase clock shared by scan HUD, intelligence and tactical pitch.
export const SCAN_PHASE_AT = [["APPROACH / RUN-UP",0],["CONTACT / SHOT",7.5],["BALL PATH",8.5],["GOAL",9.5],["CELEBRATION / VERDICT",12]];
export function scanPhaseAt(t){ let cur=SCAN_PHASE_AT[0][0]; for(const [label,at] of SCAN_PHASE_AT) if(t>=at) cur=label; return cur; }
// Player time at which SIUU fires — always inside the segment, even for
// shortened compilation clips (previously goalAt+9 was past the end for
// 95 goals, so SIUU/GOAL never fired or fired out of sync).
export function siuuPlayerTime(segment){ return segment.start + (SIUU_AT/15)*segment.seconds; }
export function youtubeEmbed(url, clipSeconds) {
  if (!url) return "";
  const m = String(url).match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
  if (!m) return "";
  const { start, end } = goalSegment(url, clipSeconds);
  // One goal only: end stops the compilation at this goal's segment.
  return `https://www.youtube-nocookie.com/embed/${m[1]}?playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&autoplay=1&enablejsapi=1&start=${start}&end=${end}`;
}

export function insightsAt(goal, t, detections) {
  const active = activeDetections(detections, t);
  const ball = active.find(d => /ball/i.test(d.class));
  const person = active.find(d => d.class === "person");
  const out = [];
  if (goal && !goal.isDemo) {
    out.push({ kind: "observed", text: `Goal #${goal.id}: ${goal.type} · ${goal.goalType || ""} · minute ${goal.minute}' vs ${goal.opponent} (${goal.competition}, ${goal.date}). Score ${goal.scoreAtGoal || ""}, result ${goal.result || ""}.` });
    if (goal.assist) out.push({ kind: "observed", text: `Assist: ${goal.assist}. Shirt #${goal.shirt}.` });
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
