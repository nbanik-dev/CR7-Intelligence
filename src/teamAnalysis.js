// Live AI Box team / match estimates for the user's OWN video.
// Honest scope: everything here is estimated from 2D screen boxes +
// jersey colours. No pitch calibration, no VAR, no official tracking.
//   TEAM      = two jersey-colour clusters (A / B)
//   JERSEY #  = only when the device itself can read text in frame
//               (parseJerseyNumber); otherwise shown as not readable
//   PASS      = ball leaves one player's control, arrives at another
//   OFFSIDE   = attackers beyond the 2nd-last defender line (guess:
//               attacking direction from recent ball movement)
//   SPRINT / DISTANCE = screen movement scaled by ~30m frame width
//   FORMATION = line counts from average player positions (wide view)
//   HIGHLIGHTS / REPORT = built from the moments + stats above

export const FRAME_WIDTH_METERS = 30;
export const FRAME_HEIGHT_METERS = 17; // 16:9 framing approx
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function colorDistance(a, b) {
  if (!a || !b) return Infinity;
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
export function colorCss(c) {
  return c ? `rgb(${c.map(v => Math.round(clamp(v, 0, 255))).join(",")})` : "#888";
}
// Pitch green / very dark / blown-out pixels are not jersey colour.
export function isJerseyPixel(r, g, b) {
  if (g > r + 18 && g > b + 18) return false;      // grass
  const lum = 0.3 * r + 0.59 * g + 0.11 * b;
  return lum > 25 && lum < 245;
}
export function averageJerseyColor(pixels) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i + 2 < pixels.length; i += 4) {
    if (!isJerseyPixel(pixels[i], pixels[i + 1], pixels[i + 2])) continue;
    r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2]; n++;
  }
  return n >= 8 ? [r / n, g / n, b / n] : null;
}

// Deterministic 2-cluster split of jersey colours. Returns per-player
// team ("A"/"B"/null) + cluster colours. One colour only -> all "A",
// teamB null (never invent a second team).
export function assignTeams(players) {
  const colored = players.filter(p => p.color);
  if (!colored.length) return { teams: players.map(() => null), colorA: null, colorB: null };
  // Seed with the two most distant colours.
  let s1 = colored[0].color, s2 = null, best = 0;
  for (const p of colored) for (const q of colored) {
    const d = colorDistance(p.color, q.color);
    if (d > best) { best = d; s1 = p.color; s2 = q.color; }
  }
  if (!s2 || best < 55) {
    return { teams: players.map(p => (p.color ? "A" : null)), colorA: s1, colorB: null };
  }
  let cA = [...s1], cB = [...s2];
  for (let iter = 0; iter < 6; iter++) {
    const sumA = [0, 0, 0], sumB = [0, 0, 0]; let nA = 0, nB = 0;
    for (const p of colored) {
      if (colorDistance(p.color, cA) <= colorDistance(p.color, cB)) {
        sumA[0] += p.color[0]; sumA[1] += p.color[1]; sumA[2] += p.color[2]; nA++;
      } else {
        sumB[0] += p.color[0]; sumB[1] += p.color[1]; sumB[2] += p.color[2]; nB++;
      }
    }
    if (nA) cA = sumA.map(v => v / nA);
    if (nB) cB = sumB.map(v => v / nB);
  }
  return {
    teams: players.map(p => !p.color ? null
      : colorDistance(p.color, cA) <= colorDistance(p.color, cB) ? "A" : "B"),
    colorA: cA, colorB: cB,
  };
}

// Jersey number from device text-detection results. Only a clean
// 1-2 digit read counts; anything else is "not readable", never guessed.
export function parseJerseyNumber(texts) {
  for (const raw of texts || []) {
    const t = String(raw).trim();
    if (/^\d{1,2}$/.test(t)) {
      const n = Number(t);
      if (n >= 1 && n <= 99) return n;
    }
  }
  return null;
}

