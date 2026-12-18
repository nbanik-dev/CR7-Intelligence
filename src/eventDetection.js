// Live AI Box moment detection for the user's OWN video.
// Honest scope: this is a movement-based AI guess from the player/ball
// boxes (YOLO11/COCO-SSD), not a referee and not goal-line technology.
//   ATTEMPT     = ball suddenly moves very fast (a shot/pass strike)
//   GOAL        = right after an attempt, the ball stops dead or leaves
//                 view (net / out of frame) — guessed goal moment
//   CELEBRATION = after the goal, players burst into fast movement
//                 (running together / jumping around)
// Phases: BUILD-UP -> ATTEMPT -> GOAL -> CELEBRATION -> BUILD-UP ...
// Sample shape: { t, ballSeen, ballSpeed, playerSpeed, players }
// speeds are frame-widths per second (0..~1.5).

export const MOMENT_PHASES = ["BUILD-UP", "ATTEMPT", "GOAL", "CELEBRATION"];

const ATTEMPT_BALL_SPEED = 0.42;   // fast strike
const GOAL_BALL_STOP = 0.07;       // ball dead after the shot
const CELEB_PLAYER_SPEED = 0.22;   // players bursting into movement
const ATTEMPT_WINDOW = 4;          // goal must follow attempt within 4s
const CELEB_WINDOW = 7;            // celebration within 7s of goal
const COOLDOWN = 5;                // no new attempt for 5s after celebration

export class MomentDetector {
  constructor() { this.reset(); }
  reset() {
    this.phase = "BUILD-UP";
    this.events = [];        // { phase, t, confidence, why }
    this.attemptAt = null;
    this.goalAt = null;
    this.cooldownUntil = 0;
    this.stopStreak = 0;
    this.lostStreak = 0;
  }
  _emit(phase, t, confidence, why) {
    const ev = { phase, t: Math.round(t * 10) / 10, confidence: Math.round(confidence), why };
    this.events.push(ev);
    this.phase = phase;
    return ev;
  }
  // Returns the new event if the phase changed on this sample, else null.
  update(s) {
    const t = s.t ?? 0;
    const ballSpeed = s.ballSeen ? (s.ballSpeed ?? 0) : null;
    const playerSpeed = s.playerSpeed ?? 0;

    if (this.phase === "BUILD-UP") {
      if (t < this.cooldownUntil) return null;
      if (ballSpeed != null && ballSpeed >= ATTEMPT_BALL_SPEED) {
        this.attemptAt = t; this.stopStreak = 0; this.lostStreak = 0;
        return this._emit("ATTEMPT", t, Math.min(95, 55 + ballSpeed * 45),
          "Ball struck — sudden fast ball movement");
      }
      return null;
    }

    if (this.phase === "ATTEMPT") {
      if (t - this.attemptAt > ATTEMPT_WINDOW) {
        // Shot came to nothing we can see — back to build-up, no fake goal.
        this.phase = "BUILD-UP"; this.attemptAt = null;
        return null;
      }
      if (ballSpeed == null) this.lostStreak++; else this.lostStreak = 0;
      if (ballSpeed != null && ballSpeed <= GOAL_BALL_STOP) this.stopStreak++;
      else if (ballSpeed != null) this.stopStreak = 0;
      // Need the ball to actually travel first (>=0.6s of flight).
      const flew = t - this.attemptAt >= 0.6;
      if (flew && this.stopStreak >= 2) {
        this.goalAt = t;
        return this._emit("GOAL", t, 72, "Ball stopped dead right after the shot — guessed goal moment");
      }
      if (flew && this.lostStreak >= 2) {
        this.goalAt = t;
        return this._emit("GOAL", t, 62, "Ball left the view right after the shot — guessed goal moment");
      }
      return null;
    }

    if (this.phase === "GOAL") {
      if (playerSpeed >= CELEB_PLAYER_SPEED && (s.players ?? 0) >= 1) {
        return this._emit("CELEBRATION", t, Math.min(90, 55 + playerSpeed * 90),
          "Players burst into fast movement after the goal");
      }
      if (t - this.goalAt > CELEB_WINDOW) {
        this.phase = "BUILD-UP"; this.cooldownUntil = t + COOLDOWN;
        this.attemptAt = null; this.goalAt = null;
      }
      return null;
    }

    if (this.phase === "CELEBRATION") {
      const celebAt = this.events[this.events.length - 1]?.t ?? t;
      if (t - celebAt >= 4) {
        this.phase = "BUILD-UP"; this.cooldownUntil = t + COOLDOWN;
        this.attemptAt = null; this.goalAt = null;
      }
      return null;
    }
    return null;
  }
}
