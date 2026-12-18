import assert from "node:assert";
import {
  assignTeams, averageJerseyColor, parseJerseyNumber, PassCounter,
  offsideEstimate, formationGuess, PlayerMotion, highlightClips,
  reportLines, pdfFromLines, TeamAnalysis, colorCss,
} from "../src/teamAnalysis.js";

// Jersey colour: grass excluded, red shirt survives
{
  const px = new Uint8ClampedArray([
    40, 140, 50, 255, 40, 140, 50, 255,           // grass
    ...Array.from({ length: 10 }, () => [200, 30, 30, 255]).flat(),
  ]);
  const c = averageJerseyColor(px);
  assert.ok(c && c[0] > 180 && c[1] < 60, `red jersey ${c}`);
  assert.equal(averageJerseyColor(new Uint8ClampedArray([40, 140, 50, 255])), null);
}

// Team split: red vs blue; single colour -> no invented Team B
{
  const players = [
    { track_id: 1, cx: .2, cy: .5, color: [210, 30, 30] },
    { track_id: 2, cx: .3, cy: .5, color: [195, 40, 35] },
    { track_id: 3, cx: .7, cy: .5, color: [30, 40, 210] },
    { track_id: 4, cx: .8, cy: .5, color: [35, 50, 195] },
    { track_id: 5, cx: .5, cy: .5, color: null },
  ];
  const { teams, colorA, colorB } = assignTeams(players);
  assert.equal(teams[0], teams[1]); assert.equal(teams[2], teams[3]);
  assert.notEqual(teams[0], teams[2]); assert.equal(teams[4], null);
  assert.ok(colorA && colorB && colorCss(colorA).startsWith("rgb("));
  const one = assignTeams(players.slice(0, 2));
  assert.equal(one.colorB, null); assert.deepEqual(one.teams, ["A", "A"]);
  assert.deepEqual(assignTeams([]).teams, []);
}

// Jersey number: clean read only, never guessed
assert.equal(parseJerseyNumber(["7"]), 7);
assert.equal(parseJerseyNumber(["CR7", "10"]), 10);
assert.equal(parseJerseyNumber(["CR7", "2026", ""]), null);
assert.equal(parseJerseyNumber([]), null);
assert.equal(parseJerseyNumber(null), null);

// Pass counting: A1 -> A2 completed, A2 -> B1 interception, dribble no count
{
  const pc = new PassCounter();
  const A1 = { track_id: 1, team: "A", cx: .30, cy: .5 };
  const A2 = { track_id: 2, team: "A", cx: .55, cy: .5 };
  const B1 = { track_id: 3, team: "B", cx: .75, cy: .5 };
  const all = [A1, A2, B1];
  pc.update({ t: 0, ball: { cx: .30, cy: .5 }, ballSpeed: .05, players: all }); // A1 controls
  pc.update({ t: .6, ball: { cx: .42, cy: .5 }, ballSpeed: .5, players: all });  // pass in flight
  let s = pc.update({ t: 1.2, ball: { cx: .55, cy: .5 }, ballSpeed: .05, players: all }); // A2 receives
  assert.equal(s.passes, 1); assert.equal(s.completed, 1); assert.equal(s.accuracy, 100);
  pc.update({ t: 1.8, ball: { cx: .56, cy: .5 }, ballSpeed: .1, players: all }); // dribble, still A2
  s = pc.update({ t: 2.4, ball: { cx: .65, cy: .5 }, ballSpeed: .5, players: all });
  s = pc.update({ t: 3.0, ball: { cx: .75, cy: .5 }, ballSpeed: .05, players: all }); // B1 intercepts
  assert.equal(s.passes, 2); assert.equal(s.interceptions, 1); assert.equal(s.accuracy, 50);
  // Shot-speed ball to nobody: no fake pass
  pc.update({ t: 3.6, ball: { cx: .8, cy: .5 }, ballSpeed: 1.2, players: all });
  s = pc.update({ t: 4.2, ball: { cx: .95, cy: .2 }, ballSpeed: .05, players: all });
  assert.equal(s.passes, 2);
  pc.reset(); assert.equal(pc.snapshot().passes, 0);
}

// Offside estimate: B camped right defending, A striker beyond 2nd-last
{
  const players = [
    { team: "B", cx: .92 }, { team: "B", cx: .85 }, { team: "B", cx: .80 },
    { team: "A", cx: .88 }, { team: "A", cx: .60 }, { team: "A", cx: .40 },
  ];
  const o = offsideEstimate(players, 1);
  assert.equal(o.defendingTeam, "B"); assert.equal(o.lineX, .85); assert.equal(o.beyond, 1);
  assert.equal(offsideEstimate(players.slice(0, 3), 1), null); // one team only
  const onside = offsideEstimate(players.map(p => p.cx === .88 ? { ...p, cx: .70 } : p), 1);
  assert.equal(onside.beyond, 0);
}

