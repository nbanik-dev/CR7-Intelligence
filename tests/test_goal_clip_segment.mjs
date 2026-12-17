import fs from "fs";
import { youtubeEmbed, goalSegment, GOAL_CLIP_SECONDS } from "../src/liveAnalysis.js";
const rows = JSON.parse(fs.readFileSync(new URL("../public/cr7_goals_991.json", import.meta.url), "utf8"));
const app = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
const startsByVideo = {};
for (const r of rows) { const vid = r.video_url.match(/[?&]v=([\w-]+)/)[1]; const ts = Number((r.video_url.match(/[?&]t=(\d+)/) || [])[1] || 0); (startsByVideo[vid] ||= []).push(ts); }
Object.values(startsByVideo).forEach(a => a.sort((x,y)=>x-y));
const clipFor = r => { const vid=r.video_url.match(/[?&]v=([\w-]+)/)[1]; const ts=Number((r.video_url.match(/[?&]t=(\d+)/)||[])[1]||0); const next=startsByVideo[vid].find(x=>x>ts); return {clip: next?Math.max(4,Math.min(15,next-ts-1)):15, next}; };
let ok=0, overlaps=0, shortened=0;
for (const r of rows) { const {clip,next}=clipFor(r); if(clip<15) shortened++; const e=youtubeEmbed(r.video_url,clip), seg=goalSegment(r.video_url,clip);
  if(e.includes(`start=${seg.start}`)&&e.includes(`end=${seg.end}`)&&seg.seconds===clip) ok++;
  if(next && seg.end>=next) overlaps++; }
console.log(`shortened before next goal: ${shortened}, overlaps: ${overlaps}`);
if(overlaps) process.exit(1);
const iconic = rows.filter(r => r.iconic);
for (const r of iconic) console.log("iconic", r.iconic_rank, "#" + r.goal_number, goalSegment(r.video_url), youtubeEmbed(r.video_url));
if (!app.includes("REPLAY GOAL") || !app.includes("e.data === 0")) throw new Error("replay/end handling missing");
console.log(`goal clip segment: ${ok}/${rows.length}, iconic ${iconic.length}`);
if (ok !== 991 || iconic.length !== 60) process.exit(1);