export class PassCounter {
  constructor() { this.reset(); }
  reset() {
    this.owner = null;       // { track_id, team }
    this.pending = null;     // { from, at }
    this.passes = 0; this.completed = 0; this.interceptions = 0;
    this.lastPassAt = null;
  }
  // players: [{track_id, team, cx, cy}], ball {cx,cy}|null, ballSpeed fw/s
  update({ t = 0, ball = null, ballSpeed = 0, players = [] } = {}) {
    if (!ball || !players.length) return this.snapshot();
    let nearest = null, nd = Infinity;
    for (const p of players) {
      const d = Math.hypot(p.cx - ball.cx, (p.cy - ball.cy) * 1.7);
      if (d < nd) { nd = d; nearest = p; }
    }
    const controlled = nd <= 0.09 && ballSpeed < 0.28;
    if (this.pending && t - this.pending.at > 3.5) this.pending = null; // died out
    // 0.18 fw/s ~ 19 km/h: a normal pass at 0.6-1.2s sampling cadence.
    // A dribble touch re-controlled by the same player never counts.
    if (!this.pending && this.owner && ballSpeed >= 0.18 && ballSpeed < 0.95) {
      this.pending = { from: this.owner, at: t };
    }
    if (controlled && nearest) {
      if (this.pending && nearest.track_id !== this.pending.from.track_id) {
        this.passes++;
        if (nearest.team && this.pending.from.team && nearest.team === this.pending.from.team) this.completed++;
        else if (nearest.team && this.pending.from.team) this.interceptions++;
        else this.completed++; // team unknown: count as received, not intercepted
        this.lastPassAt = t;
        this.pending = null;
      }
      this.owner = { track_id: nearest.track_id, team: nearest.team ?? null };
    }
    return this.snapshot();
  }
  snapshot() {
    return {
      passes: this.passes, completed: this.completed,
      interceptions: this.interceptions,
      accuracy: this.passes ? Math.round(100 * this.completed / this.passes) : null,
      ownerTeam: this.owner?.team ?? null, lastPassAt: this.lastPassAt,
    };
  }
}

// Offside-line estimate. attackDir +1 = attacking right, -1 = left.
// Defending team = the one camped nearer the attacked edge. Line =
// 2nd-last defender x (goalkeeper approx included). Needs both teams.
export function offsideEstimate(players, attackDir = 1) {
  const a = players.filter(p => p.team === "A"), b = players.filter(p => p.team === "B");
  if (a.length < 2 || b.length < 2) return null;
  const avg = xs => xs.reduce((s, p) => s + p.cx, 0) / xs.length;
  const edge = attackDir > 0 ? 1 : 0;
  const distA = Math.abs(avg(a) - edge), distB = Math.abs(avg(b) - edge);
  const defenders = distA <= distB ? a : b;
  const attackers = distA <= distB ? b : a;
  const sorted = [...defenders].sort((p, q) => attackDir > 0 ? q.cx - p.cx : p.cx - q.cx);
  const lineX = sorted[1].cx; // second-last defender
  const beyond = attackers.filter(p => attackDir > 0 ? p.cx > lineX + 0.01 : p.cx < lineX - 0.01).length;
  return { lineX: Math.round(lineX * 100) / 100, beyond, attackDir,
    defendingTeam: distA <= distB ? "A" : "B" };
}

// Formation guess from average positions of one team (left->right lines).
export function formationGuess(positions) {
  const xs = (positions || []).map(p => p.cx).filter(Number.isFinite).sort((x, y) => x - y);
  if (xs.length < 7) return null; // too few seen: no guess
  // 3-means on x, seeded at thirds.
  let centers = [xs[Math.floor(xs.length * 0.15)], xs[Math.floor(xs.length * 0.5)], xs[Math.floor(xs.length * 0.85)]];
  let groups = [[], [], []];
  for (let iter = 0; iter < 8; iter++) {
    groups = [[], [], []];
    for (const x of xs) {
      let bi = 0, bd = Infinity;
      centers.forEach((c, i) => { const d = Math.abs(x - c); if (d < bd) { bd = d; bi = i; } });
      groups[bi].push(x);
    }
    centers = centers.map((c, i) => groups[i].length
      ? groups[i].reduce((s, v) => s + v, 0) / groups[i].length : c);
  }
  const counts = groups.map(g => g.length);
  if (counts.some(c => c === 0)) return null;
  return counts.join("-");
}

