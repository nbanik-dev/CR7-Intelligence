import fs from "fs";
import { goalSegment, scanTAt, scanPhaseAt, siuuPlayerTime, siuuAt, scanDuration, calibratedVideoUrl, youtubeEmbed } from "../src/liveAnalysis.js";
const rows = JSON.parse(fs.readFileSync(new URL("../public/cr7_goals_991.json", import.meta.url), "utf8"));
const app = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
// guards against regressions boss caught
if (!app.includes("let lastCur = null")) throw new Error("paused video can start scan");
if (app.includes("seg.goalAt + 9")) throw new Error("SIUU trigger outside short segments");
if (!app.includes("scanRef.current.sync")) throw new Error("replay does not restart sync");
if (!app.includes("scanPhaseAt(t, segment)")) throw new Error("tactics not on shared phase clock");
if (!app.includes("Auto-stop enforcer")) throw new Error("segment-end pause enforcer missing (video kept playing after guide done)");
const starts={}; for(const r of rows){const vid=r.video_url.match(/[?&]v=([\w-]+)/)[1];const ts=Number((r.video_url.match(/[?&]t=(\d+)/)||[])[1]||0);(starts[vid]||=[]).push(ts);}
Object.values(starts).forEach(a=>a.sort((x,y)=>x-y));
const clipFor=r=>{const vid=r.video_url.match(/[?&]v=([\w-]+)/)[1];const ts=Number((r.video_url.match(/[?&]t=(\d+)/)||[])[1]||0);const next=starts[vid].find(x=>x>ts);return next?Math.max(4,Math.min(16,next-ts-1)):16;};
let ok=0, short=0; const order=["APPROACH / RUN-UP","CONTACT / SHOT","BALL PATH","GOAL","CELEBRATION / VERDICT"];
for(const r of rows){
  const seg=goalSegment(calibratedVideoUrl(r.goal_number, r.video_url), clipFor(r), r.goal_number); if(scanDuration(seg)!==seg.end-seg.start) throw new Error(`#${r.goal_number} scan duration != segment`); if(seg.seconds<18) short++;
  // simulate player time start->end at 10fps: scan monotonic, phases in order,
  // SIUU inside segment, replay seek returns scan to 0, tactics phase == scan phase
  let prev=-1, phases=[], siuuCur=null;
  for(let cur=seg.start; cur<=seg.end+1e-9; cur+=0.1){
    const t=scanTAt(cur,seg); if(t<prev-1e-9) throw new Error(`#${r.goal_number} scan backwards`);
    prev=t; const ph=scanPhaseAt(t, seg); if(phases.at(-1)!==ph) phases.push(ph);
    if(siuuCur===null && t>=siuuAt(seg)) siuuCur=cur;
  }
  if(JSON.stringify(phases)!==JSON.stringify(order)) throw new Error(`#${r.goal_number} phases ${phases}`);
  if(siuuCur===null || siuuCur>seg.end) throw new Error(`#${r.goal_number} SIUU outside segment`);
  if(siuuPlayerTime(seg) <= seg.goalTime) throw new Error(`#${r.goal_number} SIUU not after goal (celebration)`);
  if(Math.abs(siuuCur-siuuPlayerTime(seg))>0.11) throw new Error(`#${r.goal_number} SIUU offset`);
  if(scanTAt(seg.start,seg)!==0) throw new Error(`#${r.goal_number} replay not at 0`);
  if(!youtubeEmbed(calibratedVideoUrl(r.goal_number,r.video_url),clipFor(r),0,r.goal_number).includes(`end=${Math.ceil(seg.end)}`)) throw new Error(`#${r.goal_number} embed end`);
  ok++;
}
console.log(`scan timing simulation: ${ok}/${rows.length} pass, shortened segments ${short}, SIUU inside segment for all`);
for(const n of [1,35,97,117,649,820,987,991]){const r=rows.find(x=>x.goal_number===n);const seg=goalSegment(calibratedVideoUrl(r.goal_number,r.video_url),clipFor(r),r.goal_number);console.log(`sample #${n} seg ${seg.start}-${seg.end} siuu@${siuuPlayerTime(seg).toFixed(1)}`);}
// SIUU audit exact: jump visible 103 goals, graphic at jump second
import { SIUU } from "../src/siuuData.js";
let exact=0; for(const [g,[st,en]] of Object.entries(SIUU)){const r=rows.find(x=>x.goal_number===+g);const seg=goalSegment(calibratedVideoUrl(r.goal_number,r.video_url),clipFor(r),r.goal_number);if(Math.abs(siuuPlayerTime(seg)-st)>0.001) throw new Error(`#${g} SIUU not exact`);if(seg.end<en) throw new Error(`#${g} ends before landing`);exact++;}
console.log(`SIUU exact jump: ${exact}/103, fallback after goal: ${991-exact}`);
