import assert from "node:assert";
import { ballSpeedKmh, goalChance, ShotMetrics, HEAT_COLS, HEAT_ROWS } from "../src/shotMetrics.js";

// Speed estimate: 0.8 frame-widths/s * 30m * 3.6 = 86.4 km/h, capped
assert.equal(ballSpeedKmh(0), 0);
assert.ok(Math.abs(ballSpeedKmh(0.8) - 86.4) < 0.1);
assert.equal(ballSpeedKmh(5), 180);

// No shot -> no chance number (no fake %)
assert.equal(goalChance({ ballSpeed: 0.2, dx: 0.2, dy: 0 }), null);
// Hard straight shot toward edge > weak diagonal shot, both capped <=90
const hard = goalChance({ ballSpeed: 1.2, cx: 0.5, cy: 0.5, dx: 1.1, dy: 0.1 });
const weak = goalChance({ ballSpeed: 0.45, cx: 0.5, cy: 0.1, dx: 0.2, dy: 0.4 });
assert.ok(hard > weak, `${hard} > ${weak}`);
assert.ok(hard <= 90 && weak >= 5);

// Metrics: peak holds, chance clears when play settles, heatmap fills
{
  const m = new ShotMetrics();
  m.update({ ballSpeed: 0.1, ball: { cx: 0.5, cy: 0.5 }, vel: { dx: 0.1, dy: 0 }, players: [{ cx: 0.5, cy: 0.5 }] });
  assert.equal(m.chance, null);
  const s1 = m.update({ ballSpeed: 1.0, ball: { cx: 0.6, cy: 0.5 }, vel: { dx: 0.95, dy: 0.05 }, players: [{ cx: 0.5, cy: 0.5 }, { cx: 0.52, cy: 0.48 }] });
  assert.ok(s1.ballKmh > 40 && s1.peakKmh >= s1.ballKmh);
  assert.ok(s1.chance > 40);
  assert.equal(s1.heat.length, HEAT_COLS * HEAT_ROWS);
  assert.ok(s1.heatMax >= 2); // centre cell hit repeatedly
  const centre = s1.heat[Math.floor(0.5 * HEAT_ROWS) * HEAT_COLS + Math.floor(0.5 * HEAT_COLS)];
  assert.ok(centre >= 2);
  const s2 = m.update({ ballSpeed: 0.02, ball: { cx: 0.9, cy: 0.5 }, vel: { dx: 0, dy: 0 }, players: [] });
  assert.equal(s2.chance, null);            // stale % cleared
  assert.ok(s2.peakKmh >= s1.peakKmh - 1);  // peak remembered
  m.reset();
  assert.equal(m.snapshot().peakKmh, 0);
  assert.equal(m.snapshot().heatMax, 0);
}

// Out-of-frame player coords clamp into grid, never crash
{
  const m = new ShotMetrics();
  const s = m.update({ players: [{ cx: -0.5, cy: 1.7 }, { cx: 2, cy: -1 }] });
  assert.equal(s.heatMax, 1);
}

console.log("shot metrics: all pass");

// ballVelocity: loop/seek is not movement; lost-ball gap divides by real gap
import { ballVelocity } from "../src/shotMetrics.js";
assert.equal(ballVelocity({cx:0.58,cy:0.63}, 12.0, {cx:0.46,cy:0.79}, 0.6).speed, 0); // loop restart
assert.equal(ballVelocity({cx:0.5,cy:0.5}, 1, {cx:0.9,cy:0.5}, 9).speed, 0); // seek fwd
assert.ok(Math.abs(ballVelocity({cx:0.5,cy:0.5}, 0, {cx:0.62,cy:0.5}, 1.2).speed - 0.1) < 1e-9); // 1.2s gap
assert.equal(ballVelocity(null, 0, {cx:0.5,cy:0.5}, 1).speed, 0);
console.log("ballVelocity loop/gap: PASS");
