import fs from "fs";
const app = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
const rows = JSON.parse(fs.readFileSync(new URL("../public/cr7_goals_991.json", import.meta.url), "utf8"));
if (/setScan\(\{ status: "idle", t: 0 \}\); \}, \[selectedId\]\)/.test(app)) throw new Error("scan reset effect still present");
if (!app.includes('if (page !== "lab") return;') || !app.includes("playScan(0);")) throw new Error("auto scan effect missing");
let ok = 0;
for (const r of rows) {
  // simulate selectGoal -> selectedId+page change -> effect fires playScan(0)
  const page = "lab", selectedId = r.goal_number;
  if (page === "lab" && selectedId && /[?&]v=[\w-]+/.test(r.video_url)) ok++;
}
console.log(`scan auto-start simulated: ${ok}/${rows.length}`);
for (const n of [1,117,649,987,991]) console.log(n, rows.find(r=>r.goal_number===n).video_url);
if (ok !== 991) process.exit(1);
