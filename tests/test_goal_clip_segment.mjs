import fs from "fs";
import { youtubeEmbed, goalSegment, GOAL_CLIP_SECONDS } from "../src/liveAnalysis.js";
const rows = JSON.parse(fs.readFileSync(new URL("../public/cr7_goals_991.json", import.meta.url), "utf8"));
const app = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
let ok = 0;
for (const r of rows) {
  const e = youtubeEmbed(r.video_url), seg = goalSegment(r.video_url);
  if (e.includes(`start=${seg.start}`) && e.includes(`end=${seg.end}`) && seg.end - seg.start === GOAL_CLIP_SECONDS) ok++;
}
const iconic = rows.filter(r => r.iconic);
for (const r of iconic) console.log("iconic", r.iconic_rank, "#" + r.goal_number, goalSegment(r.video_url), youtubeEmbed(r.video_url));
if (!app.includes("REPLAY GOAL") || !app.includes("e.data === 0")) throw new Error("replay/end handling missing");
console.log(`goal clip segment: ${ok}/${rows.length}, iconic ${iconic.length}`);
if (ok !== 991 || iconic.length !== 60) process.exit(1);