// Formation: 4-3-3 lines; too few players -> null
{
  const pos = [.15, .18, .2, .22, .45, .5, .55, .78, .82, .86].map(cx => ({ cx }));
  assert.equal(formationGuess(pos), "4-3-3");
  assert.equal(formationGuess(pos.slice(0, 5)), null);
  assert.equal(formationGuess([]), null);
}

// Motion: distance + sprint episode once (hysteresis), teleport ignored
{
  const m = new PlayerMotion();
  m.update({ t: 0, players: [{ track_id: 1, team: "A", cx: .10, cy: .5 }] });
  // 0.1 frame-width in 0.6s = 3m/0.6s = 18 km/h, no sprint
  let s = m.update({ t: .6, players: [{ track_id: 1, team: "A", cx: .20, cy: .5 }] });
  assert.equal(s.distanceM, 3); assert.equal(s.sprints, 0);
  // 0.15 in 0.6s = 27 km/h sprint
  s = m.update({ t: 1.2, players: [{ track_id: 1, team: "A", cx: .35, cy: .5 }] });
  assert.equal(s.sprints, 1); assert.ok(s.topKmh >= 25);
  s = m.update({ t: 1.8, players: [{ track_id: 1, team: "A", cx: .50, cy: .5 }] }); // still sprinting
  assert.equal(s.sprints, 1);
  s = m.update({ t: 2.4, players: [{ track_id: 1, team: "A", cx: .51, cy: .5 }] }); // slows
  s = m.update({ t: 3.0, players: [{ track_id: 1, team: "A", cx: .66, cy: .5 }] }); // sprint again
  assert.equal(s.sprints, 2);
  const before = s.distanceM;
  s = m.update({ t: 3.6, players: [{ track_id: 1, team: "A", cx: .05, cy: .5 }] }); // teleport/ID swap
  assert.equal(s.distanceM, before);
  s = m.update({ t: 0.2, players: [{ track_id: 1, team: "A", cx: .9, cy: .5 }], seeked: true }); // loop
  assert.equal(s.distanceM, before);
}

// Highlights: pad + merge overlaps, ignore BUILD-UP
{
  const clips = highlightClips([
    { phase: "ATTEMPT", t: 10 }, { phase: "GOAL", t: 12 },
    { phase: "CELEBRATION", t: 30 }, { phase: "BUILD-UP", t: 5 },
  ], 40);
  assert.equal(clips.length, 2);
  assert.equal(clips[0].start, 7); assert.equal(clips[0].end, 16);
  assert.ok(clips[0].label.includes("GOAL"));
  assert.equal(clips[1].end, 34);
  assert.deepEqual(highlightClips([]), []);
}

// Report + real PDF bytes
{
  const lines = reportLines({
    videoName: "match.mp4", generatedAt: "19 Dec 2026",
    moment: { events: [{ phase: "GOAL", t: 12.3, confidence: 72, why: "Ball stopped (test)" }] },
    shot: { peakKmh: 88, chance: 64 },
    team: { countA: 5, countB: 4, jerseyNumber: null,
      passes: { passes: 3, completed: 2, interceptions: 1, accuracy: 67 },
      offside: { beyond: 1 },
      motion: { formationA: "4-3-3", formationB: null, distanceM: 420, topKmh: 31, sprints: 4 } },
  });
  const text = lines.join("\n");
  assert.ok(text.includes("GOAL at 12.3s") && text.includes("88 km/h"));
  assert.ok(text.includes("not readable") && text.includes("HONEST LIMITS"));
  const pdf = pdfFromLines(lines);
  const head = new TextDecoder().decode(pdf.slice(0, 8));
  assert.equal(head, "%PDF-1.4");
  assert.ok(new TextDecoder().decode(pdf).includes("%%EOF"));
  assert.ok(pdf.length > 800);
  assert.ok(pdfFromLines(Array.from({ length: 120 }, (_, i) => `line ${i}`)).length > pdf.length); // multi-page
}

// Facade end-to-end sample
{
  const ta = new TeamAnalysis();
  const players = [
    { track_id: 1, cx: .3, cy: .5, color: [210, 30, 30] },
    { track_id: 2, cx: .55, cy: .5, color: [200, 35, 35] },
    { track_id: 3, cx: .8, cy: .5, color: [30, 40, 210] },
    { track_id: 4, cx: .88, cy: .5, color: [35, 45, 200] },
  ];
  ta.update({ t: 0, ball: { cx: .3, cy: .5 }, ballSpeed: .05, players });
  ta.update({ t: .6, ball: { cx: .43, cy: .5 }, ballSpeed: .5, ballDx: .5, players });
  const s = ta.update({ t: 1.2, ball: { cx: .55, cy: .5 }, ballSpeed: .05, players });
  assert.equal(s.countA + s.countB, 4);
  assert.equal(s.passes.passes, 1);
  assert.ok(s.colorA && s.colorB);
  assert.equal(s.jerseyNumber, null);
  ta.reset(); assert.equal(ta.snapshot().passes.passes, 0);
}

console.log("team analysis: all pass");
