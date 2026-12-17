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
import { activeDetections, insightsAt, youtubeEmbed } from "./liveAnalysis.js";
import { loadBrowserDetector, filterDetections, SimpleTracker, drawDetections } from "./browserDetection.js";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis
} from "recharts";

const demoGoals = [
  {
    id: 1, label: "Demo analysis 01", date: "DEMO RECORD", season: "Illustrative",
    club: "Portugal", opponent: "Sample opponent", competition: "International",
    minute: "—", type: "Right foot", situation: "Transition attack",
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
    metrics: { angle: "Illustrative", distance: "Illustrative", pressure: "Medium", confidence: "Demo only" }, isDemo: true
  },
  {
    id: 2, label: "Demo analysis 02", date: "DEMO RECORD", season: "Illustrative",
    club: "Real Madrid", opponent: "Sample opponent", competition: "Club match",
    minute: "—", type: "Header", situation: "Cross into the box",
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
    metrics: { angle: "Illustrative", distance: "Illustrative", pressure: "High", confidence: "Demo only" }, isDemo: true
  }
];

const trend = [
  { season: "02/03", goals: 5 }, { season: "03/04", goals: 6 },
  { season: "04/05", goals: 9 }, { season: "05/06", goals: 12 },
  { season: "06/07", goals: 23 }, { season: "07/08", goals: 42 },
  { season: "08/09", goals: 26 }, { season: "09/10", goals: 33 },
  { season: "10/11", goals: 53 }, { season: "11/12", goals: 60 }
];

const navItems = [
  ["Home", "home"], ["Goal Lab", "lab"], ["Archive 991", "archive"],
  ["Iconic 60", "iconic"], ["Dataset QA", "qa"],
  ["Jersey History", "jersey"], ["Video Library", "videos"]
];

function SectionTitle({ eyebrow, title, detail }) {
  return <div className="section-title">
    <div><div className="eyebrow">{eyebrow}</div><h2>{title}</h2></div>
    {detail && <p>{detail}</p>}
  </div>;
}

