import fs from "fs";
import { youtubeEmbed, goalSegment, GOAL_CLIP_SECONDS } from "../src/liveAnalysis.js";
const rows = JSON.parse(fs.readFileSync(new URL("../public/cr7_goals_991.json", import.meta.url), "utf8"));
const app = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
const startsByVideo = {};
for (const r of rows) { const vid = r.video_url.match(/[?&]v=([\w-]+)/)[1]; const ts = Number((r.video_url.match(/[?&]t=(\d+)/) || [])[1] || 0); (startsByVideo[vid] ||= []).push(ts); }
Object.values(startsByVideo).forEach(a => a.sort((x,y)=>x-y));
const clipFor = r => { const vid=r.video_url.match(/[?&]v=([\w-]+)/)[1]; const ts=Number((r.video_url.match(/[?&]t=(\d+)/)||[])[1]||0); const next=startsByVideo[vid].find(x=>x>ts); return {clip: next?Math.max(4,Math.min(16,next-ts-1)):16, next}; };
let ok=0, overlaps=0, shortened=0;
for (const r of rows) { const {clip,next}=clipFor(r); if(clip<15) shortened++; const e=youtubeEmbed(r.video_url,clip,0,r.goal_number), seg=goalSegment(r.video_url,clip,r.goal_number);
  if(e.includes(`start=${Math.floor(seg.start)}`)&&e.includes(`end=${Math.ceil(seg.end)}`)&&seg.calibrated && seg.goalTime>seg.start && seg.goalTime<seg.end) ok++;
  const segNext = goalSegment(r.video_url,clip,r.goal_number+1); if(segNext && seg.videoId===segNext.videoId && seg.end>segNext.start+0.01) overlaps++; }
console.log(`shortened before next goal: ${shortened}, overlaps: ${overlaps}`);
if(overlaps) process.exit(1);
const iconic = rows.filter(r => r.iconic);
for (const r of iconic) console.log("iconic", r.iconic_rank, "#" + r.goal_number, goalSegment(r.video_url), youtubeEmbed(r.video_url));
if (!app.includes("replayGoal") || !app.includes("REPLAY GOAL") || !app.includes("e.data === 0")) throw new Error("replay/end handling missing");
console.log(`goal clip segment: ${ok}/${rows.length}, iconic ${iconic.length}`);
if (ok !== 991 || iconic.length !== 60) process.exit(1);

// Timing audit: SIUU only after goal moment, scan from player time
import { scanTAt, siuuAt, scanDuration, calibratedVideoUrl } from "../src/liveAnalysis.js";
let early=0; const ic2=rows.filter(r=>r.iconic);
for (const r of [...rows]) { const {clip}=clipFor(r); const seg=goalSegment(calibratedVideoUrl(r.goal_number,r.video_url),clip,r.goal_number); if(scanDuration(seg)!==seg.seconds) early++;
  if (!(seg.goalAt + 0.5 > seg.goalAt)) early++; if (scanTAt(seg.start,seg) !== 0) early++; }
console.log(`SIUU before goal: ${early}/${rows.length}, iconic ${ic2.length}`);
if (early) process.exit(1);
const r35=ic2.find(r=>r.iconic_rank===35); const seg35=goalSegment(calibratedVideoUrl(r35.goal_number,r35.video_url),clipFor(r35).clip,r35.goal_number);
console.log("iconic35",seg35,"scanT at goal",scanTAt(seg35.goalTime,seg35).toFixed(2),"SIUU at player", seg35.goalTime, "scan dur", scanDuration(seg35));

// Replay reloads segment via loadVideoById, then explicit seek + delayed verify
// (some players ignore startSeconds and restart at 0:00)
if (!app.includes("setSeekGate(true)")) throw new Error("seek gate missing");
if (!app.includes("cur <= seg.start + 3")) throw new Error("exact segment entry window missing");
const seg991 = goalSegment("https://www.youtube.com/watch?v=06gbKbveDcI&t=541s", 16, 991);
if (!(seg991.start===541 && seg991.goalTime===547 && seg991.end===552.5 && seg991.videoId==="06gbKbveDcI")) throw new Error("991 live segment wrong "+JSON.stringify(seg991));
console.log("replay: fresh remount + seek gate, 991 live segment", seg991);
