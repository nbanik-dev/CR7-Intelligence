import fs from "fs";
import { tacticalScenario } from "../src/liveAnalysis.js";
const rows=JSON.parse(fs.readFileSync(new URL("../public/cr7_goals_991.json",import.meta.url),"utf8"));
const counts={}; let ok=0;
for(const r of rows){
  const g={goalType:r.goal_type,type:r.body_part}; const sc=tacticalScenario(g); counts[sc.label]=(counts[sc.label]||0)+1;
  for(const k of sc.keys){ if(k.length!==9) throw 0; for(let i=1;i<9;i+=2){ if(k[i]<0||k[i]>700||k[i+1]<0||k[i+1]>390) throw new Error(`#${r.goal_number} out of pitch`);} }
  const contact=sc.keys[2], goal=sc.keys[3];
  if(r.goal_type==="penalty" && !(contact[7]>610&&contact[7]<640&&contact[8]===195)) throw new Error(`#${r.goal_number} penalty spot`);
  if(r.goal_type==="free-kick" && !(contact[7]<589)) throw new Error(`#${r.goal_number} fk inside box`);
  if(r.body_part==="Header"&&r.goal_type!=="penalty"&&!(sc.keys[0][8]<60&&contact[1]>589)) throw new Error(`#${r.goal_number} header cross`);
  if(r.goal_type==="outside-open-play"&&r.body_part!=="Header"&&!(contact[7]<589)) throw new Error(`#${r.goal_number} long shot inside box`);
  if(goal[7]<680) throw new Error(`#${r.goal_number} ball not in goal`);
  ok++;
}
console.log(`tactical scenarios: ${ok}/991`,counts);
const app=fs.readFileSync(new URL("../src/App.jsx",import.meta.url),"utf8");
if(!app.includes("analysis-panel")||!app.includes("insightsAt(selected, scan.t")) throw new Error("analysis panel/clock missing");
console.log("analysis panel per phase: present, scan clock");
if(app.includes("M205 242")) throw new Error("midfield lane still shown for corner/header");
if(!app.includes("CORNER / CROSS")) throw new Error("corner marker missing");
console.log("corner/header lane: starts at corner, not midfield");