export class PlayerMotion {
  constructor() { this.reset(); }
  reset() {
    this.prev = {};          // track_id -> {cx, cy, t}
    this.distanceM = 0;      // all tracked players, screen estimate
    this.topKmh = 0;
    this.sprints = 0;
    this.sprinting = {};     // track_id -> bool (hysteresis)
    this.avgPos = {};        // track_id -> {x, y, n, team}
  }
  update({ t = 0, players = [], seeked = false } = {}) {
    if (seeked) { this.prev = {}; this.sprinting = {}; }
    for (const p of players) {
      const q = this.prev[p.track_id];
      if (q && !seeked) {
        const dt = t - q.t;
        if (dt > 0.05 && dt <= 3) {
          const dxM = (p.cx - q.cx) * FRAME_WIDTH_METERS;
          const dyM = (p.cy - q.cy) * FRAME_HEIGHT_METERS;
          const dist = Math.hypot(dxM, dyM);
          const kmh = dist / dt * 3.6;
          // Jitter / ID-swap teleports are not running.
          if (kmh <= 45) {
            this.distanceM += dist;
            if (kmh > this.topKmh) this.topKmh = kmh;
            if (kmh >= 25 && !this.sprinting[p.track_id]) {
              this.sprints++; this.sprinting[p.track_id] = true;
            } else if (kmh < 18) this.sprinting[p.track_id] = false;
          }
        }
      }
      this.prev[p.track_id] = { cx: p.cx, cy: p.cy, t };
      const a = this.avgPos[p.track_id] ||= { x: 0, y: 0, n: 0, team: p.team ?? null };
      a.x += p.cx; a.y += p.cy; a.n++; if (p.team) a.team = p.team;
    }
    return this.snapshot();
  }
  formation(team) {
    const pos = Object.values(this.avgPos)
      .filter(a => a.team === team && a.n >= 3)
      .map(a => ({ cx: a.x / a.n, cy: a.y / a.n }));
    return formationGuess(pos);
  }
  snapshot() {
    return {
      distanceM: Math.round(this.distanceM),
      topKmh: Math.round(this.topKmh),
      sprints: this.sprints,
      formationA: this.formation("A"),
      formationB: this.formation("B"),
    };
  }
}

// Highlight clips from moment events: merge overlaps, pad the moment.
export function highlightClips(events, duration = Infinity) {
  const clips = (events || [])
    .filter(e => ["ATTEMPT", "GOAL", "CELEBRATION"].includes(e.phase))
    .map(e => ({
      label: e.phase, at: e.t,
      start: Math.max(0, Math.round((e.t - 3) * 10) / 10),
      end: Math.min(duration, Math.round((e.t + 4) * 10) / 10),
    }))
    .sort((a, b) => a.start - b.start);
  const merged = [];
  for (const c of clips) {
    const last = merged[merged.length - 1];
    if (last && c.start <= last.end) {
      last.end = Math.max(last.end, c.end);
      if (!last.label.includes(c.label)) last.label += " + " + c.label;
    } else merged.push({ ...c });
  }
  return merged;
}

