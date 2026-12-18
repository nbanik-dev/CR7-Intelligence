import assert from "node:assert";
import { MomentDetector } from "../src/eventDetection.js";

const S = (t, ballSpeed, playerSpeed = 0.05, players = 3) =>
  ({ t, ballSeen: ballSpeed != null, ballSpeed, playerSpeed, players });

// Full sequence: build-up -> attempt -> goal (ball stops) -> celebration
{
  const d = new MomentDetector();
  assert.equal(d.update(S(0, 0.1)), null);
  assert.equal(d.update(S(1, 0.2)), null);
  const a = d.update(S(2, 0.8));
  assert.equal(a.phase, "ATTEMPT"); assert.equal(a.t, 2);
  assert.equal(d.update(S(2.6, 0.7)), null);           // ball flying
  assert.equal(d.update(S(3.2, 0.03)), null);          // stop streak 1
  const g = d.update(S(3.8, 0.02));
  assert.equal(g.phase, "GOAL");
  const c = d.update(S(4.4, 0.02, 0.35));              // players burst
  assert.equal(c.phase, "CELEBRATION");
  assert.deepEqual(d.events.map(e => e.phase), ["ATTEMPT", "GOAL", "CELEBRATION"]);
  // resets to build-up after celebration, cooldown blocks instant re-trigger
  d.update(S(9, 0.9));
  assert.equal(d.phase, "BUILD-UP");
  assert.equal(d.update(S(10, 0.9)), null);            // cooldown
  const a2 = d.update(S(14.5, 0.9));
  assert.equal(a2.phase, "ATTEMPT");
}

// Goal via ball leaving view after the shot
{
  const d = new MomentDetector();
  d.update(S(0, 0.9));                                  // attempt
  d.update(S(0.7, 0.8));
  assert.equal(d.update(S(1.4, null)), null);
  const g = d.update(S(2.0, null));
  assert.equal(g.phase, "GOAL");
  assert.ok(g.confidence < 72);                         // weaker signal, lower confidence
}

// No fake goal: shot that keeps rolling / is cleared -> back to build-up
{
  const d = new MomentDetector();
  d.update(S(0, 0.9));
  for (let t = 0.6; t <= 4.2; t += 0.6) d.update(S(t, 0.3));
  assert.equal(d.phase, "BUILD-UP");
  assert.deepEqual(d.events.map(e => e.phase), ["ATTEMPT"]);
}

// No attempt on slow ball, no celebration without a goal
{
  const d = new MomentDetector();
  for (let t = 0; t < 5; t += 0.6) assert.equal(d.update(S(t, 0.15, 0.4)), null);
  assert.equal(d.events.length, 0);
}

// Ball already stopped at attempt time does not instantly become a goal
{
  const d = new MomentDetector();
  d.update(S(0, 0.9));
  assert.equal(d.update(S(0.3, 0.01)), null);           // too soon, no flight yet
  assert.equal(d.phase, "ATTEMPT");
}

console.log("event detection: all pass");
