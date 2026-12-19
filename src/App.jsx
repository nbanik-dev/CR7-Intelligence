import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight,
  BrainCircuit, ChartNoAxesCombined, Check, ChevronDown, CircleHelp,
  Clock3, Crosshair, Database, Download, Eye, FileVideo, Filter,
  Focus, Gauge, Goal, Layers3, Menu, Pause, Play, Plus, ScanEye,
  Search, ShieldCheck, SlidersHorizontal, Sparkles, Target, Upload,
  Video, Waves, X, Zap
} from "lucide-react";
import { activeDetections, insightsAt, youtubeEmbed, goalSegment, calibratedVideoUrl, scanTAt, scanPlayerTime, scanPhaseAt, tacticalScenario, scanDuration, goalOffset, siuuAt, scanPhaseTimes } from "./liveAnalysis.js";
import { loadBrowserDetector, filterDetections, SimpleTracker, drawDetections, DETECT_INTERVAL_MS } from "./browserDetection.js";
import { MomentDetector } from "./eventDetection.js";
import { ShotMetrics, ballVelocity } from "./shotMetrics.js";
import { TeamAnalysis, averageJerseyColor, parseJerseyNumber, highlightClips, reportLines, pdfFromLines, colorCss } from "./teamAnalysis.js";
import {
  Area, AreaChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis
} from "recharts";

const demoGoals = [
  {
    id: 1, label: "Demo analysis 01", date: "DEMO RECORD", season: "Illustrative",
    club: "Portugal", opponent: "Sample opponent", competition: "International",
    minute: 64, type: "Right foot", situation: "Transition attack",
    summary: "A sample scenario used to demonstrate the interface. It is not a historical Ronaldo goal.",
    observed: [
      "The sample frame places the attacker in the inside-right channel.",
      "Two defenders are represented between the ball and the goal.",
      "The goalkeeper is positioned centrally in this illustrative scene."
    ],
    inferred: [
      "A possible option is to carry the ball into the shooting lane.",
      "A quick shot may reduce the time available for defenders to close space.",
      "The actual player's thoughts cannot be established from this synthetic example."
    ],
    science: [
      ["Shot geometry", "Shooting angle and distance influence the available target area."],
      ["Body orientation", "Hip and shoulder alignment can affect the direction of a strike."],
      ["Defensive pressure", "Nearby defenders can reduce the time and space available."]
    ],
    assist: "Demo", scoreAtGoal: "1-0", result: "1-0", competition: "Demo match", shirt: 7, goalType: "open play", isDemo: true
  },
  {
    id: 2, label: "Demo analysis 02", date: "DEMO RECORD", season: "Illustrative",
    club: "Real Madrid", opponent: "Sample opponent", competition: "Club match",
    minute: 64, type: "Header", situation: "Cross into the box",
    summary: "A second synthetic scenario showing how an aerial-goal analysis could be presented.",
    observed: [
      "A cross is represented entering the penalty area.",
      "The attacker is shown moving toward the projected ball path.",
      "Defender positions are illustrative, not tracking data."
    ],
    inferred: [
      "The run may be timed to meet the cross before the defender can challenge.",
      "Aerial positioning can create a better contact point.",
      "No claim is made about the player's private thought process."
    ],
    science: [
      ["Ball trajectory", "The cross path and arrival point help describe the aerial contest."],
      ["Jump mechanics", "Take-off timing and body coordination contribute to elevation."],
      ["Contact", "Head and torso alignment influence the direction of the ball."]
    ],
    assist: "Demo", scoreAtGoal: "2-1", result: "2-1", competition: "Demo match", shirt: 7, goalType: "header", isDemo: true
  }
];


const navItems = [
  ["Home", "home"], ["Goal Lab", "lab"], ["Live AI Box", "livebox"], ["Archive 991", "archive"],
  ["Iconic 60", "iconic"],
  ["Jersey History", "jersey"], ["Video Library", "videos"]
];

function SectionTitle({ eyebrow, title, detail }) {
  return <div className="section-title">
    <div><div className="eyebrow">{eyebrow}</div><h2>{title}</h2></div>
    {detail && <p>{detail}</p>}
  </div>;
}

