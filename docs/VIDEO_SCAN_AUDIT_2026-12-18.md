# 991 Video + AI Scan Audit — 18 Dec 2026

- Goals: 991/991 with a YouTube video link.
- Unique videos: 343 (compilation videos cover many goals with timestamps).
- oEmbed check: 343/343 returned 200 (video exists, not private/deleted).
- Known embed-blocked by rights holder: goal #987 (AFC Hub, zxM3KzS1LOY) and EDmkXqJYzKk — site shows thumbnail + Watch on YouTube + AI scan instead of raw error. Unknown blocked embeds auto-fall back via YouTube API error.
- AI scan auto-start: simulated select for all 991 goals — 991/991 trigger playScan on entering Goal Lab. Spot goals #1, #117, #649, #987, #991 all have video + scan.
- Bug fixed: scan reset effect killed auto-scan for every goal except already-selected #991.
- Note: oEmbed 200 does not guarantee embed playback in every country; fallback UI covers blocked embeds. Scan is a timeline guide synced to goal, not boxes inside YouTube.
