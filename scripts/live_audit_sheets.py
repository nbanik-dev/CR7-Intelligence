#!/usr/bin/env python3
"""Generate labeled 1fps frame sheets around calibrated goal_time for live-vs-replay audit.
Usage: live_audit_sheets.py START END OUTDIR [BEFORE AFTER]
Sheet per goal: frames goal-BEFORE .. goal+AFTER (1fps), each labeled absolute sec,
red border on segment-start frame (goal-6) and goal frame. Skips existing sheets.
Downloads worst mp4 section per goal via yt-dlp; failures logged to OUTDIR/failures.txt
"""
import re, sys, os, subprocess, pathlib
start, end, outdir = int(sys.argv[1]), int(sys.argv[2]), pathlib.Path(sys.argv[3])
before = int(sys.argv[4]) if len(sys.argv) > 4 else 8
after = int(sys.argv[5]) if len(sys.argv) > 5 else 6
outdir.mkdir(parents=True, exist_ok=True)
repo = pathlib.Path.home() / "workspace/cr7-intelligence-repo"
cal = {}
for m in re.finditer(r'(\d+):\["([^"]+)",([\d.]+),([\d.]+)\]', (repo/"src/calibrationData.js").read_text()):
    cal[int(m.group(1))] = (m.group(2), float(m.group(3)), float(m.group(4)))
# #991 live goal override in liveAnalysis.js
cal[991] = (cal[991][0], cal[991][1], 1072.5)
YT = str(pathlib.Path.home()/"workspace/tools/yt-dlp/.venv/bin/yt-dlp")
CONF = str(pathlib.Path.home()/"workspace/tools/yt-dlp/yt-dlp.conf")
fails = []
for g in range(start, end+1):
    sheet = outdir / f"goal-{g:04d}.jpg"
    if sheet.exists() and sheet.stat().st_size > 10000:
        continue
    vid, src_t, goal_t = cal[g]
    a, b = max(0, int(goal_t)-before), int(goal_t)+after+1
    tmp = outdir / f".tmp-{g}.mp4"
    r = subprocess.run([YT, "--config-location", CONF, "-f", "worst[ext=mp4]/worst",
                        "--download-sections", f"*{a}-{b}", "--force-overwrites",
                        "-o", str(tmp), f"https://www.youtube.com/watch?v={vid}"],
                       capture_output=True, text=True, timeout=300)
    if not tmp.exists() or tmp.stat().st_size < 10000:
        fails.append(f"{g} {vid} {a}-{b} {(r.stderr or r.stdout)[-300:]}")
        print("FAIL", g, flush=True); continue
    n = b - a
    # tile 5 cols; label absolute second; drawtext per frame via t
    vf = (f"fps=1,scale=384:216,"
          f"drawtext=text='g{g} %{{eif\\:{a}+t\\:d}}s':x=6:y=6:fontsize=30:fontcolor=yellow:box=1:boxcolor=black@0.8,"
          f"tile=5x{(n+4)//5}")
    r2 = subprocess.run(["ffmpeg","-y","-v","error","-i",str(tmp),"-vf",vf,"-frames:v","1",str(sheet)],
                        capture_output=True, text=True, timeout=300)
    tmp.unlink(missing_ok=True)
    print("OK" if sheet.exists() else "SHEETFAIL", g, flush=True)
if fails:
    (outdir/"failures.txt").write_text("\n".join(fails))
print("DONE", start, end, "fails", len(fails))