function PitchMap({ activeGoal, scan, localMode, liveBoxes = [], segment = null }) {
  const [showLanes, setShowLanes] = useState(true);
  const [showPressure, setShowPressure] = useState(true);
  const t = scan?.t || 0;
  const scenario = tacticalScenario(activeGoal, segment); const goalAtT = segment ? goalOffset(segment) : 9.5; const contactAtT = segment ? Math.max(0, goalAtT - 2) : 7.5;
  const keys = scenario.keys;
  const seg = keys.findIndex((k,i) => i < keys.length-1 && t >= k[0] && t <= keys[i+1][0]);
  const a = keys[Math.max(0,seg)], b = keys[Math.min(keys.length-1,Math.max(0,seg)+1)];
  const f = b[0] === a[0] ? 0 : Math.min(1, Math.max(0,(t-a[0])/(b[0]-a[0])));
  const pos = i => a[i] + (b[i]-a[i])*f;
  const [ax,ay,dx,dy,kx,ky,bx,by] = [pos(1),pos(2),pos(3),pos(4),pos(5),pos(6),pos(7),pos(8)];
  const phase = localMode ? "YOUR VIDEO" : scan?.status === "idle" ? "PRESS PLAY GUIDE" : scanPhaseAt(t, segment).replace("GOAL","GOAL!").replace("CELEBRATION / VERDICT","CELEBRATION");
  return <div className="pitch-wrap">
    <div className="pitch-toolbar">
      <span className="live-label"><i /> LIVE TACTICAL VIEW · {localMode ? phase : `${scenario.label} · ${phase}`}</span>
      <div className="pitch-toggles">
        <button className={showLanes ? "toggle active" : "toggle"} onClick={() => setShowLanes(v => !v)}><Waves size={13}/> Lanes</button>
        <button className={showPressure ? "toggle active" : "toggle"} onClick={() => setShowPressure(v => !v)}><Focus size={13}/> Pressure</button>
      </div>
    </div>
    <svg className="pitch" viewBox="0 0 700 390" role="img" aria-label="Live tactical pitch map synced with the scan guide">
      <defs><pattern id="grass" width="140" height="390" patternUnits="userSpaceOnUse"><rect width="70" height="390" fill="#1d5c3a"/><rect x="70" width="70" height="390" fill="#237047"/></pattern></defs>
      <rect x="1" y="1" width="698" height="388" rx="5" fill="url(#grass)" stroke="#a8b6a8" strokeOpacity=".65" strokeWidth="2"/>
      <g fill="none" stroke="#d9e2d9" strokeOpacity=".9" strokeWidth="1.5"><path d="M350 1V389"/><circle cx="350" cy="195" r="58"/><rect x="589" y="91" width="110" height="208"/><rect x="659" y="143" width="40" height="104"/><rect x="1" y="91" width="110" height="208"/></g>
      {/* Lane starts where the play starts — corner/wing for headers, never midfield */}
      {showLanes && !localMode && <path d={scenario.label.startsWith('HEADER') ? `M655 38 Q690 115 612 182` : `M${keys[0][7]} ${keys[0][8]} Q${(keys[0][7]+685)/2} ${Math.min(keys[0][8],195)-40} 685 195`} fill="none" stroke="#e4c27e" strokeWidth="2.5" strokeDasharray="8 7" opacity=".9"/>}
      {!localMode && scenario.label.startsWith('HEADER') && <><circle cx="655" cy="38" r="7" fill="#e4c27e" stroke="#111" strokeWidth="2"/><text x="575" y="30" fill="#fff" fontSize="13" fontWeight="800" stroke="#062315" strokeWidth="3" paintOrder="stroke">CORNER / CROSS</text>{t < goalAtT && <path d={`M655 38 Q680 120 ${bx} ${by}`} fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="6 5" opacity=".9"/>}</>}
      {!localMode && t >= contactAtT && <path d={`M${keys[2][7]} ${keys[2][8]} Q${(keys[2][7]+685)/2} ${Math.min(keys[2][8],by)-45} ${bx} ${by}`} fill="none" stroke="#fff" strokeWidth="3" opacity=".95"/>}
      {localMode ? (liveBoxes.length ? (() => { const placed=[]; return liveBoxes.map((b,i)=>{ const cx=30+b.cx*640, cy=30+b.cy*330; const label=`${b.class} #${b.track_id ?? "?"}`; const w=label.length*7+8; let lx=Math.min(700-w/2-4, Math.max(w/2+4, cx)), ly=Math.max(16, cy-18); for (let k=0;k<6 && placed.some(q=>Math.abs(q[0]-lx)<(q[2]+w)/2 && Math.abs(q[1]-ly)<16);k++) ly = ly-34>=16 ? ly-34 : Math.min(378, ly+52); placed.push([lx,ly,w]); return <g key={i}><circle cx={cx} cy={cy} r={b.class==="ball"?6:11} fill={b.class==="ball"?"#fff":"#e6c47e"} stroke="#111" strokeWidth="2"/><text x={lx} y={ly} textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700" stroke="#062315" strokeWidth="3" paintOrder="stroke">{label}</text></g>; }); })()
        : <text x="350" y="195" textAnchor="middle" fill="#fff" fontSize="16" fontWeight="800" stroke="#062315" strokeWidth="3" paintOrder="stroke">Waiting for live boxes — play the video</text>)
      : <>{showPressure && <circle cx={dx} cy={dy} r="55" fill="#e17b68" opacity=".16"/>}
      <circle cx={ax} cy={ay} r="12" fill="#e6c47e" stroke="#fff" strokeWidth="2.5"/>
      <circle cx={dx} cy={dy} r="10" fill="#e27c6b" stroke="#fff" strokeWidth="2"/>
      <circle cx={dx+65} cy={dy+45} r="10" fill="#e27c6b" stroke="#fff" strokeWidth="2"/>
      <circle cx={kx} cy={ky} r="11" fill="#f3eee2" stroke="#e6c47e" strokeWidth="3"/>
      <circle cx={bx} cy={by} r="6" fill="#fff" stroke="#111" strokeWidth="1.5"/>
      {t >= goalAtT && <text x="635" y="72" textAnchor="middle" fill="#e6c47e" fontSize="30" fontWeight="900" stroke="#062315" strokeWidth="3" paintOrder="stroke">GOAL!</text>}
      {(() => { const placed=[]; return [["ATTACKER",ax,ay],["DEFENDER",dx,dy],["KEEPER",kx,ky]].map(([label,x,y])=>{ const w=label.length*8+8; let lx=Math.min(700-w/2-4, Math.max(w/2+4, x)), ly=Math.max(16, y-20); for (let k=0;k<6 && placed.some(q=>Math.abs(q[0]-lx)<(q[2]+w)/2 && Math.abs(q[1]-ly)<16);k++) ly = ly-36>=16 ? ly-36 : Math.min(378, ly+56); placed.push([lx,ly,w]); return <text key={label} x={lx} y={ly} textAnchor="middle" fill="#fff" fontSize="13" fontWeight="700" stroke="#062315" strokeWidth="3" paintOrder="stroke">{label}</text>; }); })()}</>}
    </svg>
    <div className="pitch-legend"><span><i className="dot attacker"/> Attacker</span><span><i className="dot defender"/> Defender</span><span><i className="dot keeper"/> Goalkeeper</span><span className="legend-note">{localMode ? (liveBoxes.length ? `${liveBoxes.length} live box(es) on pitch` : "Waiting for live boxes") : "Moves with PLAY GUIDE"}</span></div>
  </div>;
}

function Metric({ icon: Icon, label, value, note }) {
  return <div className="metric-card">
    <div className="metric-icon"><Icon size={16}/></div>
    <span>{label}</span><strong>{value}</strong><small>{note}</small>
  </div>;
}

function DatasetQaPanel({ jobId }) {
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [training, setTraining] = useState(null);
  const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
  async function run(kind, file) {
    setBusy(kind); setError("");
    try {
      let res;
      if (kind === "synthetic") res = await fetch(`${apiBase}/api/v1/dataset-qa/synthetic`, { method: "POST" });
      else if (kind === "job") res = await fetch(`${apiBase}/api/v1/jobs/${jobId}/dataset-qa`, { method: "POST" });
      else { const form = new FormData(); form.append("file", file);
        res = await fetch(`${apiBase}/api/v1/dataset-qa/zip`, { method: "POST", body: form }); }
      if (!res.ok) throw new Error((await res.json()).detail || `API error ${res.status}`);
      setReport(await res.json());
    } catch (e) { setError(`QA failed: ${e.message}. Is the backend running on localhost:8000?`); }
    finally { setBusy(""); }
  }
  async function checkTraining() {
    setBusy("training"); setError("");
    try {
      const res = await fetch(`${apiBase}/api/v1/training/jobs`, { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ device: "cpu" }) });
      if (!res.ok) throw new Error(`API error ${res.status}`);
      setTraining(await res.json());
    } catch (e) { setError(`Training check failed: ${e.message}`); }
    finally { setBusy(""); }
  }
  function downloadReport() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "dataset-qa-report.json"; a.click();
    URL.revokeObjectURL(url);
  }
  return <div className="qa-panel">
    <div className="qa-toolbar"><div><b>DATA CHECK</b><small>Find missing or duplicate data.</small></div></div>
    <div className="qa-actions">
      <button onClick={() => run("synthetic")} disabled={!!busy}>{busy === "synthetic" ? "RUNNING…" : "RUN DEMO CHECK"}</button>
      <button onClick={() => run("job")} disabled={!!busy || !jobId}>{busy === "job" ? "RUNNING…" : "CHECK MY VIDEO DATA"}</button>
      <label className="qa-upload">QA ZIP FILE<input type="file" accept=".zip" hidden
        onChange={e => e.target.files?.[0] && run("zip", e.target.files[0])} /></label>
      <button onClick={checkTraining} disabled={!!busy}>{busy === "training" ? "CHECKING…" : "CHECK READY"}</button>
      {report && <button onClick={downloadReport}>DOWNLOAD REPORT</button>}
    </div>
    <small>Demo check with sample errors.</small>
    {error && <p className="qa-error">{error}</p>}
    {training && <div className="qa-result"><b>TRAINING: {training.status.toUpperCase()}</b>
      <span>{training.message}</span>
      {training.problems?.map((p, i) => <span key={i}>• {p}</span>)}</div>}
    {report && <div className="qa-report">
      <div className={`qa-readiness ${report.passed ? "ready" : "blocked"}`}><b>{report.passed ? "QA PASSED" : "QA ISSUES FOUND"}</b><span>{report.source?.kind}</span></div>
      <div className="qa-metrics">{[["IMAGES",report.summary.images],["LABEL FILES",report.summary.label_files],["VALID BOXES",report.summary.valid_boxes],["ISSUES",report.summary.issue_count],["EXACT DUPLICATES",report.exact_duplicate_groups.length],["NEAR DUPLICATES",report.near_duplicate_pairs.length]].map(([label,value])=><div key={label}><small>{label}</small><b>{value}</b></div>)}</div>
      <div className="qa-classes"><b>CLASS DISTRIBUTION</b>{Object.entries(report.class_distribution).length ? Object.entries(report.class_distribution).map(([label,count])=><span key={label}>{label}<strong>{count}</strong></span>) : <small>No classes yet.</small>}</div>
      {report.source?.warning && <span>{report.source.warning}</span>}
      {report.note && <span>{report.note}</span>}
      <span>{report.summary.images} images · {report.summary.label_files} label files · {report.summary.valid_boxes} valid boxes · {report.summary.issue_count} issues</span>
      <span>Classes: {Object.entries(report.class_distribution).map(([k, v]) => `${k}: ${v}`).join(" · ") || "none"}</span>
      <span>Split (by source, leakage-safe): train {report.split_counts.train} · val {report.split_counts.val} · test {report.split_counts.test}</span>
      {report.split_warning && <span>{report.split_warning}</span>}
      <span>Exact duplicates: {report.exact_duplicate_groups.length} group(s) · Near-duplicates: {report.near_duplicate_pairs.length} pair(s)</span>
      {report.reviewer_coverage && <span>Reviewer coverage: {report.reviewer_coverage.reviewed}/{report.reviewer_coverage.detections_total} ({report.reviewer_coverage.coverage_pct}%)</span>}
      <div className="qa-issues"><b>QA FINDINGS ({report.issues.length})</b>{report.issues.map((i, k) => <div key={k} className="qa-issue error"><span>{String(i.type).toUpperCase()}</span><p>{i.file}: {i.detail}</p></div>)}</div>
    </div>}
  </div>;
}

const JERSEY_HISTORY = [
  ["Sporting CP","2002/03","2002/03",28,"senior"],["Manchester United","2003/04","2008/09",7,"senior"],
  ["Real Madrid","2009/10","2009/10",9,"senior"],["Real Madrid","2010/11","2017/18",7,"senior"],
  ["Juventus","2018/19","2020/21",7,"senior"],["Manchester United","2021/22","2022/23",7,"senior"],
  ["Al Nassr","2022/23","present",7,"senior"],["Portugal","2003/04","2006/07",17,"senior"],
  ["Portugal","2007/08","present",7,"senior"],["Portugal U17","youth","",7,"youth"],
  ["Portugal U21","youth","",11,"youth"],["Portugal Olympic","youth","",7,"youth"],
];
function JerseyHistoryPanel() {
  const [level, setLevel] = useState("all");
  const rows = JERSEY_HISTORY.filter(r => level === "all" || r[4] === level);
  return <div className="qa-panel jersey-panel">
    <div className="qa-toolbar"><div><b>TEAM + JERSEY HISTORY</b><small>Every team, every number.</small></div></div>
    <div className="qa-actions">{["all","senior","youth"].map(l =>
      <button key={l} onClick={() => setLevel(l)} disabled={level === l}>{l.toUpperCase()}</button>)}</div>
    <div className="qa-classes">{rows.map(([team, from, to, num, lvl], i) =>
      <span key={i}>{team} · {from}{to && to !== from ? ` – ${to}` : ""} · {lvl}<strong>#{num}</strong></span>)}</div>
    <small>A jersey number is a hint, not identity proof.</small>
  </div>;
}


const EMBED_BLOCKED_IDS = new Set(["zxM3KzS1LOY", "EDmkXqJYzKk"]); // AFC Hub: embed blocked by rights holder
function youtubeId(url) { const m = String(url || "").match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/); return m ? m[1] : ""; }
function youtubeThumb(url) {
  const m = String(url || "").match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
  return m ? `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` : "https://commons.wikimedia.org/wiki/Special:FilePath/Cristiano_Ronaldo_with_Al_Nassr,_19_September_2023_-_26.jpg?width=900";
}

export default function App() {
  const [goals, setGoals] = useState(demoGoals);
  const trend = useMemo(() => {
    const counts = {};
    goals.forEach(g => { if (/^\d{4}-\d{4}$/.test(g.season || "")) counts[g.season] = (counts[g.season] || 0) + 1; });
    return Object.keys(counts).sort().map(season => ({
      season: `${season.slice(2, 4)}/${season.slice(7, 9)}`,
      fullSeason: season,
      goals: counts[season]
    }));
  }, [goals]);
  const [selectedId, setSelectedId] = useState(1);
  const [query, setQuery] = useState("");
  const [clubFilter, setClubFilter] = useState("All teams");
  const [iconicOnly, setIconicOnly] = useState(false);
  const [labIconicOnly, setLabIconicOnly] = useState(false);
  const [seedStatus, setSeedStatus] = useState("");
  async function seedArchive() {
    try {
      const base = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const res = await fetch(`${base}/api/v1/archive/seed`, { method: "POST" });
      const data = await res.json();
      setSeedStatus(`SEEDED ${data.seeded} AGGREGATE/MILESTONE RECORDS — NOT 991 VERIFIED GOALS`);
    } catch { setSeedStatus("SEED FAILED — IS THE BACKEND RUNNING ON LOCALHOST:8000?"); }
  }
  const [activeTab, setActiveTab] = useState("observed");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [page, setPage] = useState(() => window.location.pathname.startsWith("/developer") ? "qa" : (new URLSearchParams(window.location.search).get("page") || "home"));
  const [showCount, setShowCount] = useState(100);
  const [siuuu, setSiuuu] = useState(false);
  const [scan, setScan] = useState({ status: "idle", t: 0 });
  const [embedOn, setEmbedOn] = useState(false);
  const [embedBlocked, setEmbedBlocked] = useState(false);
  const [embedNonce, setEmbedNonce] = useState(0);
  const [seekGate, setSeekGate] = useState(false);
  const scanRef = useRef({ timer: 0, celebrated: false });
  function goPage(next) { if (next !== "livebox") stopBrowserAi(); setPage(next); setMobileMenu(false); setShowCount(100); window.scrollTo({ top: 0, behavior: "smooth" }); if (next === "livebox" && !videoUrl) loadStockDemo(); if (next === "lab") { setEmbedOn(false); stopScanTimer(); setScan({ status: "idle", t: 0 }); } }
  function changeClubFilter(team) {
    // Browsing a team stays in Archive — never jump to Goal Lab.
    setClubFilter(team); setIconicOnly(false); setQuery(""); setShowCount(100);
  }
  function selectGoal(id, fromIconic = false) { setLabIconicOnly(!!fromIconic);
    stopBrowserAi();
    setVideoUrl(""); setVideoName(""); setVideoFile(null); setStockDetections([]);
    setSelectedId(id); setPage("lab"); setMobileMenu(false);
    setEmbedOn(false); setEmbedBlocked(false); stopScanTimer(); setScan({ status: "idle", t: 0 });
    setNotice(`Goal #${id} loaded — tap PLAY VIDEO, scan guide starts with the video.`);
    setTimeout(() => document.getElementById("goal-player")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
  }
  const SCAN_PHASE_TEXT = [
    ["APPROACH / RUN-UP", g => `Seen: ${g.club} vs ${g.opponent}, minute ${g.minute}', ${g.competition}. Approach and body shape set up the ${String(g.type).toLowerCase()} finish.`],
    ["CONTACT / SHOT", g => `Seen: ${g.type} contact (${g.goalType || g.situation})${g.assist ? `, assist by ${g.assist}` : ""}. Guess: early contact can beat the keeper before he sets.`],
    ["BALL PATH", g => `Ball path guess from shot type and score state ${g.scoreAtGoal || g.result || "the match"} — simple guide, not tracking.`],
    ["GOAL", g => `Goal #${g.id} confirmed in archive. Result ${g.result || "confirmed"}. ${g.whyIconic || ""}`],
    ["CELEBRATION / VERDICT", g => g.whyHeIsBest || "Facts above, guesses labelled."],
  ];
  function stopScanTimer() { if (scanRef.current.timer) clearInterval(scanRef.current.timer); scanRef.current.timer = 0; }
  const ytPlayerRef = useRef(null);
  function playScan(from = null) {
    stopScanTimer();
    const start = from !== null ? from : (scan.status === "paused" ? scan.t : 0);
    if (start === 0) scanRef.current.celebrated = false;
    let t = start;
    const seg0 = goalSegment(selected?.videoUrl, selected?.clipSeconds, selected?.id);
    const dur = scanDuration(seg0), gAt = siuuAt(seg0);
    setScan({ status: "running", t });
    scanRef.current.timer = setInterval(() => {
      t = Math.min(dur, +(t + 0.1).toFixed(2));
      if (t >= gAt && !scanRef.current.celebrated) { scanRef.current.celebrated = true; setSiuuu(true); setTimeout(() => setSiuuu(false), 2600); }
      if (t >= dur) { stopScanTimer(); setScan({ status: "done", t: dur }); ytCommand("pauseVideo"); setNotice("Goal clip finished — tap REPLAY GOAL to watch again."); }
      else setScan({ status: "running", t });
    }, 100);
  }
  function ytCommand(func) { const pl = ytPlayerRef.current; try { pl?.[func]?.(); } catch {} try { const f = document.getElementById("goal-youtube-player"); f?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*"); } catch {} }
  // Auto-stop enforcer (boss/browser QA 18 Dec: guide hit 10s done but the
  // underlying YouTube kept playing). One pauseVideo call is not reliable
  // (buffering/iOS), so while scan is done, re-pause every 200ms for 5s.
  useEffect(() => {
    if (scan.status !== "done" || !embedOn) return;
    ytCommand("pauseVideo");
    let n = 0;
    const iv = setInterval(() => { ytCommand("pauseVideo"); if (++n >= 25) clearInterval(iv); }, 200);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scan.status, embedOn, embedNonce, selectedId]);
  function pauseScan() { stopScanTimer(); setScan(v => ({ status: "paused", t: v.t })); ytCommand("pauseVideo"); }
  function resumeScan() { if (!embedOn) setEmbedOn(true); else ytCommand("playVideo"); }
  function replayGoal() {
    // Fresh player remount + seek gate: reusing loadVideoById on an ended
    // player restarted at 0:00/replay footage on boss phone. Gate covers
    // the iframe until sync confirms currentTime inside exact segment.
    stopScanTimer(); scanRef.current.celebrated = false; scanRef.current.entered = false; scanRef.current.lastSeek = 0; setSiuuu(false);
    setScan({ status: "idle", t: 0 }); setEmbedBlocked(false); setSeekGate(true);
    setEmbedOn(false);
    setTimeout(() => { setEmbedNonce(n => n + 1); setEmbedOn(true); }, 150);
    setNotice("Replaying exact goal portion — scan guide restarting with the video.");
  }
  function seekScan(t) { stopScanTimer(); const segS = goalSegment(selected?.videoUrl, selected?.clipSeconds, selected?.id); if (t < siuuAt(segS)) scanRef.current.celebrated = false; setScan({ status: "paused", t }); const seg = goalSegment(selected?.videoUrl, selected?.clipSeconds, selected?.id); try { ytPlayerRef.current?.seekTo(scanPlayerTime(t, seg), true); ytPlayerRef.current?.pauseVideo(); } catch {} }
  const [videoUrl, setVideoUrl] = useState("");
  const [videoName, setVideoName] = useState("");
  const [videoFile, setVideoFile] = useState(null);
  const [analysisState, setAnalysisState] = useState("idle");
  const [analysisResult, setAnalysisResult] = useState(null);
  const [calibrationPoints, setCalibrationPoints] = useState([]);
  const [calibrationBusy, setCalibrationBusy] = useState(false);
  const [annotations, setAnnotations] = useState([]);
  const [eventType, setEventType] = useState("Build-up");
  const [eventNote, setEventNote] = useState("");
  const [annotationBusy, setAnnotationBusy] = useState(false);
  const [detectionReviews, setDetectionReviews] = useState([]);
  const [selectedDetectionIndex, setSelectedDetectionIndex] = useState(0);
  const [reviewDecision, setReviewDecision] = useState("correct");
  const [correctedClass, setCorrectedClass] = useState("");
  const [correctedBox, setCorrectedBox] = useState("");
  const [reviewerNote, setReviewerNote] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [editorSize, setEditorSize] = useState({ width: 1280, height: 720 });
  const [drawStart, setDrawStart] = useState(null);
  const [draftBox, setDraftBox] = useState(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [notice, setNotice] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [stockDetections, setStockDetections] = useState([]);
  const canvasRef = useRef(null);
  const [browserAi, setBrowserAi] = useState({ status: "idle", count: 0, fps: 0 });
  const [liveBoxes, setLiveBoxes] = useState([]);
  const [liveAnalysis, setLiveAnalysis] = useState(null);
  const [moment, setMoment] = useState({ phase: "BUILD-UP", events: [] });
  const momentRef = useRef({ detector: new MomentDetector(), metrics: new ShotMetrics(), team: new TeamAnalysis(), prevBall: null, prevBallAt: 0, prevAt: 0, prevPlayers: {}, lastPhase: "BUILD-UP", colorCanvas: null, jerseyAt: 0, jerseyBusy: false });
  const [exportingClip, setExportingClip] = useState(null);
  const prevBoxesRef = useRef({ at: 0, map: {} });
  const browserAiRef = useRef({ running: false, starting: false, suppressed: false, model: null, tracker: new SimpleTracker(), raf: 0, lastUi: 0, frames: 0, fpsAt: 0 });
  // Load the real per-goal 991 archive (public/cr7_goals_991.json)
  useEffect(() => {
    fetch("/cr7_goals_991.json").then(r => r.ok ? r.json() : []).then(rows => {
      if (!rows.length) return;
      const startsByVideo = {};
      for (const r of rows) { const vid = (r.video_url.match(/[?&]v=([\w-]+)/) || [])[1]; const ts = Number((r.video_url.match(/[?&]t=(\d+)/) || [])[1] || 0); (startsByVideo[vid] ||= []).push(ts); }
      Object.values(startsByVideo).forEach(a => a.sort((x, y) => x - y));
      const clipSecondsFor = r => { const vid = (r.video_url.match(/[?&]v=([\w-]+)/) || [])[1]; const ts = Number((r.video_url.match(/[?&]t=(\d+)/) || [])[1] || 0); const next = (startsByVideo[vid] || []).find(x => x > ts); return next ? Math.max(4, Math.min(16, next - ts - 1)) : 16; };
      const mapped = rows.map(r => ({
        id: r.goal_number, label: `Goal #${r.goal_number} vs ${r.opponent}`,
        date: r.date, season: r.season, club: r.team, opponent: r.opponent,
        competition: r.competition, minute: r.minute, type: r.body_part,
        goalType: r.goal_type, assist: r.assist, shirt: r.shirt_number,
        scoreAtGoal: r.score_at_goal, result: r.result, videoUrl: calibratedVideoUrl(r.goal_number, r.video_url), clipSeconds: clipSecondsFor(r),
        iconic: !!r.iconic, iconicRank: r.iconic_rank, whyIconic: r.iconic_reason || "",
        intelligence: r.intelligence || null, whyHeIsBest: r.why_he_is_best || r.intelligence?.why_he_is_best || "",
        situation: r.goal_type,
        summary: `${r.team} vs ${r.opponent} · ${r.competition} · ${r.date} · minute ${r.minute}' · ${r.body_part} (${r.goal_type}). `,
        observed: r.intelligence?.observed || [`${r.body_part} finish, ${r.goal_type}, minute ${r.minute}'.`, `Score at goal ${r.score_at_goal || r.result}, final result ${r.result}.`, r.assist ? `Assist: ${r.assist}` : "No assist recorded.", r.shirt_number ? `CR7 Shirt: #${r.shirt_number}` : "CR7 Shirt: not recorded"],
        inferred: r.intelligence?.inferred || ["Best guess from the shot type — nobody knows his thoughts."],
        science: [["Shot type", `${r.body_part} · ${r.goal_type}`], ["Honest note", "Seen = in the video. Guess = labelled."]],
        
        isDemo: false
      }));
      setGoals(mapped); setSelectedId(991);
    }).catch(() => {});
  }, []);
  async function loadStockDemo() {
    browserAiRef.current.suppressed = false;
    stopBrowserAi(); stopScanTimer(); setScan({ status: "idle", t: 0 }); setSiuuu(false);
    let d = { detections: [], clip: "Demo video" };
    try { d = await (await fetch("/demo-stock-detections.json")).json(); } catch {}
    setStockDetections(d.detections);
    setVideoUrl("/demo-video.mp4"); setVideoName(d.clip); setVideoFile(null);
    setNotice("Demo video playing — Live AI Box turning on.");
  }
  function playHighlight(clip) {
    const v = videoRef.current; if (!v) return;
    v.currentTime = clip.start; v.play?.();
    const stopAt = () => { if (v.currentTime >= clip.end) { v.pause?.(); v.removeEventListener("timeupdate", stopAt); } };
    v.addEventListener("timeupdate", stopAt);
    setTimeout(() => v.removeEventListener("timeupdate", stopAt), (clip.end - clip.start + 3) * 1000);
  }
  async function exportHighlight(clip, index) {
    const v = videoRef.current;
    const streamFn = v?.captureStream || v?.mozCaptureStream;
    if (!v || !streamFn || typeof MediaRecorder === "undefined") {
      setNotice("Clip export is not supported on this browser — play the highlight and screen-record instead.");
      return;
    }
    try {
      setExportingClip(index);
      setNotice(`Recording highlight ${clip.start.toFixed(1)}s–${clip.end.toFixed(1)}s in real time…`);
      const mime = ["video/webm;codecs=vp9", "video/webm", "video/mp4"].find(t => MediaRecorder.isTypeSupported?.(t));
      const rec = new MediaRecorder(streamFn.call(v), mime ? { mimeType: mime } : undefined);
      const chunks = [];
      rec.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); };
      const done = new Promise(res => { rec.onstop = res; });
      v.currentTime = clip.start;
      await v.play();
      rec.start(250);
      await new Promise(res => {
        const check = () => { if (v.currentTime >= clip.end || v.ended) { v.removeEventListener("timeupdate", check); res(); } };
        v.addEventListener("timeupdate", check);
        setTimeout(() => { v.removeEventListener("timeupdate", check); res(); }, (clip.end - clip.start + 4) * 1000);
      });
      v.pause?.(); rec.stop(); await done;
      const ext = (mime || "").includes("mp4") ? "mp4" : "webm";
      const url = URL.createObjectURL(new Blob(chunks, { type: mime || "video/webm" }));
      const a = document.createElement("a");
      a.href = url; a.download = `cr7-highlight-${clip.label.toLowerCase().replace(/[^a-z]+/g, "-")}-${clip.at.toFixed(0)}s.${ext}`;
      a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      setNotice("Highlight clip downloaded.");
    } catch {
      setNotice("Clip export failed on this browser — play the highlight and screen-record instead.");
    } finally { setExportingClip(null); }
  }
  function downloadReport() {
    const m = momentRef.current;
    const lines = reportLines({
      videoName: videoName || "video",
      generatedAt: new Date().toLocaleString(),
      moment: { events: m.detector?.events || [] },
      shot: m.metrics ? m.metrics.snapshot() : null,
      team: m.team ? m.team.snapshot() : null,
    });
    const url = URL.createObjectURL(new Blob([pdfFromLines(lines)], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url; a.download = "cr7-live-ai-box-report.pdf"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setNotice("Your report is downloaded. It explains what we saw, in simple words.");
  }
  function stopBrowserAi(clear = true) {
    const s = browserAiRef.current;
    s.running = false; s.starting = false;
    if (s.raf) cancelAnimationFrame(s.raf);
    s.tracker.reset();
    if (clear && canvasRef.current) {
      const c = canvasRef.current;
      c.getContext("2d").clearRect(0, 0, c.width, c.height);
    }
    setBrowserAi({ status: "idle", count: 0, fps: 0 }); setLiveBoxes([]); setLiveAnalysis(null); prevBoxesRef.current = { at: 0, map: {} };
    momentRef.current = { detector: new MomentDetector(), metrics: new ShotMetrics(), team: new TeamAnalysis(), prevBall: null, prevBallAt: 0, prevAt: 0, prevPlayers: {}, lastPhase: "BUILD-UP", colorCanvas: momentRef.current.colorCanvas || null, jerseyAt: 0, jerseyBusy: false };
    setMoment({ phase: "BUILD-UP", events: [] });
  }
  async function toggleBrowserAi() {
    const s = browserAiRef.current;
    if (s.running || s.starting) { s.suppressed = true; stopBrowserAi(); return; }
    s.suppressed = false;
    startBrowserAi();
  }
  async function startBrowserAi() {
    const s = browserAiRef.current;
    if (s.running || s.starting) return;
    if (!videoRef.current) { setNotice("Load a video or the stock demo first, then start LIVE BOX AI."); return; }
    s.starting = true;
    setBrowserAi({ status: "loading", count: 0, fps: 0 });
    try {
      if (!s.model) s.model = await loadBrowserDetector();
    } catch (e) {
      s.starting = false;
      setBrowserAi({ status: "error", count: 0, fps: 0 });
      setNotice("Live AI Box could not load (slow network or phone GPU). Tap Live AI Box again to retry — demo video keeps playing.");
      return;
    }
    s.starting = false;
    s.running = true; s.tracker.reset(); s.frames = 0; s.fpsAt = performance.now();
    setBrowserAi({ status: "running", count: 0, fps: 0 });
    setNotice(`Live AI box on (${s.model.kind || "AI"}) — boxes will appear on the player and ball.`);
    const step = async () => {
      if (!s.running) return;
      const stepAt = performance.now();
      const v = videoRef.current, cv = canvasRef.current;
      if (v && cv && v.readyState >= 2 && !v.ended) {
        try {
          const raw = await s.model.detect(v, 20, 0.35);
          if (!s.running) return;
          const dets = s.tracker.update(filterDetections(raw));
          { // Moment + team/match estimates (AI guess, own video only)
            const m = momentRef.current, vw = v.videoWidth || 1280, vh = v.videoHeight || 720;
            if (!m.team) m.team = new TeamAnalysis();
            // Jersey colour: sample each player's torso from a tiny
            // 160x90 copy of the frame (cheap, phone-safe).
            let colorOf = () => null;
            try {
              if (!m.colorCanvas) { m.colorCanvas = document.createElement("canvas"); m.colorCanvas.width = 160; m.colorCanvas.height = 90; }
              const cctx = m.colorCanvas.getContext("2d", { willReadFrequently: true });
              cctx.drawImage(v, 0, 0, 160, 90);
              const frame = cctx.getImageData(0, 0, 160, 90).data;
              colorOf = d => {
                const x0 = Math.max(0, Math.floor((d.bbox[0] + d.bbox[2] * 0.3) / vw * 160));
                const x1 = Math.min(159, Math.ceil((d.bbox[0] + d.bbox[2] * 0.7) / vw * 160));
                const y0 = Math.max(0, Math.floor((d.bbox[1] + d.bbox[3] * 0.25) / vh * 90));
                const y1 = Math.min(89, Math.ceil((d.bbox[1] + d.bbox[3] * 0.55) / vh * 90));
                const px = [];
                for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) {
                  const i = (y * 160 + x) * 4; px.push(frame[i], frame[i + 1], frame[i + 2], 255);
                }
                return averageJerseyColor(px);
              };
            } catch { /* colour sampling is best-effort */ }
            const norm = dets.map(d => ({ class: d.class, track_id: d.track_id, cx: (d.bbox[0] + d.bbox[2] / 2) / vw, cy: (d.bbox[1] + d.bbox[3] / 2) / vh, color: d.class === "person" ? colorOf(d) : null }));
            const ball = norm.find(b => b.class === "ball");
            const rawDt = v.currentTime - m.prevAt;
            const seeked = rawDt < 0 || rawDt > 3; // loop restart / scrub: not movement
            const dt = Math.max(0.1, rawDt);
            const vel = ballVelocity(m.prevBall, m.prevBallAt ?? 0, ball, v.currentTime);
            const ballSpeed = vel.speed;
            let playerSpeed = 0;
            if (!seeked) for (const b of norm) { if (b.class !== "person") continue; const q = (m.prevPlayers || {})[b.track_id]; if (q) playerSpeed = Math.max(playerSpeed, Math.hypot(b.cx - q.cx, b.cy - q.cy) / dt); }
            const ev = m.detector.update({ t: v.currentTime, ballSeen: !!ball, ballSpeed, playerSpeed, players: norm.filter(b => b.class === "person").length });
            if (!m.metrics) m.metrics = new ShotMetrics();
            m.metrics.update({ ballSpeed, ball, vel: { dx: vel.dx, dy: vel.dy }, players: norm.filter(b => b.class === "person") });
            m.team.update({ t: v.currentTime, ball, ballSpeed, ballDx: vel.dx, players: norm.filter(b => b.class === "person"), seeked });
            drawDetections(cv, v, dets, m.team.teamByTrack);
            // Jersey number: only if this device can read text in frame.
            // No heavy OCR download, no guessed number.
            if (!m.jerseyBusy && performance.now() - (m.jerseyAt || 0) > 5000 && typeof window !== "undefined" && "TextDetector" in window) {
              const biggest = dets.filter(d => d.class === "person").sort((a, b) => b.bbox[2] * b.bbox[3] - a.bbox[2] * a.bbox[3])[0];
              if (biggest && biggest.bbox[3] > vh * 0.25) {
                m.jerseyBusy = true; m.jerseyAt = performance.now();
                (async () => {
                  try {
                    const crop = document.createElement("canvas");
                    crop.width = Math.max(2, Math.round(biggest.bbox[2])); crop.height = Math.max(2, Math.round(biggest.bbox[3] * 0.6));
                    crop.getContext("2d").drawImage(v, biggest.bbox[0], biggest.bbox[1], biggest.bbox[2], biggest.bbox[3] * 0.6, 0, 0, crop.width, crop.height);
                    const bmp = await createImageBitmap(crop);
                    const found = await new window.TextDetector().detect(bmp);
                    const num = parseJerseyNumber((found || []).map(f => f.rawValue));
                    if (num != null && momentRef.current.team) momentRef.current.team.jerseyNumber = num;
                  } catch { /* not readable on this device */ }
                  momentRef.current.jerseyBusy = false;
                })();
              }
            }
            if (ball) { m.prevBall = ball; m.prevBallAt = v.currentTime; }
            m.prevPlayers = Object.fromEntries(norm.map(b => [b.track_id, b]));
            m.prevAt = v.currentTime;
            if (ev || m.lastPhase !== m.detector.phase) { m.lastPhase = m.detector.phase; setMoment({ phase: m.detector.phase, events: [...m.detector.events] }); }
          }
          s.frames++;
          const now = performance.now();
          if (now - s.lastUi > 500) {
            const fps = Math.round(s.frames * 1000 / Math.max(1, now - s.fpsAt));
            s.frames = 0; s.fpsAt = now; s.lastUi = now;
            setBrowserAi({ status: "running", count: dets.length, fps });
            const boxes = dets.map(d=>({class:d.class,track_id:d.track_id,confidence:d.confidence,cx:(d.bbox[0]+d.bbox[2]/2)/(v.videoWidth||1280),cy:(d.bbox[1]+d.bbox[3]/2)/(v.videoHeight||720)}));
            setLiveBoxes(boxes);
            const prev = prevBoxesRef.current, dt = Math.max(0.1,(now-prev.at)/1000);
            let fastest = 0, dirX = 0, moved = 0;
            for (const b of boxes) { const q = prev.map[b.track_id]; if (q) { const dx=b.cx-q.cx, dy=b.cy-q.cy, sp=Math.hypot(dx,dy)/dt; if (sp>fastest) fastest=sp; dirX+=dx; if (sp>0.02) moved++; } }
            prevBoxesRef.current = { at: now, map: Object.fromEntries(boxes.map(b=>[b.track_id,b])) };
            const players = boxes.filter(b=>b.class==="person").length, balls = boxes.filter(b=>b.class==="ball").length;
            const speedLabel = !boxes.length ? "—" : fastest < 0.03 ? "Still" : fastest < 0.12 ? "Slow" : fastest < 0.3 ? "Medium" : "Fast";
            const direction = Math.abs(dirX) < 0.01 ? "Holding position" : dirX > 0 ? "Moving right →" : "← Moving left";
            setLiveAnalysis({ players, balls, speedLabel, direction, moved, shot: momentRef.current.metrics ? momentRef.current.metrics.snapshot() : null, team: momentRef.current.team ? momentRef.current.team.snapshot() : null,
              summary: !boxes.length ? "Looking for the player and ball…" : `${players} player${players===1?"":"s"}${balls?` and the ball`:""} in view. ${direction}. Movement looks ${speedLabel.toLowerCase()}.` });
          }
        } catch { /* transient frame error: keep looping */ }
      }
      if (!s.running) return;
      // Throttle: full-rate inference overheats/oom-crashes phone tabs.
      const wait = Math.max(0, DETECT_INTERVAL_MS - (performance.now() - stepAt));
      const again = () => { if (s.running) s.raf = requestAnimationFrame(step); };
      if (document.hidden) { s.raf = requestAnimationFrame(again); return; }
      if (wait > 0) { setTimeout(again, wait); return; }
      again();
    };
    step();
  }
  const liveDetections = analysisResult?.result?.detections?.length ? analysisResult.result.detections : stockDetections;
  useEffect(() => {
    if (browserAiRef.current.running) return; // browser AI owns the canvas
    const cv = canvasRef.current, v = videoRef.current;
    if (!cv || !v) return;
    const ctx = cv.getContext("2d");
    const W = v.videoWidth || 1280, H = v.videoHeight || 720;
    if (cv.width !== W) { cv.width = W; cv.height = H; }
    ctx.clearRect(0, 0, W, H);
    for (const d of activeDetections(liveDetections, currentTime)) {
      const [x1, y1, x2, y2] = d.bbox_xyxy;
      ctx.strokeStyle = /ball/i.test(d.class) ? "#e6c47e" : "#7ee2a8";
      ctx.lineWidth = 3; ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      ctx.fillStyle = ctx.strokeStyle; ctx.font = "bold 22px DM Sans";
      ctx.fillText(`${d.class} #${d.track_id ?? "?"} ${Math.round((d.confidence||0)*100)}%`, x1, Math.max(24, y1 - 8));
    }
  }, [currentTime, liveDetections, videoUrl]);
  const videoRef = useRef(null);
  const fileRef = useRef(null);

  const selected = goals.find(g => String(g.id) === String(selectedId)) || goals[0];
  const selectedSeg = goalSegment(selected?.videoUrl, selected?.clipSeconds, selected?.id);
  const scanDur = scanDuration(selectedSeg), goalOff = goalOffset(selectedSeg);
  const SCAN_PHASES = scanPhaseTimes(selectedSeg).map(([label, at], i) => [label, at, SCAN_PHASE_TEXT[i][1]]);
  const scanPhase = [...SCAN_PHASES].reverse().find(([, at]) => scan.t >= at) || SCAN_PHASES[0];
  useEffect(() => {
    if (!embedOn || embedBlocked) return;
    let player;
    const seg = goalSegment(selected?.videoUrl, selected?.clipSeconds, selected?.id);
    let lastCur = null;
    const syncFromPlayer = () => { try { const cur = player?.getCurrentTime?.(); if (cur == null) return; const state = player?.getPlayerState?.(); const advancing = lastCur !== null && cur > lastCur + 0.05; lastCur = cur;
      if (cur >= seg.start - 0.5 && cur <= seg.start + 3) { scanRef.current.entered = true; setSeekGate(false); }
      // Segment finished: pause + done. NEVER seek back to start here —
      // that made the clip auto-replay (boss: video on korle replay theke shuru).
      if (scanRef.current.entered && cur >= seg.end - 0.15 && (state === 1 || advancing)) { try { if (cur > seg.end + 1) player.seekTo(seg.end - 0.1, true); player.pauseVideo(); } catch {} ytCommand("pauseVideo"); stopScanTimer(); setScan({ status: "done", t: scanDuration(seg) }); setNotice("Goal clip finished — tap REPLAY GOAL to watch again."); return; }
      if (!scanRef.current.entered && (state === 1 || state === 3 || state === 5 || state === -1 || advancing) && (cur < seg.start - 0.5 || cur > seg.start + 3)) { const now = Date.now(); if (now - (scanRef.current.lastSeek || 0) > 1200) { scanRef.current.lastSeek = now; try { player.seekTo(seg.start, true); } catch {} } return; }
      if (state !== 1 && !advancing) return; const t = scanTAt(cur, seg);
      if (t >= siuuAt(seg) && !scanRef.current.celebrated) { scanRef.current.celebrated = true; setSiuuu(true); setTimeout(() => setSiuuu(false), 2600); }
      setScan({ status: "running", t }); } catch {} };
    scanRef.current.sync = syncFromPlayer;
    const init = () => { if (window.YT?.Player && document.getElementById("goal-youtube-player")) player = ytPlayerRef.current = new window.YT.Player("goal-youtube-player", { videoId: youtubeId(selected?.videoUrl), playerVars: { playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, autoplay: 1, start: seg.start, end: seg.end, origin: window.location.origin }, events: { onReady: e => { try { setSeekGate(true); scanRef.current.entered = false; scanRef.current.lastSeek = 0; e.target.loadVideoById({ videoId: youtubeId(selected?.videoUrl), startSeconds: seg.start, endSeconds: seg.end }); e.target.playVideo(); [700, 1800].forEach(ms => setTimeout(() => { try { if (scanRef.current.entered) return; const cur = e.target.getCurrentTime?.(); if (cur != null && (cur < seg.start - 0.5 || cur > seg.start + 3)) { e.target.seekTo(seg.start, true); e.target.playVideo(); } } catch {} }, ms)); } catch {} stopScanTimer(); scanRef.current.timer = setInterval(syncFromPlayer, 100); }, onStateChange: e => {
      if (e.data === 1) { syncFromPlayer(); if (!scanRef.current.timer) scanRef.current.timer = setInterval(syncFromPlayer, 100); }
      if (e.data === 2) { try { const cur = player?.getCurrentTime?.(); if (cur != null) setScan(v => v.status === "done" ? v : { status: "paused", t: scanTAt(cur, seg) }); } catch {} }
      if (e.data === 0) { stopScanTimer(); setScan({ status: "done", t: scanDuration(seg) }); setNotice("Goal clip finished — tap REPLAY GOAL to watch again."); } }, onError: () => { stopScanTimer(); setEmbedBlocked(true); setEmbedOn(false); } } }); };
    if (window.YT?.Player) init();
    else { const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { prev?.(); init(); };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) { const sc = document.createElement("script"); sc.src = "https://www.youtube.com/iframe_api"; document.body.appendChild(sc); } }
    return () => { stopScanTimer(); try { player?.destroy?.(); } catch {} };
  }, [embedOn, embedBlocked, selectedId, embedNonce]);
  const loadedCount = goals.filter(g => !g.isDemo).length;
  // Auto-start the AI scan for EVERY goal (not just #991) whenever a goal is
  // selected in Goal Lab. Previously this effect reset scan to idle after
  // selectGoal() called playScan(), so only the already-selected #991 worked.
  useEffect(() => {
    // Scan must NOT start before the video plays: reset on goal/page change,
    // start only from the PLAY tap / YouTube PLAYING event below.
    stopScanTimer(); scanRef.current.celebrated = false; scanRef.current.clipSeconds = selected?.clipSeconds || 15; setScan({ status: "idle", t: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, page]);
  const filteredGoals = useMemo(() => goals.filter(g => {
    const text = `${g.id} ${g.label} ${g.club} ${g.opponent} ${g.competition} ${g.date} ${g.season}`.toLowerCase();
    return text.includes(query.toLowerCase()) &&
      (clubFilter === "All teams" || g.club === clubFilter) &&
      (!(iconicOnly || page === "iconic") || g.iconic);
  }).sort((a, b) => (iconicOnly || page === "iconic") ? (a.iconicRank || 999) - (b.iconicRank || 999) : 0), [goals, query, clubFilter, iconicOnly, page]);

  useEffect(() => () => { if (videoUrl && videoUrl.startsWith("blob:")) URL.revokeObjectURL(videoUrl); }, [videoUrl]);

  function importCsv(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result).split(/\r?\n/).filter(Boolean);
      const headers = lines.shift().split(",").map(x => x.trim());
      const rows = lines.map((line, index) => {
        const values = line.split(",");
        const row = Object.fromEntries(headers.map((h, i) => [h, (values[i] || "").trim()]));
        return {
          id: row.goal_id || row.id || `import-${index + 1}`,
          label: `Goal ${row.goal_id || index + 1}`,
          date: row.date || "Date not supplied",
          season: row.season || "Unknown",
          club: row.club || "Unknown",
          opponent: row.opponent || "Unknown",
          competition: row.competition || "Unknown",
          minute: row.minute || 0,
          type: row.type || "Unknown",
          situation: "Imported record",
          summary: "Goal record added.",
          observed: ["Goal record added."],
          inferred: ["Watch the video to see the story."],
          science: [["Analysis pending", "Scientific analysis will appear when validated video measurements are available."]],
          
          isDemo: false
        };
      });
      if (rows.length) {
        setGoals(rows);
        setSelectedId(rows[0].id);
        setNotice(`${rows.length} goals added.`);
      }
    };
    reader.readAsText(file);
  }

  function loadVideo(file) {
    if (!file) return;
    browserAiRef.current.suppressed = false;
    stopBrowserAi(); stopScanTimer(); setScan({ status: "idle", t: 0 }); setSiuuu(false);
    if (videoUrl && videoUrl.startsWith("blob:")) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setVideoName(file.name);
    setVideoFile(file);
    setAnalysisState("idle");
    setAnalysisResult(null);
    setCalibrationPoints([]);
    setAnnotations([]);
    setIsPlaying(false);
    setNotice("Video playing — Live AI Box turning on.");
  }

  async function runBackendAnalysis() {
    let fileToAnalyse = videoFile;
    if (!fileToAnalyse && videoUrl) {
      try {
        setAnalysisState("uploading"); setNotice("Preparing the demo video for analysis…");
        const blob = await (await fetch(videoUrl)).blob();
        fileToAnalyse = new File([blob], "demo-video.mp4", { type: blob.type || "video/mp4" });
      } catch { setAnalysisState("error"); setNotice("Could not prepare the demo video. Load your own video and try again."); return; }
    }
    if (!fileToAnalyse) { setNotice("Load a video or the demo first."); return; }
    setAnalysisState("uploading");
    setAnalysisResult(null);
    setCalibrationPoints([]);
    setAnnotations([]);
    setNotice("Analysing your video…");
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const form = new FormData();
      form.append("file", fileToAnalyse);
      const response = await fetch(`${apiBase}/api/v1/analyze`, { method: "POST", body: form });
      if (!response.ok) throw new Error((await response.json()).detail || `API error ${response.status}`);
      const { job_id } = await response.json();
      setAnalysisState("processing");
      setNotice(`Analysis job created: ${job_id.slice(0, 8)}. Looking at the video…`);
      for (let attempt = 0; attempt < 150; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        const statusResponse = await fetch(`${apiBase}/api/v1/jobs/${job_id}`);
        if (!statusResponse.ok) throw new Error("Could not retrieve analysis status.");
        const job = await statusResponse.json();
        if (["frames_ready", "detection_complete", "calibrated", "needs_ffmpeg", "failed"].includes(job.status)) {
          setAnalysisState(job.status);
          setAnalysisResult(job);
          if (job.result) {
            await loadAnnotations(job_id);
            await loadDetectionReviews(job_id);
          }
          setNotice(job.error || job.result?.message || job.result?.detection_note || `Analysis finished: ${job.status}.`);
          return;
        }
      }
      setAnalysisState("processing");
      setNotice("Still working — keep this page open.");
    } catch (error) {
      setAnalysisState("error");
      setNotice(`Analysis could not finish: ${error.message}. The server may be waking up — try again in a minute.`);
    }
  }

  async function loadAnnotations(jobId) {
    if (!jobId) return;
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const response = await fetch(`${apiBase}/api/v1/jobs/${jobId}/annotations`);
      if (!response.ok) throw new Error("Could not load event annotations.");
      const payload = await response.json();
      setAnnotations(payload.items || []);
    } catch (error) {
      setNotice(`Timeline could not load: ${error.message}`);
    }
  }

  async function loadDetectionReviews(jobId) {
    if (!jobId) return;
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const response = await fetch(`${apiBase}/api/v1/jobs/${jobId}/detection-reviews`);
      if (!response.ok) throw new Error("Could not load detection reviews.");
      const payload = await response.json();
      setDetectionReviews(payload.items || []);
    } catch (error) { setNotice(`Detection reviews could not load: ${error.message}`); }
  }

  async function saveDetectionReview() {
    if (!analysisResult?.job_id) return;
    const detection = analysisResult.result?.detections?.[selectedDetectionIndex];
    if (!detection) return;
    let bbox = null;
    if (correctedBox.trim()) {
      bbox = correctedBox.split(",").map(value => Number(value.trim()));
      if (bbox.length !== 4 || bbox.some(value => !Number.isFinite(value))) {
        setNotice("Bounding box must be four comma-separated numbers: x1, y1, x2, y2.");
        return;
      }
    }
    setReviewBusy(true);
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const response = await fetch(`${apiBase}/api/v1/jobs/${analysisResult.job_id}/detection-reviews`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ detection_index: selectedDetectionIndex, decision: reviewDecision,
          corrected_class: correctedClass.trim() || null, corrected_bbox_xyxy: bbox, reviewer_note: reviewerNote })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.detail || `Review save failed (${response.status})`);
      setDetectionReviews(items => [...items.filter(item => item.detection_index !== selectedDetectionIndex), payload].sort((a,b) => a.detection_index-b.detection_index));
      setNotice(`Detection ${selectedDetectionIndex + 1} review saved.`);
    } catch (error) { setNotice(`Could not save detection review: ${error.message}`); }
    finally { setReviewBusy(false); }
  }

  async function exportReviewedDataset() {
    if (!analysisResult?.job_id) return;
    setExportBusy(true);
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const response = await fetch(`${apiBase}/api/v1/jobs/${analysisResult.job_id}/dataset-export?reviewed_only=true`);
      if (!response.ok) {
        let message = `Dataset export failed (${response.status})`;
        try { message = (await response.json()).detail || message; } catch {}
        throw new Error(message);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = `cr7_reviewed_dataset_${analysisResult.job_id.slice(0,8)}.zip`;
      document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      setNotice("Reviewed YOLO dataset exported. Inspect labels and split by match before training.");
    } catch (error) { setNotice(`Dataset export unavailable: ${error.message}`); }
    finally { setExportBusy(false); }
  }

  function pointFromPointer(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    return [Math.max(0, Math.min(editorSize.width, (event.clientX - rect.left) * editorSize.width / rect.width)),
      Math.max(0, Math.min(editorSize.height, (event.clientY - rect.top) * editorSize.height / rect.height))];
  }
  function startBoxDraw(event) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = pointFromPointer(event);
    setDrawStart(point); setDraftBox([point[0], point[1], point[0], point[1]]);
  }
  function moveBoxDraw(event) {
    if (!drawStart) return;
    const point = pointFromPointer(event);
    setDraftBox([Math.min(drawStart[0], point[0]), Math.min(drawStart[1], point[1]),
      Math.max(drawStart[0], point[0]), Math.max(drawStart[1], point[1])]);
  }
  function finishBoxDraw(event) {
    if (!drawStart) return;
    const point = pointFromPointer(event);
    const box = [Math.min(drawStart[0], point[0]), Math.min(drawStart[1], point[1]),
      Math.max(drawStart[0], point[0]), Math.max(drawStart[1], point[1])];
    if (box[2] - box[0] >= 3 && box[3] - box[1] >= 3) setCorrectedBox(box.map(v => Math.round(v)).join(", "));
    setDrawStart(null); setDraftBox(null);
  }

  async function saveAnnotation() {
    if (!analysisResult?.job_id || !videoRef.current) return;
    setAnnotationBusy(true);
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const response = await fetch(`${apiBase}/api/v1/jobs/${analysisResult.job_id}/annotations`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timestamp_seconds: Number(videoRef.current.currentTime || 0), event_type: eventType, note: eventNote })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.detail || `Save failed (${response.status})`);
      setAnnotations(items => [...items, payload].sort((a, b) => a.timestamp_seconds - b.timestamp_seconds));
      setEventNote("");
      setNotice(`Saved ${eventType} at ${formatTime(payload.timestamp_seconds)}.`);
    } catch (error) {
      setNotice(`Could not save event: ${error.message}`);
    } finally { setAnnotationBusy(false); }
  }

  async function removeAnnotation(annotationId) {
    if (!analysisResult?.job_id) return;
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const response = await fetch(`${apiBase}/api/v1/jobs/${analysisResult.job_id}/annotations/${annotationId}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Delete request failed.");
      setAnnotations(items => items.filter(item => item.id !== annotationId));
    } catch (error) { setNotice(`Could not delete event: ${error.message}`); }
  }

  function jumpToEvent(seconds) {
    if (!videoRef.current) return;
    videoRef.current.currentTime = seconds;
    videoRef.current.pause();
    setIsPlaying(false);
  }

  function formatTime(seconds) {
    const value = Math.max(0, Math.floor(Number(seconds) || 0));
    return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  }

  async function submitPitchCalibration(event) {
    if (!analysisResult?.job_id || calibrationPoints.length !== 4) return;
    setCalibrationBusy(true);
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const response = await fetch(`${apiBase}/api/v1/jobs/${analysisResult.job_id}/calibrate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_points: calibrationPoints, pitch_length_m: 105, pitch_width_m: 68 })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.detail || `Calibration error ${response.status}`);
      const statusResponse = await fetch(`${apiBase}/api/v1/jobs/${analysisResult.job_id}`);
      const job = await statusResponse.json();
      setAnalysisResult(job);
      setAnalysisState("calibrated");
      setNotice(`Pitch calibration saved. ${payload.mapped_detections} detections mapped to pitch coordinates. Review the camera-view warning.`);
    } catch (error) {
      setNotice(`Calibration failed: ${error.message}`);
    } finally {
      setCalibrationBusy(false);
    }
  }

  function addCalibrationPoint(event) {
    if (calibrationPoints.length >= 4) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const scaleX = event.currentTarget.naturalWidth / rect.width;
    const scaleY = event.currentTarget.naturalHeight / rect.height;
    setCalibrationPoints(points => [...points, [
      Math.round((event.clientX - rect.left) * scaleX),
      Math.round((event.clientY - rect.top) * scaleY)
    ]]);
  }

  function togglePlay() {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  }

  const clubs = ["All teams", ...new Set(goals.map(g => g.club).filter(Boolean))];

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#top" onClick={e => {e.preventDefault(); goPage("home");}}><span className="brand-mark">7</span><span>CR7 <b>INTELLIGENCE</b></span></a>
      <div className="side-label">MENU</div>
      <nav className="side-nav">
        {navItems.map(([label, id]) => <button key={id} onClick={() => goPage(id)} className={page === id ? "selected" : ""}>
          {id === "home" ? <ChartNoAxesCombined/> : id === "lab" ? <ScanEye/> : id === "archive" ? <Database/> : id === "iconic" ? <Sparkles/> : id === "qa" ? <ShieldCheck/> : id === "jersey" ? <Layers3/> : <Video/>}
          {label}{page === id && <span className="nav-pip"/>}
        </button>)}
      </nav>
      <div className="side-label archive-label">GOALS</div>
      <button className="archive-mini" onClick={() => goPage("archive")}>
        <div className="mini-badge"><Target size={16}/></div>
        <div><strong>991 Goal Project</strong><small>Career visual archive</small></div>
      </button>
      <div className="sidebar-bottom">
        <button className="status-card" onClick={() => goPage("archive")}><span className="status-dot"/><div><b>991 Goals</b><small>All goals, one place</small></div></button>
        <div className="sidebar-foot">FAN-MADE SITE<br/>NOT OFFICIAL</div>
      </div>
    </aside>

    <main className="main-content" id="top">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobileMenu(v => !v)}><Menu size={20}/></button>
        <div className="breadcrumb">CR7 INTELLIGENCE <span>/</span> <b>{(navItems.find(n => n[1] === page) || navItems[0])[0].toUpperCase()}</b></div>
        <div className="top-actions">
          <span className="system-status"><i/> CR7 FAN SITE</span>
          <button className="avatar" onClick={() => goPage("home")} aria-label="Home">CR</button>
        </div>
      </header>
      <nav className="page-tabs" aria-label="Sections">
        {navItems.map(([label, id]) => <button key={id} onClick={() => goPage(id)} className={page === id ? "active" : ""} aria-pressed={page === id}>{label}</button>)}
      </nav>
      <AnimatePresence>
        {mobileMenu && <motion.div className="mobile-drawer" initial={{x:-250}} animate={{x:0}} exit={{x:-250}}>
          <button onClick={() => setMobileMenu(false)}><X/></button>
          {navItems.map(([label,id]) => <button className={page === id ? "active" : ""} onClick={() => goPage(id)} key={id}>{label}</button>)}
        </motion.div>}
      </AnimatePresence>

      {page === "home" && <><section className="welcome" id="overview">
        <div className="welcome-copy">
          <div className="eyebrow"><span className="eyebrow-line"/> EVERY GOAL. EVERY STORY.</div>
          <h1>THE MIND<br/><em>BEHIND THE</em><br/>GOAL<span>.</span></h1>
          <p>991 goals. Watch the best ones, see how each goal happened, and relive the legacy.</p>
          <div className="welcome-actions">
            <button onClick={() => goPage("lab")} className="gold-button">ENTER GOAL LAB <ArrowUpRight size={15}/></button>
            <button onClick={() => goPage("iconic")} className="gold-button iconic-home-button">★ ICONIC 60 <ArrowUpRight size={15}/></button><button className="project-note" onClick={() => goPage("archive")}><Sparkles size={14}/> 991 GOAL AMBITION</button>
          </div>
        </div>
        <div className="hero-art">
          <img className="hero-photo" src="/ronaldo-action.webp" alt="Cristiano Ronaldo in Al Nassr kit" loading="eager" />
          <span className="photo-credit">Photo: Mahdi Marizad / Fars Media Corporation, CC BY 4.0, via Wikimedia Commons</span>
          <div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/>
          <div className="hero-seven">7</div>
          <div className="hero-caption"><span>THE LEGACY</span><b>2002 — PRESENT</b></div>
          <div className="hero-chip"><CrownIcon/> <span>BUILT ON<br/><b>EXCELLENCE</b></span></div>
        </div>
        <div className="welcome-bottom"><span>991 GOALS</span><span>FAN-MADE SITE</span></div>
      </section>


      </>}
      {(page === "lab" || page === "livebox") && <><section className="content-section" id={page === "livebox" ? "live-ai-box" : "goal-lab"}>
        {page === "livebox"
          ? <SectionTitle eyebrow="LIVE AI BOX" title="LIVE AI BOX" detail="Load the demo or your own video: live player and ball boxes, ball path and speed, goal chance, heatmap, attempt / goal / celebration moments, teams, passes, offside, formation, sprints, highlights and a PDF report."/>
          : <SectionTitle eyebrow="GOAL LAB" title="THE GOAL LAB" detail="Watch the goal, follow the scan guide, and see why it worked."/>}
        {page === "lab" && <div className="goal-toolbar">
          <div className="goal-select-wrap">
            <span className="field-label">{labIconicOnly ? "SELECT GOAL — ★ ICONIC 60" : "SELECT GOAL"}</span>
            <select value={selectedId} onChange={e => selectGoal(e.target.value, labIconicOnly)}>
              {(labIconicOnly ? goals.filter(g => g.iconic).sort((a,b)=>(a.iconicRank||999)-(b.iconicRank||999)) : goals).map(g => <option key={g.id} value={g.id}>{labIconicOnly ? `★${g.iconicRank} ` : ""}#{g.id} — {g.label}</option>)}
            </select>{labIconicOnly && <button className="goal-action" onClick={() => setLabIconicOnly(false)}>SHOW ALL 991</button>}
          </div>
          <div className="goal-meta">{selected.iconic && <span>★ ICONIC #{selected.iconicRank}</span>}<span>{selected.club}</span><i/> <span>{selected.competition}</span><i/> <span>{selected.season}</span></div>
        </div>}

        {page === "livebox" && <><div className="goal-actions" aria-label="Video actions">
          <label className="goal-action action-load"><Upload size={13}/> Load Video<input ref={fileRef} type="file" accept="video/*" hidden onChange={e => loadVideo(e.target.files?.[0])}/></label>
          <button className="goal-action action-demo" onClick={loadStockDemo}><Play size={13}/> Load Demo</button>
          <button className="goal-action action-live" onClick={toggleBrowserAi} disabled={browserAi.status === "loading"}>
            <ScanEye size={13}/>{browserAi.status === "loading" ? "AI Loading…" : browserAi.status === "running" ? "Stop Live AI Box" : "Live AI Box"}
          </button>
          <span className="goal-actions-status">{browserAi.status === "running" ? `Live · ${browserAi.count} box(es) · ~${browserAi.fps} fps` : browserAi.status === "error" ? "Load failed — retry" : videoUrl ? "Ready" : "Load a video or demo first"}</span>
        </div>
</>}
        <div className="analysis-grid" style={page === "lab" ? { gridTemplateColumns: "1fr" } : undefined}>
          <div className="video-panel" id="goal-player">
            <div className="panel-topline"><div><Video size={15}/> <span>{page === "livebox" ? "YOUR VIDEO" : "GOAL VIDEO"}</span></div><span className="panel-index">01 / VIDEO</span></div>
            <div className="video-stage">
              {page === "livebox" && videoUrl ? <div className="live-stage"><video ref={videoRef} src={videoUrl} crossOrigin="anonymous" autoPlay muted loop playsInline preload="auto" controls onPlay={() => { setIsPlaying(true); if (!browserAiRef.current.suppressed) startBrowserAi(); }} onPause={() => setIsPlaying(false)} onTimeUpdate={e => setCurrentTime(e.currentTarget.currentTime)} /><canvas ref={canvasRef} className="live-overlay"/></div> :
                page === "lab" && selected.videoUrl ? <div className="scan-stage">
                  {embedOn && !embedBlocked && !EMBED_BLOCKED_IDS.has(youtubeId(selected.videoUrl)) ? <div key={`${selected.id}-${embedNonce}`} className="goal-embed-wrap"><div id="goal-youtube-player" className="goal-embed" title={`Goal #${selected.id} video`} /></div> :
                  <div className="video-facade">
                    <img src={youtubeThumb(selected.videoUrl)} alt={`Goal #${selected.id} vs ${selected.opponent}`} />
                    <div className="video-facade-actions">
                      {(embedBlocked || EMBED_BLOCKED_IDS.has(youtubeId(selected.videoUrl)))
                        ? <><span className="video-blocked-note">This video opens on YouTube</span><a href={selected.videoUrl} target="_blank" rel="noreferrer">▶ WATCH ON YOUTUBE</a><button onClick={() => playScan(0)}>▶ PLAY GUIDE GUIDE</button></>
                        : <><button onClick={() => { setSeekGate(true); setEmbedOn(true); }}>▶ PLAY VIDEO + SCAN GUIDE</button><a href={selected.videoUrl} target="_blank" rel="noreferrer">WATCH ON YOUTUBE</a></>}
                    </div>
                  </div>}
                  {embedOn && scan.status === "done" && <button className="video-replay-overlay" onClick={replayGoal}>↻ REPLAY GOAL</button>}
                  {embedOn && seekGate && scan.status !== "done" && <button className="seek-gate" onClick={() => { const seg = goalSegment(selected?.videoUrl, selected?.clipSeconds, selected?.id); try { ytPlayerRef.current?.seekTo(seg.start, true); ytPlayerRef.current?.playVideo?.(); } catch {} }}>▶ LOADING EXACT GOAL… TAP IF STUCK</button>}
                  {embedOn && !embedBlocked && scan.status !== "done" && <button className="video-fallback-link" onClick={() => { setEmbedOn(false); setEmbedBlocked(true); }}>Video not playing?</button>}
                  <div className={`scan-hud ${scan.status}`} aria-hidden="true">
                    <span className="scan-corner tl"/><span className="scan-corner tr"/><span className="scan-corner bl"/><span className="scan-corner br"/>
                    {scan.status !== "idle" && <><span className="scan-line" style={{ top: `${8 + (scan.t / scanDur) * 80}%` }}/>}
                    <span className="scan-chip">{scan.status === "running" ? "● SCAN GUIDE RUNNING" : scan.status === "done" ? "✓ GUIDE COMPLETE" : "SCAN GUIDE READY"} · {scanPhase[0]}</span>
                    <span className="scan-progress"><i style={{ width: `${(scan.t / scanDur) * 100}%` }}/></span></>}
                  </div>
                </div> :
                <div className="video-empty">
                  <div className="play-emblem"><Play size={25} fill="currentColor"/></div>
                  <b>YOUR VIDEO</b>
                  <p>{page === "livebox" ? "Load the demo or your own video and watch live AI analysis on it: boxes, speed, goal chance, heatmap, moments, teams, passes and highlights." : "Pick a goal above to watch it here."}</p>
                  {page === "livebox" && <button onClick={loadStockDemo}><Play size={14}/> LOAD DEMO</button>}
                  <span className="video-disclaimer"></span>
                </div>}
            </div>
            <div className="video-caption">
              <div><strong>{page === "livebox" ? (videoName || "Demo video") : selected.label}</strong><small>{page === "livebox" ? "Your video" : `Goal #${selected.id} · ${selected.club} vs ${selected.opponent}`}</small></div>
              {page === "livebox" && videoUrl && <button onClick={() => {stopBrowserAi();setVideoUrl("");setVideoName("");setVideoFile(null);setAnalysisState("idle");setAnalysisResult(null);setIsPlaying(false);}}>REMOVE</button>}
            </div>
            {page === "lab" && <div className="live-insights">
              {scan.status === "idle" ? <>
                <b>{selected.label}</b>
                <div className="scan-controls"><button onClick={() => { setSeekGate(true); setEmbedOn(true); }}>▶ PLAY VIDEO + SCAN GUIDE</button></div>
              </> : <>
              {selected.iconic && <div className="iconic-banner">★ ICONIC #{selected.iconicRank} — {selected.whyIconic}</div>}
              <div className="scan-controls">
                {scan.status === "running"
                  ? <button onClick={pauseScan}>❚❚ PAUSE GUIDE</button>
                  : scan.status === "done" ? <span>✓ GUIDE COMPLETE — replay on the video</span> : <button onClick={resumeScan}>{scan.status === "paused" ? "▶ RESUME GUIDE" : "▶ PLAY GUIDE"}</button>}
                <span>{scanPhase[0]} · {scan.t.toFixed(1)}s / {scanDur}s · scan guide matched to the goal moment</span>
              </div>
              <div className="scan-steps">{SCAN_PHASES.filter(([, at]) => scan.t >= at).map(([label, at]) =>
                <button key={label} className={scanPhase[0] === label ? "active" : ""} onClick={() => seekScan(at)}>{label}</button>)}</div>
              <p className="scan-phase-text"><em>{scanPhase[0]}</em> {scanPhase[2](selected)}</p>
              <div className="analysis-panel" data-phase={scanPhase[0]}><b>ANALYSIS — {scanPhase[0]}</b><p>{scanPhase[2](selected)}</p><small>{selected.type} · {selected.goalType} · minute {selected.minute}'{selected.assist ? ` · assist ${selected.assist}` : ""} · score {selected.scoreAtGoal || selected.result}</small></div>
              <b>LIVE INTELLIGENCE</b>
              {insightsAt(selected, scan.t, liveDetections).slice(0, SCAN_PHASES.filter(([, at]) => scan.t >= at).length).map((x, i) => <span key={i}><em>{x.kind.toUpperCase()}</em> {x.text}</span>)}
              {selected.videoUrl && <a href={selected.videoUrl} target="_blank" rel="noreferrer">WATCH ON YOUTUBE</a>}
              {scan.t >= goalOff + Math.min(2.5, Math.max(0.3, (scanDur - goalOff) / 2)) && selected.whyHeIsBest && <div className="why-best"><b>WHY HE IS THE BEST</b><p>{selected.whyHeIsBest}</p></div>}
              {scan.t >= goalOff && <button className="siuuu-button" onClick={() => { setSiuuu(false); requestAnimationFrame(() => setSiuuu(true)); setTimeout(() => setSiuuu(false), 2600); }}>SIUUU! CELEBRATE</button>}
              {siuuu && <div className="siuuu-pop" aria-live="polite">SIUUU!</div>}
              </>}
            </div>}
            <div className="video-tools">
              <span><Clock3 size={13}/> VIDEO</span><span><Layers3 size={13}/> GOAL</span><span><ShieldCheck size={13}/> FAN SITE</span>
            </div>
            {page === "livebox" && <p className="browser-ai-note">Live AI Box detects players and the ball, tracks ball path and speed, estimates goal chance, shows a player heatmap, finds attempt, goal and celebration moments, splits teams by jersey colour, estimates passes, offside and formation, tracks distance and sprints, and builds highlight clips with a PDF report — all in your browser. Numbers are screen estimates, not official tracking.</p>}
            {page === "qa" && videoUrl && <div className="backend-run-row">
              <button className="run-analysis-button" onClick={runBackendAnalysis} disabled={analysisState === "uploading" || analysisState === "processing"}>
                <ScanEye size={14}/>{analysisState === "uploading" ? "UPLOADING…" : analysisState === "processing" ? "PROCESSING…" : "RUN ANALYSIS"}
              </button>
              <span className="backend-state">{analysisState === "idle" ? "READY" : analysisState.toUpperCase()}</span>
            </div>}
            {page === "qa" && analysisResult?.result && <div className="backend-result">
              <b>ANALYSIS RESULT</b>
              <span>{analysisResult.result.sampled_frames ?? 0} frames · {analysisResult.result.frames_per_second ?? 0} </span>
              <span>{analysisResult.result.detections?.length ?? 0} boxes · {analysisResult.result.tracked_object_count ?? 0} players tracked · {analysisResult.result.detection_status || "no boxes yet"}</span>
              <small>{analysisResult.result.detection_note || "No detection note available."}</small>
              {analysisResult.result.frame_manifest?.length > 0 && <>
                <b className="calibration-heading">PITCH SETUP</b>
                <small>Tap the four pitch corners in order: near-left, near-right, far-right, far-left.</small>
                <img
                  className="calibration-frame"
                  src={`${import.meta.env.VITE_API_URL || "http://localhost:8000"}/api/v1/jobs/${analysisResult.job_id}/frames/${analysisResult.result.frame_manifest[0].filename}`}
                  alt="First extracted evidence frame; click four pitch corners to calibrate"
                  onClick={addCalibrationPoint}
                />
                <div className="calibration-controls">
                  <span>{calibrationPoints.length}/4 corners selected</span>
                  <button onClick={() => setCalibrationPoints([])}>RESET</button>
                  <button disabled={calibrationPoints.length !== 4 || calibrationBusy} onClick={submitPitchCalibration}>{calibrationBusy ? "SETTING…" : "SET PITCH"}</button>
                </div>
                {calibrationPoints.length > 0 && <small>Selected image points: {calibrationPoints.map(pt => `(${pt.join(", ")})`).join(" · ")}</small>}
                <small>Works for this camera view only.</small>
              </>}
            </div>}
            {page === "qa" && analysisResult?.job_id && (analysisResult.result?.detections?.length > 0) && <div className="detection-review-panel">
              <div className="event-heading"><div><b>CHECK THE BOXES</b><small>Fix any wrong box by hand</small></div><span>{detectionReviews.length}/{analysisResult.result.detections.length} REVIEWED</span></div>
              <div className="review-select-row">
                <label>DETECTION</label>
                <select value={selectedDetectionIndex} onChange={e => {
                  const index = Number(e.target.value); setSelectedDetectionIndex(index);
                  const existing = detectionReviews.find(item => item.detection_index === index);
                  setReviewDecision(existing?.decision || "correct");
                  setCorrectedClass(existing?.corrected_class || "");
                  setCorrectedBox(existing?.corrected_bbox_xyxy?.join(", ") || "");
                  setReviewerNote(existing?.reviewer_note || "");
                }}>
                  {analysisResult.result.detections.slice(0, 250).map((detection, index) => <option key={`${detection.frame}-${index}`} value={index}>#{index + 1} · {detection.class} · {formatTime(detection.timestamp_seconds)}</option>)}
                </select>
              </div>
              {(() => { const d = analysisResult.result.detections[selectedDetectionIndex]; if (!d) return null;
                const existing = detectionReviews.find(item => item.detection_index === selectedDetectionIndex);
                const shownBox = draftBox || (correctedBox.trim() ? correctedBox.split(",").map(Number) : (existing?.corrected_bbox_xyxy || d.bbox_xyxy));
                const frameUrl = `${import.meta.env.VITE_API_URL || "http://localhost:8000"}/api/v1/jobs/${analysisResult.job_id}/frames/${d.frame}`;
                return <>
                  <div className="review-current"><span>AI LABEL: <b>{d.class}</b></span><span>CONFIDENCE: <b>{Math.round((d.confidence || 0) * 100)}%</b></span><span>TRACK: <b>{d.track_id ?? "new"}</b></span><span>FRAME: <b>{d.frame}</b></span></div>
                  <div className="bbox-editor-heading"><b>VISUAL BOX EDITOR</b><small>Drag over the image to draw or replace the selected detection box.</small></div>
                  <div className="bbox-editor">
                    <img src={frameUrl} alt={`Detection frame ${d.frame}`} onLoad={e => setEditorSize({width:e.currentTarget.naturalWidth,height:e.currentTarget.naturalHeight})}/>
                    <svg viewBox={`0 0 ${editorSize.width} ${editorSize.height}`} preserveAspectRatio="none"
                      onPointerDown={startBoxDraw} onPointerMove={moveBoxDraw} onPointerUp={finishBoxDraw} onPointerCancel={finishBoxDraw}>
                      {shownBox?.length === 4 && shownBox.every(Number.isFinite) && <rect x={shownBox[0]} y={shownBox[1]} width={Math.max(0,shownBox[2]-shownBox[0])} height={Math.max(0,shownBox[3]-shownBox[1])} className="bbox-existing"/>}
                    </svg>
                  </div>
                </>;
              })()}
              <div className="review-form-grid">
                <label>REVIEW DECISION<select value={reviewDecision} onChange={e => setReviewDecision(e.target.value)}><option value="correct">Keep / correct detection</option><option value="false_positive">False positive</option></select></label>
                <label>CORRECTED CLASS<input value={correctedClass} onChange={e => setCorrectedClass(e.target.value)} placeholder="e.g. player, ball, referee" maxLength={80}/></label>
                <label className="review-wide">CORRECTED BOX (OPTIONAL)<input value={correctedBox} onChange={e => setCorrectedBox(e.target.value)} placeholder="x1, y1, x2, y2 — pixel coordinates"/></label>
                <label className="review-wide">REVIEWER NOTE<input value={reviewerNote} onChange={e => setReviewerNote(e.target.value)} placeholder="Why is this correction needed?" maxLength={1000}/></label>
              </div>
              <div className="review-action-row"><button className="review-save" disabled={reviewBusy} onClick={saveDetectionReview}>{reviewBusy ? "SAVING REVIEW…" : "SAVE HUMAN REVIEW"}</button><button className="dataset-export" disabled={exportBusy || detectionReviews.length === 0} onClick={exportReviewedDataset}>{exportBusy ? "EXPORTING…" : "EXPORT DATASET"}</button></div>
              <small className="event-disclaimer">The visual editor lets you draw a corrected box. Export includes human-accepted detections only, with normalized YOLO labels and a provenance manifest. It does not train a model.</small>
            </div>}
            {page === "qa" && analysisResult?.job_id && <div className="event-timeline">
              <div className="event-heading"><div><b>KEY MOMENTS</b><small>Mark the big moments in your video</small></div><span>{annotations.length} EVENTS</span></div>
              <div className="event-editor">
                <select value={eventType} onChange={e => setEventType(e.target.value)}>
                  { ["Build-up", "Run", "Pass", "Cross", "Shot", "Save", "Goal", "Defensive action", "Set piece", "Other"].map(type => <option key={type}>{type}</option>) }
                </select>
                <input value={eventNote} onChange={e => setEventNote(e.target.value)} maxLength={1000} placeholder="Short note" />
                <button disabled={annotationBusy || !videoUrl} onClick={saveAnnotation}>{annotationBusy ? "SAVING…" : "ADD AT CURRENT TIME"}</button>
              </div>
              {annotations.length ? <div className="event-list">{annotations.map(item => <div className="event-item" key={item.id}>
                <button className="event-jump" onClick={() => jumpToEvent(item.timestamp_seconds)}><Clock3 size={13}/>{formatTime(item.timestamp_seconds)}</button>
                <div><b>{item.event_type}</b><small>{item.note || "No note added"}</small></div>
                <button className="event-delete" aria-label="Delete event" onClick={() => removeAnnotation(item.id)}>×</button>
              </div>)}</div> : <p className="event-empty">No events annotated yet. Play or seek the video, pause at a moment, then add an event.</p>}
              <small className="event-disclaimer">Your notes, saved with this video.</small>
            </div>}
          </div>

          {page === "livebox" && <div className="vision-panel">
            <div className="panel-topline"><div><ScanEye size={15}/> <span>TACTICAL VIEW</span></div><span className="panel-index">02 / VISION</span></div>
            <PitchMap activeGoal={selected} scan={{ status: isPlaying ? "running" : "paused", t: Math.min(15, currentTime) }} localMode liveBoxes={liveBoxes}/>
            <div className="vision-status"><span className="status-dot amber"/> <b>{browserAi.status === "running" ? `${liveBoxes.length} LIVE BOX(ES)` : "LIVE AI BOX"}</b><span>Same boxes as on the video</span></div>
          </div>}
        </div>

        {page === "livebox" && <div className="live-analysis-panel">
          <div className="panel-topline"><div><Activity size={15}/> <span>ANALYSIS</span></div><span className="panel-index">{browserAi.status === "running" ? "● LIVE" : "READY"}</span></div>
          {liveAnalysis ? <>
            <div className="live-analysis-grid">
              <div><small>PLAYERS SEEN</small><b>{liveAnalysis.players}</b></div>
              <div><small>BALL</small><b>{liveAnalysis.balls ? "Seen" : "Not seen"}</b></div>
              <div><small>MOVEMENT</small><b>{liveAnalysis.direction}</b></div>
              <div><small>SPEED</small><b>{liveAnalysis.speedLabel}</b></div>
            </div>
            <p className="live-analysis-summary">{liveAnalysis.summary}</p>
            <p className="live-analysis-note">Movement is a rough guide from the screen. Shot speed below is an estimate from the same screen movement.</p>
            <div className="moment-panel">
              <div className="moment-head"><b>MOMENT DETECTION</b><span className={`moment-chip ${moment.phase.toLowerCase().replace("-", "")}`}>{moment.phase}</span></div>
              <div className="moment-steps">{["BUILD-UP", "ATTEMPT", "GOAL", "CELEBRATION"].map(p => <span key={p} className={moment.phase === p ? "active" : ""}>{p}</span>)}</div>
              {moment.events.length ? <div className="moment-events">{moment.events.map((e, i) =>
                <button key={i} onClick={() => { if (videoRef.current) { videoRef.current.currentTime = Math.max(0, e.t - 2); videoRef.current.play?.(); } }}>
                  <b>{e.phase}</b><span>{e.t.toFixed(1)}s · {e.confidence}%</span><small>{e.why}</small>
                </button>)}</div>
              : <p className="moment-empty">Watching for the attempt, the goal and the celebration…</p>}
              <p className="live-analysis-note">AI guess from ball and player movement in your video — not a referee. Tap a moment to replay it.</p>
            </div>
            {liveAnalysis.shot && <div className="shot-panel">
              <div className="moment-head"><b>SHOT METRICS</b><span className="moment-chip">ESTIMATE</span></div>
              <div className="shot-grid">
                <div><small>BALL SPEED</small><b>{liveAnalysis.shot.ballKmh} km/h</b></div>
                <div><small>FASTEST SHOT</small><b>{liveAnalysis.shot.peakKmh} km/h</b></div>
                <div><small>GOAL CHANCE</small><b>{liveAnalysis.shot.chance != null ? `${liveAnalysis.shot.chance}%` : "—"}</b></div>
              </div>
              {liveAnalysis.shot.chance != null && <div className="chance-bar"><span style={{ width: `${liveAnalysis.shot.chance}%` }}/></div>}
              <small className="heat-label">PLAYER HEATMAP — WHERE PLAYERS SPEND TIME</small>
              <div className="heatmap" style={{ gridTemplateColumns: `repeat(${liveAnalysis.shot.heatCols}, 1fr)` }}>
                {liveAnalysis.shot.heat.map((h, i) => <span key={i} style={{ opacity: liveAnalysis.shot.heatMax ? 0.06 + 0.94 * (h / liveAnalysis.shot.heatMax) : 0.06 }}/>)}
              </div>
              <p className="live-analysis-note" style={{ padding: "8px 0 0" }}>Speed and goal chance are screen estimates, not official tracking — real numbers need camera calibration.</p>
            </div>}
            {liveAnalysis.team && <div className="shot-panel">
              <div className="moment-head"><b>TEAM + JERSEY</b><span className="moment-chip">ESTIMATE</span></div>
              <div className="shot-grid">
                <div><small><i className="team-dot" style={{ background: colorCss(liveAnalysis.team.colorA) }}/>TEAM A PLAYERS</small><b>{liveAnalysis.team.countA}</b></div>
                <div><small><i className="team-dot" style={{ background: colorCss(liveAnalysis.team.colorB) }}/>TEAM B PLAYERS</small><b>{liveAnalysis.team.colorB ? liveAnalysis.team.countB : "—"}</b></div>
                <div><small>JERSEY NUMBER</small><b>{liveAnalysis.team.jerseyNumber != null ? `#${liveAnalysis.team.jerseyNumber}` : "Not readable"}</b></div>
              </div>
              <p className="live-analysis-note" style={{ padding: "8px 0 0" }}>Teams are split by jersey colour (gold box = A, blue box = B). Similar kits can mix up. A number shows only when this device can actually read it in the frame — never guessed.</p>
            </div>}
            {liveAnalysis.team && <div className="shot-panel">
              <div className="moment-head"><b>MATCH ESTIMATES</b><span className="moment-chip">ESTIMATE</span></div>
              <div className="shot-grid">
                <div><small>PASSES</small><b>{liveAnalysis.team.passes.passes}</b></div>
                <div><small>PASS ACCURACY</small><b>{liveAnalysis.team.passes.accuracy != null ? `${liveAnalysis.team.passes.accuracy}%` : "—"}</b></div>
                <div><small>INTERCEPTIONS</small><b>{liveAnalysis.team.passes.interceptions}</b></div>
                <div><small>OFFSIDE LINE</small><b>{liveAnalysis.team.offside ? `${liveAnalysis.team.offside.beyond} beyond` : "—"}</b></div>
                <div><small>FORMATION A</small><b>{liveAnalysis.team.motion.formationA || "—"}</b></div>
                <div><small>FORMATION B</small><b>{liveAnalysis.team.motion.formationB || "—"}</b></div>
              </div>
              <p className="live-analysis-note" style={{ padding: "8px 0 0" }}>Pass = ball leaves one player, arrives at another. Offside counts attackers beyond the second-last defender line — a screen guess, not VAR. Formation needs a wide view with 7+ players of a team tracked.</p>
            </div>}
            {liveAnalysis.team && <div className="shot-panel">
              <div className="moment-head"><b>PLAYER MOTION</b><span className="moment-chip">ESTIMATE</span></div>
              <div className="shot-grid">
                <div><small>DISTANCE TRACKED</small><b>{liveAnalysis.team.motion.distanceM} m</b></div>
                <div><small>TOP PLAYER SPEED</small><b>{liveAnalysis.team.motion.topKmh} km/h</b></div>
                <div><small>SPRINTS</small><b>{liveAnalysis.team.motion.sprints}</b></div>
              </div>
              <p className="live-analysis-note" style={{ padding: "8px 0 0" }}>Screen estimate assuming the frame covers about 30m. Sprint = 25+ km/h estimated. Zoom changes the numbers.</p>
            </div>}
          </> : <p className="live-analysis-summary">Play the demo or your video — analysis will appear here live: players, ball, ball speed, goal chance, heatmap, moments, teams, passes, offside, formation and sprints.</p>}
            <div className="shot-panel">
              <div className="moment-head"><b>HIGHLIGHTS + REPORT</b><span className="moment-chip">{highlightClips(moment.events).length} CLIP(S)</span></div>
              {highlightClips(moment.events).length ? <div className="moment-events" style={{ marginTop: 12 }}>
                {highlightClips(moment.events).map((clip, i) =>
                  <div className="highlight-row" key={i}>
                    <button onClick={() => playHighlight(clip)}><b>{clip.label}</b><span>{clip.start.toFixed(1)}s – {clip.end.toFixed(1)}s</span><small>Tap to play</small></button>
                    <button className="highlight-export" disabled={exportingClip != null} onClick={() => exportHighlight(clip, i)}>{exportingClip === i ? "RECORDING…" : "EXPORT CLIP"}</button>
                  </div>)}
              </div> : <p className="moment-empty" style={{ marginTop: 12 }}>When we spot a shot, a goal or a celebration, your highlight clips will appear here.</p>}
              <button className="report-btn" onClick={downloadReport}><Download size={14}/> DOWNLOAD REPORT (PDF)</button>
              <p className="live-analysis-note" style={{ padding: "8px 0 0" }}>Export saves the clip from this device. The report tells the story of your video in simple words: the big moments, the shot, the passing and the running.</p>
            </div>

        </div>}

        {notice && <div className="notice"><CircleHelp size={15}/>{notice}<button onClick={() => setNotice("")}><X size={14}/></button></div>}

        {page === "lab" && scan.status !== "idle" && <><div className="goal-detail-head">
          <div><div className="eyebrow">SELECTED GOAL</div><h3>{selected.label}</h3><p>{selected.summary}</p></div>
          <span className="demo-badge">{selected.isDemo === false ? "GOAL RECORD" : "DEMO"}</span>
        </div>

        <div className="metrics-grid">
          <Metric icon={Clock3} label="MINUTE" value={selected.minute != null ? `${selected.minute}'` : "Full match"} note={selected.date || ""}/>
          <Metric icon={Crosshair} label="BODY PART" value={selected.type || "Finish"} note={selected.goalType || selected.situation || ""}/>
          <Metric icon={Activity} label="ASSIST" value={selected.assist || "Solo effort"} note={selected.assist ? "Set up the goal" : "No assist recorded"}/>
          <Metric icon={Gauge} label="SCORE" value={selected.scoreAtGoal || selected.result || "Goal"} note={selected.result ? `Final ${selected.result}` : ""}/>
          <Metric icon={ShieldCheck} label="COMPETITION" value={selected.competition || "Match"} note={selected.club || ""}/>
          <Metric icon={Sparkles} label="CR7 SHIRT" value={selected.shirt ? `#${selected.shirt}` : "CR7"} note="Ronaldo's shirt number"/>
        </div></>}
      </section>

      </>}
      {page === "qa" && <section className="content-section" id="dataset-qa"><div className="iconic-banner">DEVELOPER TOOLS — not part of the fan site. <a href="/" style={{color:"#e6c47e"}}>Back to fan site</a></div>
        <SectionTitle eyebrow="QUALITY CHECK" title="QUALITY CHECK" detail="Check the goal data is clean and complete."/>
        <DatasetQaPanel jobId={analysisResult?.job_id} />
      </section>}
      {page === "jersey" && <section className="content-section" id="jersey-history">
        <SectionTitle eyebrow="JERSEY NUMBERS" title="TEAM + JERSEY HISTORY" detail="Ronaldo was not always #7. Here is every number he wore."/>
        <JerseyHistoryPanel />
      </section>}

      {page === "videos" && <section className="content-section" id="official-sources">
        <SectionTitle eyebrow="VIDEOS" title="VIDEO LIBRARY" detail="Best official Ronaldo goal collections."/>
        
        <div className="archive-table">
          <div className="archive-head"><span>PUBLISHER</span><span>TITLE</span><span>KIND</span><span>SCOPE</span><span>LINK</span><span></span></div>
          <a className="archive-row" href="https://www.youtube.com/watch?v=PrSqDhIYE2Y" target="_blank" rel="noreferrer"><b>UEFA</b><span>1 HOUR Of Cristiano Ronaldo Goals!</span><span>Career collection</span><span>Selected UEFA club and Portugal goals</span><span className="row-status">YOUTUBE <ArrowUpRight size={12}/></span><span/></a>
          <a className="archive-row" href="https://www.youtube.com/watch?v=OW1P7cuxW6A" target="_blank" rel="noreferrer"><b>Manchester United</b><span>Cristiano Ronaldo: All The Goals 2007/08</span><span>Season collection</span><span>Every Ronaldo goal, 2007/08 season</span><span className="row-status">YOUTUBE <ArrowUpRight size={12}/></span><span/></a>
        </div>
      </section>}
      {page === "lab" && scan.status !== "idle" && <section className="content-section science-section" id="science">
        <SectionTitle eyebrow="THE STORY" title="READ THE MOMENT" detail="What happened, and why it worked — in simple words."/>
        <div className="insight-layout">
          <div className="insight-main">
            <div className="tab-bar">
              <button className={activeTab === "observed" ? "active" : ""} onClick={() => setActiveTab("observed")}><Eye size={14}/> WHAT HAPPENED</button>
              <button className={activeTab === "inferred" ? "active" : ""} onClick={() => setActiveTab("inferred")}><BrainCircuit size={14}/> WHY THIS SHOT</button>
              <button className={activeTab === "science" ? "active" : ""} onClick={() => setActiveTab("science")}><Activity size={14}/> SIMPLE SCIENCE</button>
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={activeTab + selected.id} className="insight-content" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}}>
                {activeTab === "observed" && <>
                  <div className="insight-kicker"><span className="evidence-mark"/> WHAT HAPPENED</div>
                  {selected.observed.map((t,i) => <div className="insight-row" key={i}><span>0{i+1}</span><p>{t}</p><Check size={15}/></div>)}
                </>}
                {activeTab === "inferred" && <>
                  <div className="insight-kicker"><span className="inference-mark"/> WHY IT WORKED</div>
                  {selected.inferred.map((t,i) => <div className="insight-row" key={i}><span>0{i+1}</span><p>{t}</p><Sparkles size={15}/></div>)}
                </>}
                {activeTab === "science" && <>
                  <div className="insight-kicker"><span className="science-mark"/> SIMPLE SCIENCE</div>
                  {selected.science.map(([title,desc],i) => <div className="science-row" key={i}><div><b>{title}</b><p>{desc}</p></div><ArrowUpRight size={15}/></div>)}
                </>}
              </motion.div>
            </AnimatePresence>
          </div>
          <aside className="confidence-card">
            <div className="confidence-icon"><BrainCircuit size={20}/></div>
            <div className="eyebrow">HONEST NOTE</div>
            <h3>Facts first.<br/><em>Guesses labelled.</em></h3>
            <p>Nobody knows what he was thinking. We explain what we can see, and label the rest as a guess.</p>
            <div className="confidence-legend"><span><i className="evidence-mark"/> Seen in video</span><span><i className="inference-mark"/> Best guess</span><span><i className="science-mark"/> Simple science</span></div>
          </aside>
        </div>
      </section>}
      {(page === "archive" || page === "iconic") && <section className="content-section" id="archive">
        <SectionTitle eyebrow={page === "iconic" ? "ICONIC 60" : "ALL GOALS"} title={page === "iconic" ? "★ ICONIC 60" : "991 STORIES. ONE LEGACY."} detail={page === "iconic" ? "The 60 most iconic goals of his career. Tap a row to select it, then Open in Goal Lab to watch." : "Browse all 991 goals here. Tap a row to select it, then Open in Goal Lab to watch."}/>
        {page === "iconic" && <figure className="iconic-hero-photo">
          <img src="/ronaldo-hero.webp" alt="Cristiano Ronaldo dribbling for Al Nassr" loading="lazy" />
          <figcaption>Photo: Mahdi Marizad / Fars Media Corporation, CC BY 4.0, via Wikimedia Commons</figcaption>
        </figure>}
        {page === "iconic" && <div className="iconic-grid">
          {goals.filter(g => g.iconic).sort((a, b) => a.iconicRank - b.iconicRank).slice(0, 60).map(g =>
            <button key={g.id} className="iconic-card" onClick={() => selectGoal(g.id, true)}>
              <img className="iconic-card-photo" src={youtubeThumb(g.videoUrl)} alt={`Goal ${g.id} video thumbnail`} loading="lazy" onError={e => { e.currentTarget.src = "https://commons.wikimedia.org/wiki/Special:FilePath/Cristiano_Ronaldo_with_Al_Nassr,_19_September_2023_-_26.jpg?width=900"; }} /><b>★ #{g.iconicRank}</b><span>Goal #{g.id} vs {g.opponent}</span><small>{g.club} · {g.date} · {g.type}</small><small>{g.whyIconic}</small>
            </button>)}
        </div>}
        <div className="archive-toolbar">
          <div className="search-field"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search opponent, team or competition"/></div>
          <div className="filter-field"><Filter size={15}/><select value={clubFilter} onChange={e => changeClubFilter(e.target.value)}>{clubs.map(c => <option key={c}>{c}</option>)}</select><ChevronDown size={14}/></div>
          <button className="import-csv" aria-pressed={iconicOnly} style={iconicOnly ? {background:"rgba(216,182,117,.18)"} : {}} onClick={() => setIconicOnly(v => !v)}>★ ICONIC 60</button>
        </div>
        <div className="archive-table">
          <div className="archive-head"><span>GOAL ID</span><span>DATE</span><span>TEAM</span><span>OPPONENT</span><span>TYPE</span><span>STATUS</span><span></span></div>
          {filteredGoals.slice(0, showCount).map(g => <div className={`archive-row ${String(g.id) === String(selectedId) ? "current" : ""}`} key={g.id} onClick={() => setSelectedId(g.id)} role="button" tabIndex={0} onKeyDown={e => { if (e.key === "Enter") setSelectedId(g.id); }}>
            <b>#{g.id}</b><span>{g.date}</span><span>{g.club}</span><span>{g.opponent}</span><span className="archive-type">{g.type}</span><span className="row-status">{g.iconic ? `★ ICONIC #${g.iconicRank}` : g.isDemo === false ? "METADATA" : "DEMO"}</span>
            <button className="archive-open" onClick={e => { e.stopPropagation(); selectGoal(g.id); }}>OPEN IN GOAL LAB <ArrowUpRight size={12}/></button>
          </div>)}
          {!filteredGoals.length && <div className="empty-state">No goals found. Try another search.</div>}
        </div>
        <div className="archive-foot"><span>SHOWING {Math.min(showCount, filteredGoals.length)} OF {filteredGoals.length} RECORDS</span>{showCount < filteredGoals.length && <button className="import-csv" onClick={() => setShowCount(c => c + 100)}>SHOW MORE</button>}<span>{seedStatus || "991 GOALS TOTAL"}</span></div>
        <small>Goal data cross-checked from public sources. Some count 990 — one disputed goal.</small>
        
      </section>}
      {page === "home" && <section className="content-section season-section">
        <SectionTitle eyebrow="CAREER" title="GOALS OVER THE YEARS" detail="Every season from 2002/03 to 2026/27 — club and country, counted from all 991 goals."/>
        <div className="chart-card">
          <div className="chart-heading"><div><span className="eyebrow">SEASON BY SEASON</span><h3>GOALS PER SEASON</h3></div><span className="chart-tag">2002/03 — 2026/27 · 991 GOALS</span></div>
          <div className="season-chart-scroll">
          <ResponsiveContainer width="100%" height={340}>
            <AreaChart data={trend} margin={{top:24,right:12,bottom:8,left:0}}>
              <defs><linearGradient id="areaGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d8b675" stopOpacity={.35}/><stop offset="100%" stopColor="#d8b675" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid stroke="#292c31" vertical={false}/>
              <XAxis dataKey="season" interval={0} angle={-45} textAnchor="end" height={58} tick={{fill:"#aaa",fontSize:11}} axisLine={false} tickLine={false}/>
              <YAxis domain={[0,75]} tick={{fill:"#777",fontSize:10}} axisLine={false} tickLine={false}/>
              <Tooltip formatter={(value) => [`${value} goals`, "Goals"]} labelFormatter={(label, payload) => payload?.[0]?.payload?.fullSeason || label} contentStyle={{background:"#15171b",border:"1px solid #34373d",borderRadius:8,color:"#eee"}}/>
              <Area dataKey="goals" type="monotone" isAnimationActive={false} stroke="#d8b675" strokeWidth={2.5} fill="url(#areaGold)" dot={{r:2.5,fill:"#d8b675"}}>
                <LabelList dataKey="goals" position="top" fill="#eee" fontSize={10}/>
              </Area>
            </AreaChart>
          </ResponsiveContainer>
          </div>
          <small>2026/27 is the current season, so that bar will keep growing.</small>
        </div>
      </section>}

      <footer className="footer">
        <div className="footer-brand"><span>7</span><b>CR7 INTELLIGENCE</b></div>
        <p>Fan-made site. Not official, not affiliated with Cristiano Ronaldo. Goal data from public sources; the scan is a guide matched to each goal moment, live boxes work on your own video.</p>
        <span>SIUUU!</span>
      </footer>
    </main>
  </div>;
}

function CrownIcon() {
  return <span className="crown-mini">♛</span>;
}