export function reportLines({ videoName = "video", moment, shot, team, generatedAt = "" } = {}) {
  const L = [];
  L.push("CR7 INTELLIGENCE - LIVE AI BOX REPORT");
  L.push(`Video: ${videoName}`);
  if (generatedAt) L.push(`Generated: ${generatedAt}`);
  L.push("");
  L.push("KEY MOMENTS (AI guess from movement, not a referee)");
  if (moment?.events?.length) for (const e of moment.events)
    L.push(`- ${e.phase} at ${e.t.toFixed(1)}s (${e.confidence}%) - ${e.why}`);
  else L.push("- No attempt / goal / celebration moment detected.");
  L.push("");
  L.push("SHOT METRICS (screen estimate)");
  L.push(`- Fastest shot: ${shot?.peakKmh ?? 0} km/h (est.)`);
  L.push(`- Goal chance (last shot): ${(shot?.lastChance ?? shot?.chance) != null ? (shot.lastChance ?? shot.chance) + "% (heuristic guess)" : "no shot measured"}`);
  L.push("");
  L.push("TEAM + MATCH (estimates from jersey colour + screen movement)");
  L.push(`- Players seen now: Team A ${team?.countA ?? 0}, Team B ${team?.countB ?? 0}`);
  L.push(`- Jersey number: ${team?.jerseyNumber != null ? "#" + team.jerseyNumber : "not readable on this device"}`);
  L.push(`- Passes: ${team?.passes?.passes ?? 0} (completed ${team?.passes?.completed ?? 0}, interceptions ${team?.passes?.interceptions ?? 0}${team?.passes?.accuracy != null ? `, accuracy ${team.passes.accuracy}%` : ""})`);
  L.push(`- Offside line: ${team?.offside ? `${team.offside.beyond} attacker(s) beyond the line (est., not VAR)` : "not enough players from both teams in view"}`);
  L.push(`- Formation guess: A ${team?.motion?.formationA || "need wider view"}, B ${team?.motion?.formationB || "need wider view"}`);
  L.push("");
  L.push("PLAYER MOTION (screen estimate, ~30m frame width)");
  L.push(`- Total tracked distance: ${team?.motion?.distanceM ?? 0} m (est.)`);
  L.push(`- Top player speed: ${team?.motion?.topKmh ?? 0} km/h (est.)`);
  L.push(`- Sprints (25+ km/h est.): ${team?.motion?.sprints ?? 0}`);
  L.push("");
  L.push("HONEST LIMITS");
  L.push("- Estimates from 2D screen movement only. No camera calibration,");
  L.push("  no goal-line technology, no VAR, no official tracking data.");
  L.push("- Team split is by jersey colour; similar kits can mix up.");
  L.push("- Numbers change with camera framing and zoom.");
  return L;
}

// Minimal real PDF (text only) so the report downloads as .pdf anywhere.
export function pdfFromLines(lines) {
  const esc = s => String(s).replace(/[^\x20-\x7E]/g, "-")
    .replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const perPage = 46, pages = [];
  for (let i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage));
  if (!pages.length) pages.push(["(empty report)"]);
  const objects = [];
  const add = body => { objects.push(body); return objects.length; }; // 1-based
  const fontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const pageIds = [];
  for (const page of pages) {
    const text = ["BT /F1 11 Tf 48 792 Td 15 TL",
      ...page.map((l, i) => `${i ? "T* " : ""}(${esc(l)}) Tj`), "ET"].join("\n");
    const contentId = add(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
    pageIds.push(add(`<< /Type /Page /Parent PAGES_ID /MediaBox [0 0 595 842] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`));
  }
  const pagesId = add(`<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body.replace("PAGES_ID", `${pagesId} 0 R`)}\nendobj\n`;
  });
  const xrefAt = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++)
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefAt}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

// Facade used by App.jsx: feed every detection sample, read snapshot().
export class TeamAnalysis {
  constructor() { this.reset(); }
  reset() {
    this.pass = new PassCounter();
    this.motion = new PlayerMotion();
    this.colorA = null; this.colorB = null;
    this.countA = 0; this.countB = 0;
    this.offside = null;
    this.attackDir = 1;
    this.jerseyNumber = null;
    this.teamByTrack = {};
  }
  // players: [{track_id, cx, cy, color}], ball {cx,cy}|null
  update({ t = 0, ball = null, ballSpeed = 0, ballDx = 0, players = [], seeked = false } = {}) {
    const { teams, colorA, colorB } = assignTeams(players);
    if (colorA) this.colorA = colorA;
    if (colorB) this.colorB = colorB;
    const tagged = players.map((p, i) => ({ ...p, team: teams[i] }));
    this.countA = tagged.filter(p => p.team === "A").length;
    this.countB = tagged.filter(p => p.team === "B").length;
    this.teamByTrack = Object.fromEntries(tagged.map(p => [p.track_id, p.team]));
    if (Math.abs(ballDx) > 0.15) this.attackDir = ballDx > 0 ? 1 : -1;
    const off = offsideEstimate(tagged, this.attackDir);
    if (off) this.offside = off;
    this.pass.update({ t, ball, ballSpeed, players: tagged });
    this.motion.update({ t, players: tagged, seeked });
    return this.snapshot();
  }
  snapshot() {
    return {
      colorA: this.colorA, colorB: this.colorB,
      countA: this.countA, countB: this.countB,
      jerseyNumber: this.jerseyNumber,
      passes: this.pass.snapshot(),
      offside: this.offside,
      motion: this.motion.snapshot(),
      teamByTrack: { ...this.teamByTrack },
    };
  }
}