function PitchMap({ activeGoal }) {
  const [showLanes, setShowLanes] = useState(true);
  const [showPressure, setShowPressure] = useState(true);
  return <div className="pitch-wrap">
    <div className="pitch-toolbar">
      <span className="live-label"><i /> TACTICAL RECONSTRUCTION</span>
      <div className="pitch-toggles">
        <button className={showLanes ? "toggle active" : "toggle"} onClick={() => setShowLanes(v => !v)}><Waves size={13}/> Lanes</button>
        <button className={showPressure ? "toggle active" : "toggle"} onClick={() => setShowPressure(v => !v)}><Focus size={13}/> Pressure</button>
      </div>
    </div>
    <svg className="pitch" viewBox="0 0 700 390" role="img" aria-label="Illustrative tactical pitch map">
      <defs>
        <pattern id="grass" width="140" height="390" patternUnits="userSpaceOnUse">
          <rect width="70" height="390" fill="#173126"/><rect x="70" width="70" height="390" fill="#1b382c"/>
        </pattern>
        <filter id="glow"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <rect x="1" y="1" width="698" height="388" rx="5" fill="url(#grass)" stroke="#a8b6a8" strokeOpacity=".65" strokeWidth="2"/>
      <g fill="none" stroke="#d9e2d9" strokeOpacity=".55" strokeWidth="1.5">
        <path d="M350 1V389"/><circle cx="350" cy="195" r="58"/>
        <rect x="1" y="91" width="110" height="208"/><rect x="589" y="91" width="110" height="208"/>
        <rect x="1" y="143" width="40" height="104"/><rect x="659" y="143" width="40" height="104"/>
        <path d="M110 154h-1v82h1M590 154v82"/>
        <path d="M1 1h698v388H1z"/>
      </g>
      {showLanes && <g stroke="#e4c27e" strokeWidth="2" strokeDasharray="7 7" opacity=".85" fill="none">
        <path d="M205 242 Q340 125 550 174"/>
        <path d="M205 242 Q365 300 570 235"/>
      </g>}
      {showPressure && <g fill="#e17b68" opacity=".14">
        <circle cx="365" cy="177" r="55"/><circle cx="448" cy="230" r="43"/>
      </g>}
      <g filter="url(#glow)">
        <circle cx="205" cy="242" r="11" fill="#e6c47e" stroke="#fff" strokeWidth="2"/>
        <circle cx="365" cy="177" r="9" fill="#e27c6b" stroke="#fff" strokeWidth="1.5"/>
        <circle cx="448" cy="230" r="9" fill="#e27c6b" stroke="#fff" strokeWidth="1.5"/>
        <circle cx="510" cy="135" r="9" fill="#e27c6b" stroke="#fff" strokeWidth="1.5"/>
        <circle cx="610" cy="195" r="10" fill="#f3eee2" stroke="#e6c47e" strokeWidth="3"/>
        <circle cx="225" cy="250" r="4" fill="#fff"/>
      </g>
      <g fill="#fff" fontSize="10" fontFamily="DM Sans" opacity=".85">
        <text x="184" y="222">ATTACKER</text><text x="350" y="157">DEFENDER</text>
        <text x="589" y="174">KEEPER</text>
      </g>
      <g fill="none" stroke="#e6c47e" strokeWidth="1.5" opacity=".85">
        <circle cx="205" cy="242" r="22" strokeDasharray="3 5"/>
        <path d="M205 242 L225 250"/>
      </g>
    </svg>
    <div className="pitch-legend">
      <span><i className="dot attacker"/> Attacker</span>
      <span><i className="dot defender"/> Defender</span>
      <span><i className="dot keeper"/> Goalkeeper</span>
      <span className="legend-note">Synthetic demo positions — not extracted from footage</span>
    </div>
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
    <div className="qa-toolbar"><div><b>DATASET QA & TRAINING READINESS</b><small>Validate labels, missing frames, duplicate frames and review coverage.</small></div></div>
    <div className="qa-actions">
      <button onClick={() => run("synthetic")} disabled={!!busy}>{busy === "synthetic" ? "RUNNING…" : "RUN SYNTHETIC QA DEMO"}</button>
      <button onClick={() => run("job")} disabled={!!busy || !jobId}>{busy === "job" ? "RUNNING…" : "QA CURRENT JOB DATASET"}</button>
      <label className="qa-upload">QA YOLO ZIP<input type="file" accept=".zip" hidden
        onChange={e => e.target.files?.[0] && run("zip", e.target.files[0])} /></label>
      <button onClick={checkTraining} disabled={!!busy}>{busy === "training" ? "CHECKING…" : "CHECK TRAINING READINESS"}</button>
      {report && <button onClick={downloadReport}>DOWNLOAD QA REPORT</button>}
    </div>
    <small>Synthetic demo uses planted defects — not real footage. Job QA needs human-accepted detections first.</small>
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
    <div className="qa-toolbar"><div><b>TEAM + JERSEY HISTORY</b><small>Every team, every number — senior and youth kept separate. A number is a hint, never identity proof.</small></div></div>
    <div className="qa-actions">{["all","senior","youth"].map(l =>
      <button key={l} onClick={() => setLevel(l)} disabled={level === l}>{l.toUpperCase()}</button>)}</div>
    <div className="qa-classes">{rows.map(([team, from, to, num, lvl], i) =>
      <span key={i}>{team} · {from}{to && to !== from ? ` – ${to}` : ""} · {lvl}<strong>#{num}</strong></span>)}</div>
    <small>Identity hint API: GET /api/v1/identity/jersey-history · POST /api/v1/identity/jersey-hint — team aliases (Man Utd, Sporting Lisbon, Al-Nassr) supported. Not face recognition.</small>
  </div>;
}

export default function App() {
  const [goals, setGoals] = useState(demoGoals);
  const [selectedId, setSelectedId] = useState(1);
  const [query, setQuery] = useState("");
  const [clubFilter, setClubFilter] = useState("All teams");
  const [iconicOnly, setIconicOnly] = useState(false);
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
  const [page, setPage] = useState("home");
  const [showCount, setShowCount] = useState(100);
  const [siuuu, setSiuuu] = useState(false);
  const [scan, setScan] = useState({ status: "idle", t: 0 });
  const scanRef = useRef({ timer: 0, celebrated: false });
  function goPage(next) { setPage(next); setMobileMenu(false); setShowCount(100); window.scrollTo({ top: 0, behavior: "smooth" }); }
  const SCAN_PHASES = [
    ["APPROACH / RUN-UP", 0, g => `Observed: ${g.club} vs ${g.opponent}, minute ${g.minute}', ${g.competition}. Approach and body shape set up the ${String(g.type).toLowerCase()} finish.`],
    ["CONTACT / SHOT", 4, g => `Observed: ${g.type} contact (${g.goalType || g.situation})${g.assist ? `, assist by ${g.assist}` : ""}. Inferred: early contact can beat the keeper before he sets.`],
    ["BALL PATH", 8, g => `Inferred ball path from shot type and score state ${g.scoreAtGoal || "—"} — timeline reconstruction, not frame tracking inside YouTube.`],
    ["GOAL", 11, g => `Goal #${g.id} confirmed in archive. Result ${g.result || "—"}. ${g.whyIconic || ""}`],
    ["CELEBRATION / VERDICT", 13, g => g.whyHeIsBest || "Evidence first: observed facts above, inference labelled."],
  ];
  const scanPhase = [...SCAN_PHASES].reverse().find(([, at]) => scan.t >= at) || SCAN_PHASES[0];
  function stopScanTimer() { if (scanRef.current.timer) clearInterval(scanRef.current.timer); scanRef.current.timer = 0; }
  function playScan(from = null) {
    stopScanTimer();
    const start = from !== null ? from : (scan.status === "paused" ? scan.t : 0);
    if (start === 0) scanRef.current.celebrated = false;
    let t = start;
    setScan({ status: "running", t });
    scanRef.current.timer = setInterval(() => {
      t = Math.min(15, +(t + 0.1).toFixed(2));
      if (t >= 11 && !scanRef.current.celebrated) { scanRef.current.celebrated = true; setSiuuu(true); setTimeout(() => setSiuuu(false), 2600); }
      if (t >= 15) { stopScanTimer(); setScan({ status: "done", t: 15 }); }
      else setScan({ status: "running", t });
    }, 100);
  }
  function pauseScan() { stopScanTimer(); setScan(v => ({ status: "paused", t: v.t })); }
  function seekScan(t) { stopScanTimer(); if (t < 11) scanRef.current.celebrated = false; setScan({ status: "paused", t }); }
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
  const browserAiRef = useRef({ running: false, model: null, tracker: new SimpleTracker(), raf: 0, lastUi: 0, frames: 0, fpsAt: 0 });
  // Load the real per-goal 991 archive (public/cr7_goals_991.json)
  useEffect(() => {
    fetch("/cr7_goals_991.json").then(r => r.ok ? r.json() : []).then(rows => {
      if (!rows.length) return;
      const mapped = rows.map(r => ({
        id: r.goal_number, label: `Goal #${r.goal_number} vs ${r.opponent}`,
        date: r.date, season: r.season, club: r.team, opponent: r.opponent,
        competition: r.competition, minute: r.minute, type: r.body_part,
        goalType: r.goal_type, assist: r.assist, shirt: r.shirt_number,
        scoreAtGoal: r.score_at_goal, result: r.result, videoUrl: r.video_url,
        iconic: !!r.iconic, iconicRank: r.iconic_rank, whyIconic: r.iconic_reason || "",
        intelligence: r.intelligence || null, whyHeIsBest: r.why_he_is_best || r.intelligence?.why_he_is_best || "",
        situation: r.goal_type,
        summary: `${r.team} vs ${r.opponent} · ${r.competition} · ${r.date} · minute ${r.minute}' · ${r.body_part} (${r.goal_type}). Source-checked, review pending.`,
        observed: r.intelligence?.observed || [`${r.body_part} finish, ${r.goal_type}, minute ${r.minute}'.`, `Score at goal ${r.score_at_goal || "—"}, final result ${r.result}.`, r.assist ? `Assist: ${r.assist}.` : "No assist recorded."],
        inferred: r.intelligence?.inferred || ["Why this shot is an inference from shot type/position only — never a claim about Ronaldo's private thoughts."],
        science: [["Shot type", `${r.body_part} · ${r.goal_type}`], ["Evidence policy", "Observed = dataset/footage. Inferred = labelled interpretation."]],
        metrics: { angle: "Not measured", distance: "Not measured", pressure: "Not measured", confidence: "Source-checked" },
        isDemo: false
      }));
      setGoals(mapped); setSelectedId(991);
    }).catch(() => {});
  }, []);
  async function loadStockDemo() {
    stopBrowserAi();
    const d = await (await fetch("/demo-stock-detections.json")).json();
    setStockDetections(d.detections);
    setVideoUrl("/demo-stock.mp4"); setVideoName(d.clip); setVideoFile(null);
    setNotice("Stock demo loaded with precomputed detections — overlay boxes sync to playback time.");
  }
  function stopBrowserAi(clear = true) {
    const s = browserAiRef.current;
    s.running = false;
    if (s.raf) cancelAnimationFrame(s.raf);
    s.tracker.reset();
    if (clear && canvasRef.current) {
      const c = canvasRef.current;
      c.getContext("2d").clearRect(0, 0, c.width, c.height);
    }
    setBrowserAi({ status: "idle", count: 0, fps: 0 });
  }
  async function toggleBrowserAi() {
    const s = browserAiRef.current;
    if (s.running) { stopBrowserAi(); return; }
    if (!videoRef.current) { setNotice("Load a video or the stock demo first, then start LIVE BOX AI."); return; }
    setBrowserAi({ status: "loading", count: 0, fps: 0 });
    try {
      if (!s.model) s.model = await loadBrowserDetector();
    } catch (e) {
      setBrowserAi({ status: "error", count: 0, fps: 0 });
      setNotice(`Browser AI model failed to load: ${e.message}. Check internet and retry.`);
      return;
    }
    s.running = true; s.tracker.reset(); s.frames = 0; s.fpsAt = performance.now();
    setBrowserAi({ status: "running", count: 0, fps: 0 });
    setNotice("LIVE BOX AI running in your browser — person/ball boxes per frame. General COCO model, not CR7 identity.");
    const step = async () => {
      if (!s.running) return;
      const v = videoRef.current, cv = canvasRef.current;
      if (v && cv && v.readyState >= 2 && !v.ended) {
        try {
          const raw = await s.model.detect(v, 20, 0.35);
          if (!s.running) return;
          const dets = s.tracker.update(filterDetections(raw));
          drawDetections(cv, v, dets);
          s.frames++;
          const now = performance.now();
          if (now - s.lastUi > 500) {
            const fps = Math.round(s.frames * 1000 / Math.max(1, now - s.fpsAt));
            s.frames = 0; s.fpsAt = now; s.lastUi = now;
            setBrowserAi({ status: "running", count: dets.length, fps });
          }
        } catch { /* transient frame error: keep looping */ }
      }
      if (!s.running) return;
      if (v && "requestVideoFrameCallback" in v && !v.paused) v.requestVideoFrameCallback(() => { s.raf = requestAnimationFrame(step); });
      else s.raf = requestAnimationFrame(step);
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
  const loadedCount = goals.filter(g => !g.isDemo).length;
  useEffect(() => { stopScanTimer(); scanRef.current.celebrated = false; setScan({ status: "idle", t: 0 }); }, [selectedId]);
  const filteredGoals = useMemo(() => goals.filter(g => {
    const text = `${g.id} ${g.label} ${g.club} ${g.opponent} ${g.competition} ${g.date} ${g.season}`.toLowerCase();
    return text.includes(query.toLowerCase()) &&
      (clubFilter === "All teams" || g.club === clubFilter) &&
      (!(iconicOnly || page === "iconic") || g.iconic);
  }).sort((a, b) => (iconicOnly || page === "iconic") ? (a.iconicRank || 999) - (b.iconicRank || 999) : 0), [goals, query, clubFilter, iconicOnly, page]);

  useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);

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
          minute: row.minute || "—",
          type: row.type || "Unknown",
          situation: "Imported record",
          summary: "Imported metadata. Video analysis has not yet been performed.",
          observed: ["Metadata imported. No visual evidence has been analyzed yet."],
          inferred: ["No decision inference is available until relevant footage is processed."],
          science: [["Analysis pending", "Scientific analysis will appear when validated video measurements are available."]],
          metrics: { angle: "Not measured", distance: "Not measured", pressure: "Not measured", confidence: "Not analyzed" },
          isDemo: false
        };
      });
      if (rows.length) {
        setGoals(rows);
        setSelectedId(rows[0].id);
        setNotice(`${rows.length} records imported. Metadata only — no AI video analysis has run.`);
      }
    };
    reader.readAsText(file);
  }

  function loadVideo(file) {
    if (!file) return;
    stopBrowserAi();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setVideoName(file.name);
    setVideoFile(file);
    setAnalysisState("idle");
    setAnalysisResult(null);
    setCalibrationPoints([]);
    setAnnotations([]);
    setIsPlaying(false);
    setNotice("Video loaded. Select RUN ANALYSIS to send it to your local backend for frame extraction.");
  }

  async function runBackendAnalysis() {
    if (!videoFile) return;
    setAnalysisState("uploading");
    setAnalysisResult(null);
    setCalibrationPoints([]);
    setAnnotations([]);
    setNotice("Uploading video to the local analysis API…");
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const form = new FormData();
      form.append("file", videoFile);
      const response = await fetch(`${apiBase}/api/v1/analyze`, { method: "POST", body: form });
      if (!response.ok) throw new Error((await response.json()).detail || `API error ${response.status}`);
      const { job_id } = await response.json();
      setAnalysisState("processing");
      setNotice(`Analysis job created: ${job_id.slice(0, 8)}. Extracting evidence frames…`);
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
      setNotice("The job is still processing. You can keep this page open and check the backend job endpoint.");
    } catch (error) {
      setAnalysisState("error");
      setNotice(`Backend connection failed: ${error.message}. Start the FastAPI server on localhost:8000.`);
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
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav">
        {navItems.map(([label, id]) => <button key={id} onClick={() => goPage(id)} className={page === id ? "selected" : ""}>
          {id === "home" ? <ChartNoAxesCombined/> : id === "lab" ? <ScanEye/> : id === "archive" ? <Database/> : id === "iconic" ? <Sparkles/> : id === "qa" ? <ShieldCheck/> : id === "jersey" ? <Layers3/> : <Video/>}
          {label}{page === id && <span className="nav-pip"/>}
        </button>)}
      </nav>
      <div className="side-label archive-label">ARCHIVE</div>
      <div className="archive-mini">
        <div className="mini-badge"><Target size={16}/></div>
        <div><strong>991 Goal Project</strong><small>Career visual archive</small></div>
      </div>
      <div className="sidebar-bottom">
        <div className="status-card"><span className="status-dot"/><div><b>Prototype mode</b><small>Analysis engine not connected</small></div></div>
        <div className="sidebar-foot">INDEPENDENT FOOTBALL SCIENCE PROJECT<br/>NOT AFFILIATED WITH CR7</div>
      </div>
    </aside>

    <main className="main-content" id="top">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobileMenu(v => !v)}><Menu size={20}/></button>
        <div className="breadcrumb">CR7 INTELLIGENCE <span>/</span> <b>{(navItems.find(n => n[1] === page) || navItems[0])[0].toUpperCase()}</b></div>
        <div className="top-actions">
          <span className="system-status"><i/> SYSTEM CONCEPT</span>
          <button className="avatar">CR</button>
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
          <div className="eyebrow"><span className="eyebrow-line"/> THE SCIENCE BEHIND THE GOAL</div>
          <h1>THE MIND<br/><em>BEHIND THE</em><br/>GOAL<span>.</span></h1>
          <p>Explore the movement, space and science behind every finish. A visual football intelligence experience inspired by an extraordinary career.</p>
          <div className="welcome-actions">
            <button onClick={() => goPage("lab")} className="gold-button">ENTER GOAL LAB <ArrowUpRight size={15}/></button>
            <button onClick={() => goPage("iconic")} className="gold-button iconic-home-button">★ ICONIC 60 <ArrowUpRight size={15}/></button><span className="project-note"><Sparkles size={14}/> 991 GOAL AMBITION</span>
          </div>
        </div>
        <div className="hero-art">
          <img className="hero-photo" src="https://commons.wikimedia.org/wiki/Special:FilePath/Cristiano_Ronaldo_with_Al_Nassr,_19_September_2023_-_23.jpg?width=1400" alt="Cristiano Ronaldo in Al Nassr kit" loading="eager" />
          <span className="photo-credit">Photo: Mahdi Marizad / Fars Media Corporation, CC BY 4.0, via Wikimedia Commons</span>
          <div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/>
          <div className="hero-seven">7</div>
          <div className="hero-caption"><span>THE LEGACY</span><b>2002 — PRESENT</b></div>
          <div className="hero-chip"><CrownIcon/> <span>BUILT ON<br/><b>EXCELLENCE</b></span></div>
        </div>
        <div className="welcome-bottom"><span>01 — VISUAL FOOTBALL ANALYSIS</span><span>INDEPENDENT FAN-MADE CONCEPT</span></div>
      </section>

      <section className="overview-strip">
        <div><span>PROJECT TARGET</span><strong>991</strong><small>goals to explore</small></div>
        <div><span>RECORDS LOADED</span><strong>{loadedCount}</strong><small>per-goal records, review pending</small></div>
        <div><span>VIDEO SOURCE</span><strong>{videoUrl ? "01" : "—"}</strong><small>{videoUrl ? "local video loaded" : "awaiting footage"}</small></div>
        <div><span>ANALYSIS ENGINE</span><strong className={analysisResult?.status === "calibrated" || analysisResult?.status === "detection_complete" ? "ready" : "pending"}>{analysisResult?.status ? analysisResult.status.toUpperCase() : "READY"}</strong><small>local CV backend</small></div>
      </section>

      </>}
      {(page === "lab") && <><section className="content-section" id="goal-lab">
        <SectionTitle eyebrow="02 / INTERACTIVE WORKSPACE" title="THE GOAL LAB" detail="A synchronized workspace concept: original footage on one side, evidence-led visual reconstruction on the other."/>
        <div className="goal-toolbar">
          <div className="goal-select-wrap">
            <span className="field-label">SELECT GOAL</span>
            <select value={selectedId} onChange={e => setSelectedId(e.target.value)}>
              {goals.map(g => <option key={g.id} value={g.id}>#{g.id} — {g.label}</option>)}
            </select>
          </div>
          <div className="goal-meta">{selected.iconic && <span>★ ICONIC #{selected.iconicRank}</span>}<span>{selected.club}</span><i/> <span>{selected.competition}</span><i/> <span>{selected.season}</span></div>
          <label className="upload-button"><Upload size={14}/> LOAD VIDEO<input ref={fileRef} type="file" accept="video/*" hidden onChange={e => loadVideo(e.target.files?.[0])}/></label>
        </div>

        <div className="analysis-grid">
          <div className="video-panel">
            <div className="panel-topline"><div><Video size={15}/> <span>ORIGINAL FOOTAGE</span></div><span className="panel-index">01 / VIDEO</span></div>
            <div className="video-stage">
              {videoUrl ? <div className="live-stage"><video ref={videoRef} src={videoUrl} controls onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} onTimeUpdate={e => setCurrentTime(e.currentTarget.currentTime)} /><canvas ref={canvasRef} className="live-overlay"/></div> :
                selected.videoUrl ? <div className="scan-stage">
                  <iframe className="goal-embed" src={youtubeEmbed(selected.videoUrl)} title={`Goal #${selected.id} video`} allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowFullScreen />
                  <div className={`scan-hud ${scan.status}`} aria-hidden="true">
                    <span className="scan-corner tl"/><span className="scan-corner tr"/><span className="scan-corner bl"/><span className="scan-corner br"/>
                    {scan.status !== "idle" && <span className="scan-line" style={{ top: `${8 + (scan.t / 15) * 80}%` }}/>}
                    <span className="scan-chip">{scan.status === "running" ? "● AI SCANNING" : scan.status === "done" ? "✓ SCAN COMPLETE" : "AI SCAN READY"} · {scanPhase[0]}</span>
                    <span className="scan-progress"><i style={{ width: `${(scan.t / 15) * 100}%` }}/></span>
                  </div>
                </div> :
                <div className="video-empty">
                  <div className="play-emblem"><Play size={25} fill="currentColor"/></div>
                  <b>YOUR VIDEO, YOUR ANALYSIS</b>
                  <p>Load a video file you have permission to use.<br/>This prototype plays local footage in your browser.</p>
                  <button onClick={() => fileRef.current?.click()}><Plus size={14}/> ADD VIDEO</button>
                  <span className="video-disclaimer">No footage is bundled with this demo.</span>
                </div>}
            </div>
            <div className="video-caption">
              <div><strong>{videoName || "No video selected"}</strong><small>{videoUrl ? "Local browser playback" : "Waiting for a video source"}</small></div>
              {videoUrl && <button onClick={() => {stopBrowserAi();setVideoUrl("");setVideoName("");setVideoFile(null);setAnalysisState("idle");setAnalysisResult(null);setIsPlaying(false);}}>REMOVE</button>}
            </div>
            <div className="live-insights">
              {selected.iconic && <div className="iconic-banner">★ ICONIC #{selected.iconicRank} — {selected.whyIconic}</div>}
              <div className="scan-controls">
                {scan.status === "running"
                  ? <button onClick={pauseScan}>❚❚ PAUSE SCAN</button>
                  : <button onClick={() => playScan()}>{scan.status === "paused" ? "▶ RESUME SCAN" : scan.status === "done" ? "↻ REPLAY SCAN" : "▶ PLAY SCAN"}</button>}
                <span>{scanPhase[0]} · {scan.t.toFixed(1)}s / 15s</span>
              </div>
              <div className="scan-steps">{SCAN_PHASES.map(([label, at]) =>
                <button key={label} className={scanPhase[0] === label ? "active" : ""} onClick={() => seekScan(at)}>{label}</button>)}</div>
              <p className="scan-phase-text"><em>{scanPhase[0]}</em> {scanPhase[2](selected)}</p>
              <small className="scan-honest">Synced AI intelligence timeline over the goal video — no detection boxes inside YouTube (YouTube does not allow frame access). Live box AI works on local / stock demo video below.</small>
              <b>LIVE INTELLIGENCE · t={currentTime.toFixed(1)}s</b>
              {insightsAt(selected, currentTime, liveDetections).map((x, i) => <span key={i}><em>{x.kind.toUpperCase()}</em> {x.text}</span>)}
              <button onClick={loadStockDemo}>LOAD STOCK DEMO (OVERLAY PROOF)</button>
              {selected.videoUrl && <a href={selected.videoUrl} target="_blank" rel="noreferrer">OPEN GOAL #{selected.id} VIDEO LINK</a>}
              {selected.whyHeIsBest && <div className="why-best"><b>WHY HE IS THE BEST</b><p>{selected.whyHeIsBest}</p></div>}
              <button className="siuuu-button" onClick={() => { setSiuuu(false); requestAnimationFrame(() => setSiuuu(true)); setTimeout(() => setSiuuu(false), 2600); }}>SIUUU! CELEBRATE</button>
              {siuuu && <div className="siuuu-pop" aria-live="polite">SIUUU!</div>}
            </div>
            <div className="video-tools">
              <span><Clock3 size={13}/> FRAME REVIEW</span><span><Layers3 size={13}/> SOURCE VIDEO</span><span><ShieldCheck size={13}/> RIGHTS-AWARE</span>
            </div>
            <div className="backend-run-row browser-ai-row">
              <button className="run-analysis-button live-box-button" onClick={toggleBrowserAi} disabled={browserAi.status === "loading"}>
                <ScanEye size={14}/>{browserAi.status === "loading" ? "LOADING AI MODEL…" : browserAi.status === "running" ? "STOP LIVE BOX AI" : "▶ LIVE BOX AI (BROWSER)"}
              </button>
              <span className="backend-state">{browserAi.status === "running" ? `LIVE · ${browserAi.count} BOX(ES) · ~${browserAi.fps} FPS` : browserAi.status === "error" ? "MODEL LOAD FAILED — RETRY" : videoUrl ? "PERSON / BALL BOXES ON THIS VIDEO" : "LOAD VIDEO OR STOCK DEMO FIRST"}</span>
            </div>
            <p className="browser-ai-note">Browser AI · TensorFlow.js COCO-SSD general model running on your device — person/ball boxes with track # and confidence, no upload. Not football-trained, not CR7 identity; distant broadcast players/ball may be missed. YouTube goals keep the AI scan timeline (no boxes inside YouTube).</p>
            {videoUrl && <div className="backend-run-row">
              <button className="run-analysis-button" onClick={runBackendAnalysis} disabled={analysisState === "uploading" || analysisState === "processing"}>
                <ScanEye size={14}/>{analysisState === "uploading" ? "UPLOADING…" : analysisState === "processing" ? "PROCESSING…" : "RUN ANALYSIS (BACKEND)"}
              </button>
              <span className="backend-state">{analysisState === "idle" ? "LOCAL API REQUIRED" : analysisState.toUpperCase()}</span>
            </div>}
            {analysisResult?.result && <div className="backend-result">
              <b>COMPUTER-VISION OUTPUT</b>
              <span>{analysisResult.result.sampled_frames ?? 0} evidence frames · {analysisResult.result.frames_per_second ?? 0} FPS sampling</span>
              <span>{analysisResult.result.detections?.length ?? 0} detections · {analysisResult.result.tracked_object_count ?? 0} tracked IDs · {analysisResult.result.detection_status || "detector not configured"}</span>
              <small>{analysisResult.result.detection_note || "No detection note available."}</small>
              {analysisResult.result.frame_manifest?.length > 0 && <>
                <b className="calibration-heading">CAMERA CALIBRATION</b>
                <small>Open the first evidence frame below. Click the four visible pitch corners in order: near-left, near-right, far-right, far-left. Use one fixed camera view without a cut.</small>
                <img
                  className="calibration-frame"
                  src={`${import.meta.env.VITE_API_URL || "http://localhost:8000"}/api/v1/jobs/${analysisResult.job_id}/frames/${analysisResult.result.frame_manifest[0].filename}`}
                  alt="First extracted evidence frame; click four pitch corners to calibrate"
                  onClick={addCalibrationPoint}
                />
                <div className="calibration-controls">
                  <span>{calibrationPoints.length}/4 corners selected</span>
                  <button onClick={() => setCalibrationPoints([])}>RESET</button>
                  <button disabled={calibrationPoints.length !== 4 || calibrationBusy} onClick={submitPitchCalibration}>{calibrationBusy ? "CALIBRATING…" : "CALIBRATE PITCH"}</button>
                </div>
                {calibrationPoints.length > 0 && <small>Selected image points: {calibrationPoints.map(pt => `(${pt.join(", ")})`).join(" · ")}</small>}
                <small>Calibration assumes a planar pitch and is valid only for this camera view. Recalibrate after camera cuts. It does not calculate shot angle, xG, or biomechanics.</small>
              </>}
            </div>}
            {analysisResult?.job_id && (analysisResult.result?.detections?.length > 0) && <div className="detection-review-panel">
              <div className="event-heading"><div><b>DETECTION REVIEW WORKBENCH</b><small>Human review layer — original AI output remains unchanged</small></div><span>{detectionReviews.length}/{analysisResult.result.detections.length} REVIEWED</span></div>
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
                  <div className="review-current"><span>AI LABEL: <b>{d.class}</b></span><span>CONFIDENCE: <b>{Math.round((d.confidence || 0) * 100)}%</b></span><span>TRACK: <b>{d.track_id ?? "—"}</b></span><span>FRAME: <b>{d.frame}</b></span></div>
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
              <div className="review-action-row"><button className="review-save" disabled={reviewBusy} onClick={saveDetectionReview}>{reviewBusy ? "SAVING REVIEW…" : "SAVE HUMAN REVIEW"}</button><button className="dataset-export" disabled={exportBusy || detectionReviews.length === 0} onClick={exportReviewedDataset}>{exportBusy ? "EXPORTING…" : "EXPORT REVIEWED YOLO DATASET"}</button></div>
              <small className="event-disclaimer">The visual editor lets you draw a corrected box. Export includes human-accepted detections only, with normalized YOLO labels and a provenance manifest. It does not train a model.</small>
            </div>}
            {analysisResult?.job_id && <div className="event-timeline">
              <div className="event-heading"><div><b>GOAL EVENT TIMELINE</b><small>Manual, timestamped evidence notes for this analysis job</small></div><span>{annotations.length} EVENTS</span></div>
              <div className="event-editor">
                <select value={eventType} onChange={e => setEventType(e.target.value)}>
                  { ["Build-up", "Run", "Pass", "Cross", "Shot", "Save", "Goal", "Defensive action", "Set piece", "Other"].map(type => <option key={type}>{type}</option>) }
                </select>
                <input value={eventNote} onChange={e => setEventNote(e.target.value)} maxLength={1000} placeholder="Optional observation / evidence note" />
                <button disabled={annotationBusy || !videoUrl} onClick={saveAnnotation}>{annotationBusy ? "SAVING…" : "ADD AT CURRENT TIME"}</button>
              </div>
              {annotations.length ? <div className="event-list">{annotations.map(item => <div className="event-item" key={item.id}>
                <button className="event-jump" onClick={() => jumpToEvent(item.timestamp_seconds)}><Clock3 size={13}/>{formatTime(item.timestamp_seconds)}</button>
                <div><b>{item.event_type}</b><small>{item.note || "No note added"}</small></div>
                <button className="event-delete" aria-label="Delete event" onClick={() => removeAnnotation(item.id)}>×</button>
              </div>)}</div> : <p className="event-empty">No events annotated yet. Play or seek the video, pause at a moment, then add an event.</p>}
              <small className="event-disclaimer">Annotations are human-entered labels, not automatic AI event detections. They are stored with this analysis job in the local SQLite database.</small>
            </div>}
          </div>

          <div className="vision-panel">
            <div className="panel-topline"><div><ScanEye size={15}/> <span>AI VISUAL RECONSTRUCTION</span></div><span className="panel-index">02 / VISION</span></div>
            <PitchMap activeGoal={selected}/>
            <div className="vision-status"><span className="status-dot amber"/> <b>{analysisResult?.result?.camera_calibration?.status === "calibrated" ? "CALIBRATION SAVED" : analysisResult?.result?.detection_status === "tracked" ? "DETECTIONS AVAILABLE" : "ILLUSTRATIVE MODE"}</b><span>{analysisResult?.result?.camera_calibration?.status === "calibrated" ? "Pitch mapping calculated; review evidence" : analysisResult?.result?.detection_note || "Pitch visualization remains illustrative until calibration"}</span></div>
          </div>
        </div>

        {notice && <div className="notice"><CircleHelp size={15}/>{notice}<button onClick={() => setNotice("")}><X size={14}/></button></div>}

        <div className="goal-detail-head">
          <div><div className="eyebrow">SELECTED ANALYSIS</div><h3>{selected.label}</h3><p>{selected.summary}</p></div>
          <span className="demo-badge">{selected.isDemo === false ? "METADATA IMPORTED" : "SYNTHETIC DEMO"}</span>
        </div>

        <div className="metrics-grid">
          <Metric icon={Crosshair} label="SHOT ANGLE" value={selected.metrics.angle} note="Requires calibrated view"/>
          <Metric icon={Activity} label="DISTANCE" value={selected.metrics.distance} note="Requires pitch geometry"/>
          <Metric icon={Gauge} label="DEFENSIVE PRESSURE" value={selected.metrics.pressure} note="Illustrative classification"/>
          <Metric icon={ShieldCheck} label="ANALYSIS STATUS" value={selected.metrics.confidence} note="No model inference run"/>
        </div>
      </section>

      </>}
      {page === "qa" && <section className="content-section" id="dataset-qa">
        <SectionTitle eyebrow="PHASE 1 / DATASET QA" title="DATASET QA DASHBOARD" detail="Validate image/label pairs, duplicates, class distribution, reviewer coverage and leakage-safe splits before any training."/>
        <DatasetQaPanel jobId={analysisResult?.job_id} />
      </section>}
      {page === "jersey" && <section className="content-section" id="jersey-history">
        <SectionTitle eyebrow="IDENTITY HINT / V8" title="TEAM + JERSEY HISTORY" detail="Ronaldo was not always #7. Club + season + number together suggest a human-confirmed tag — never automatic identity proof."/>
        <JerseyHistoryPanel />
      </section>}

      {page === "videos" && <section className="content-section" id="official-sources">
        <SectionTitle eyebrow="END-TO-END / OFFICIAL SOURCES" title="OFFICIAL VIDEO LIBRARY" detail="Official publisher collections only. A collection video is not proof of an individual goal timestamp — verify match, team, season and shirt number before linking a clip to a goal record."/>
        <div className="qa-toolbar"><div><b>LIVE FRAME AI</b><small>Local video preview samples a frame to POST /api/v1/live/analyze-frame — person/ball detections with boxes, jersey OCR attempt when tesseract is installed. Frame-by-frame inference, not tracking, not identity proof.</small></div></div>
        <div className="archive-table">
          <div className="archive-head"><span>PUBLISHER</span><span>TITLE</span><span>KIND</span><span>SCOPE</span><span>LINK</span><span></span></div>
          <a className="archive-row" href="https://www.youtube.com/watch?v=PrSqDhIYE2Y" target="_blank" rel="noreferrer"><b>UEFA</b><span>1 HOUR Of Cristiano Ronaldo Goals!</span><span>Career collection</span><span>Selected UEFA club and Portugal goals</span><span className="row-status">YOUTUBE <ArrowUpRight size={12}/></span><span/></a>
          <a className="archive-row" href="https://www.youtube.com/watch?v=OW1P7cuxW6A" target="_blank" rel="noreferrer"><b>Manchester United</b><span>Cristiano Ronaldo: All The Goals 2007/08</span><span>Season collection</span><span>Every Ronaldo goal, 2007/08 season</span><span className="row-status">YOUTUBE <ArrowUpRight size={12}/></span><span/></a>
        </div>
      </section>}
      {page === "lab" && <section className="content-section science-section" id="science">
        <SectionTitle eyebrow="03 / EVIDENCE & INTERPRETATION" title="READ THE MOMENT" detail="Keep what is visible separate from what a model estimates or infers. This is essential for credible sports science."/>
        <div className="insight-layout">
          <div className="insight-main">
            <div className="tab-bar">
              <button className={activeTab === "observed" ? "active" : ""} onClick={() => setActiveTab("observed")}><Eye size={14}/> OBSERVED</button>
              <button className={activeTab === "inferred" ? "active" : ""} onClick={() => setActiveTab("inferred")}><BrainCircuit size={14}/> POSSIBLE DECISIONS</button>
              <button className={activeTab === "science" ? "active" : ""} onClick={() => setActiveTab("science")}><Activity size={14}/> SCIENCE</button>
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={activeTab + selected.id} className="insight-content" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}}>
                {activeTab === "observed" && <>
                  <div className="insight-kicker"><span className="evidence-mark"/> WHAT THE FOOTAGE SHOWS</div>
                  {selected.observed.map((t,i) => <div className="insight-row" key={i}><span>0{i+1}</span><p>{t}</p><Check size={15}/></div>)}
                </>}
                {activeTab === "inferred" && <>
                  <div className="insight-kicker"><span className="inference-mark"/> PLAUSIBLE, NOT KNOWN THOUGHTS</div>
                  {selected.inferred.map((t,i) => <div className="insight-row" key={i}><span>0{i+1}</span><p>{t}</p><Sparkles size={15}/></div>)}
                </>}
                {activeTab === "science" && <>
                  <div className="insight-kicker"><span className="science-mark"/> FOOTBALL SCIENCE EXPLAINER</div>
                  {selected.science.map(([title,desc],i) => <div className="science-row" key={i}><div><b>{title}</b><p>{desc}</p></div><ArrowUpRight size={15}/></div>)}
                </>}
              </motion.div>
            </AnimatePresence>
          </div>
          <aside className="confidence-card">
            <div className="confidence-icon"><BrainCircuit size={20}/></div>
            <div className="eyebrow">INTERPRETATION POLICY</div>
            <h3>Evidence first.<br/><em>Assumptions labelled.</em></h3>
            <p>We cannot access a player's private thoughts. The system should explain observable cues and clearly label any possible decision as an inference.</p>
            <div className="confidence-legend"><span><i className="evidence-mark"/> Observed evidence</span><span><i className="inference-mark"/> Model inference</span><span><i className="science-mark"/> Scientific context</span></div>
          </aside>
        </div>
      </section>}
      {(page === "archive" || page === "iconic") && <section className="content-section" id="archive">
        <SectionTitle eyebrow={page === "iconic" ? "ICONIC 60" : "04 / CAREER ARCHIVE"} title={page === "iconic" ? "★ ICONIC 60" : "991 STORIES. ONE LEGACY."} detail="Build a searchable archive from verified goal records. Imported CSV data is shown as metadata until video analysis is completed."/>
        {page === "iconic" && <figure className="iconic-hero-photo">
          <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Cristiano_Ronaldo_with_Al_Nassr,_19_September_2023_-_26.jpg?width=900" alt="Cristiano Ronaldo dribbling for Al Nassr" loading="lazy" />
          <figcaption>Photo: Mehdi Marizad / Fars Media Corporation, CC BY 4.0, via Wikimedia Commons</figcaption>
        </figure>}
        {page === "iconic" && <div className="iconic-grid">
          {goals.filter(g => g.iconic).sort((a, b) => a.iconicRank - b.iconicRank).slice(0, 10).map(g =>
            <button key={g.id} className="iconic-card" onClick={() => { setSelectedId(g.id); goPage("lab"); }}>
              <img className="iconic-card-photo" src="https://commons.wikimedia.org/wiki/Special:FilePath/Cristiano_Ronaldo_with_Al_Nassr,_19_September_2023_-_26.jpg?width=900" alt="" loading="lazy" /><b>★ #{g.iconicRank}</b><span>Goal #{g.id} vs {g.opponent}</span><small>{g.club} · {g.date} · {g.type}</small><small>{g.whyIconic}</small>
            </button>)}
        </div>}
        <div className="archive-toolbar">
          <div className="search-field"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search opponent, team or competition"/></div>
          <div className="filter-field"><Filter size={15}/><select value={clubFilter} onChange={e => setClubFilter(e.target.value)}>{clubs.map(c => <option key={c}>{c}</option>)}</select><ChevronDown size={14}/></div>
          <label className="import-csv"><Download size={14}/> IMPORT CSV<input type="file" accept=".csv" hidden onChange={e => importCsv(e.target.files?.[0])}/></label>
          <button className="import-csv" onClick={seedArchive}>SEED AGGREGATE ARCHIVE</button>
          <button className="import-csv" aria-pressed={iconicOnly} style={iconicOnly ? {background:"rgba(216,182,117,.18)"} : {}} onClick={() => setIconicOnly(v => !v)}>★ ICONIC 60</button>
        </div>
        <div className="archive-table">
          <div className="archive-head"><span>GOAL ID</span><span>DATE</span><span>TEAM</span><span>OPPONENT</span><span>TYPE</span><span>STATUS</span></div>
          {filteredGoals.slice(0, showCount).map(g => <button className={`archive-row ${String(g.id) === String(selectedId) ? "current" : ""}`} key={g.id} onClick={() => {setSelectedId(g.id); goPage("lab");}}>
            <b>#{g.id}</b><span>{g.date}</span><span>{g.club}</span><span>{g.opponent}</span><span>{g.type}</span><span className="row-status">{g.iconic ? `★ ICONIC #${g.iconicRank}` : g.isDemo === false ? "METADATA" : "DEMO"} <ArrowUpRight size={12}/></span>
          </button>)}
          {!filteredGoals.length && <div className="empty-state">No matching records. Import a CSV to populate the archive.</div>}
        </div>
        <div className="archive-foot"><span>SHOWING {Math.min(showCount, filteredGoals.length)} OF {filteredGoals.length} RECORDS</span>{showCount < filteredGoals.length && <button className="import-csv" onClick={() => setShowCount(c => c + 100)}>SHOW MORE</button>}<span>{seedStatus || "PROJECT TARGET: 991 GOALS"}</span></div>
        <small>Archive: 991 per-goal records, source-checked / review pending (messivsronaldo.app cross-checked vs Wikipedia). Video link per goal as listed by source; may not be official channel. Opta counts 990 (Al Faisaly dispute).</small>
        <small>Jersey context: Ronaldo was not always #7 — Sporting CP 28 · Real Madrid 2009-10 #9, then 7 · Portugal early 17, then 7 · Man Utd / Juventus / Al Nassr 7. Use club + season + number to suggest a human-confirmed track tag (GET /api/v1/jersey-context). Not face recognition, not automatic identity proof.</small>
      </section>}
      {page === "home" && <section className="content-section season-section">
        <SectionTitle eyebrow="05 / CAREER PATTERNS" title="THE LONG VIEW" detail="A chart component preview. Replace the sample values with a verified, sourced dataset before publication."/>
        <div className="chart-card">
          <div className="chart-heading"><div><span className="eyebrow">SEASONAL SCORING</span><h3>CAREER GOAL TIMELINE</h3></div><span className="chart-tag">SAMPLE DATA</span></div>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={trend}>
              <defs><linearGradient id="areaGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d8b675" stopOpacity={.3}/><stop offset="100%" stopColor="#d8b675" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid stroke="#292c31" vertical={false}/>
              <XAxis dataKey="season" tick={{fill:"#777",fontSize:10}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fill:"#777",fontSize:10}} axisLine={false} tickLine={false}/>
              <Tooltip contentStyle={{background:"#15171b",border:"1px solid #34373d",borderRadius:8,color:"#eee"}}/>
              <Area dataKey="goals" type="monotone" stroke="#d8b675" strokeWidth={2.5} fill="url(#areaGold)"/>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>}

      <footer className="footer">
        <div className="footer-brand"><span>7</span><b>CR7 INTELLIGENCE</b></div>
        <p>An independent fan-made football science concept. Not affiliated with Cristiano Ronaldo or his representatives.</p>
        <span>DESIGNED TO EXPLORE THE GAME.</span>
      </footer>
    </main>
  </div>;
}

function CrownIcon() {
  return <span className="crown-mini">♛</span>;
}
