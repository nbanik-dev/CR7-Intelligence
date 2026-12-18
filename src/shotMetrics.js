// Live AI Box shot metrics for the user's OWN video.
// Honest scope: estimates from 2D screen movement only. No camera
// calibration, no goal-line tech, no xG model. Ball speed assumes the
// frame width covers ~30m of pitch (typical broadcast/phone framing);
// real speed scales with actual framing, so UI must label it "est.".
// Goal chance is a heuristic guess from shot power + trajectory,
// NOT a trained expected-goals model.

export const FRAME_WIDTH_METERS = 30;
export const HEAT_COLS = 12;
export const HEAT_ROWS = 7;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ballSpeed is frame-widths per second (normalized coords).
export function ballSpeedKmh(ballSpeed, frameMeters = FRAME_WIDTH_METERS) {
  if (!ballSpeed || ballSpeed <= 0) return 0;
  return clamp(ballSpeed * frameMeters * 3.6, 0, 180);
}

// Heuristic goal-chance % during a shot. Inputs normalized:
// ballSpeed (frame-widths/s), ball cx/cy (0..1), velocity dx/dy per s.
// Faster + straighter + heading toward a frame edge (where goals
// usually are in shot framing) => higher. Capped, never certain.
export function goalChance({ ballSpeed = 0, cx = 0.5, cy = 0.5, dx = 0, dy = 0 } = {}) {
  if (ballSpeed < 0.42) return null; // no shot in flight -> no number
  const power = clamp((ballSpeed - 0.42) / 0.9, 0, 1);          // 0..1
  const towardEdge = clamp(Math.abs(dx) / (Math.abs(dx) + Math.abs(dy) + 1e-6), 0, 1);
  const central = 1 - clamp(Math.abs(cy - 0.5) * 2, 0, 1);      // mid-height ball
  const chance = 12 + power * 52 + towardEdge * 16 + central * 10;
  return Math.round(clamp(chance, 5, 90));
}

// Ball velocity between detections. Gap-aware: if the ball was lost
// for a few samples, divide by the real gap (not the last sample
// interval) so reappearing does not spike the speed. A loop restart
// or seek (time goes backwards / jumps >3s) is not ball movement.
export function ballVelocity(prev, prevAt, ball, t) {
  if (!prev || !ball) return { speed: 0, dx: 0, dy: 0 };
  const gap = t - prevAt;
  if (gap <= 0 || gap > 3) return { speed: 0, dx: 0, dy: 0 };
  const dt = Math.max(0.1, gap);
  const dx = (ball.cx - prev.cx) / dt, dy = (ball.cy - prev.cy) / dt;
  return { speed: Math.hypot(dx, dy), dx, dy };
}

export class ShotMetrics {
  constructor() { this.reset(); }
  reset() {
    this.ballKmh = 0;
    this.peakKmh = 0;
    this.chance = null;
    this.lastChance = null; // kept for the report after play settles
    this.heat = new Array(HEAT_COLS * HEAT_ROWS).fill(0);
    this.heatMax = 0;
    this.samples = 0;
  }
  // players/ball: [{cx, cy}] normalized 0..1. vel: {dx, dy} ball per s.
  update({ ballSpeed = 0, ball = null, vel = { dx: 0, dy: 0 }, players = [] } = {}) {
    const kmh = ballSpeedKmh(ballSpeed);
    // Smooth so one jittery detection doesn't spike the number.
    this.ballKmh = this.ballKmh ? this.ballKmh * 0.55 + kmh * 0.45 : kmh;
    if (this.ballKmh > this.peakKmh) this.peakKmh = this.ballKmh;
    const c = ball ? goalChance({ ballSpeed, cx: ball.cx, cy: ball.cy, dx: vel.dx, dy: vel.dy }) : null;
    if (c != null) { this.chance = c; this.lastChance = c; }
    else if (ballSpeed < 0.15) this.chance = null; // play settled, clear stale %
    for (const p of players) {
      const col = clamp(Math.floor(p.cx * HEAT_COLS), 0, HEAT_COLS - 1);
      const row = clamp(Math.floor(p.cy * HEAT_ROWS), 0, HEAT_ROWS - 1);
      const i = row * HEAT_COLS + col;
      this.heat[i] += 1;
      if (this.heat[i] > this.heatMax) this.heatMax = this.heat[i];
    }
    if (players.length) this.samples++;
    return this.snapshot();
  }
  snapshot() {
    return {
      ballKmh: Math.round(this.ballKmh),
      peakKmh: Math.round(this.peakKmh),
      chance: this.chance,
      lastChance: this.lastChance,
      heat: [...this.heat],
      heatMax: this.heatMax,
      heatCols: HEAT_COLS,
      heatRows: HEAT_ROWS,
    };
  }
}
