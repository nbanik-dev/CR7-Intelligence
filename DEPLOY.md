# CR7 Intelligence — Deploy Guide (boss, ajkei hobe)

Dui part: **Frontend = Vercel (free)**, **Backend = Render (free)**.
Age backend, tarpor frontend — karon frontend build er somoy backend URL lagbe.

⚠️ Ekta shotti kotha: GitHub repo ekhono push hoy nai (repo banano tomar haate atke chilo).
Vercel/Render duitai GitHub theke import kore. Tai **Step 0** lagbei.

---

## Step 0 — GitHub repo (2 minute, tomar click)
1. github.com/new → Repository name: `cr7-intelligence` → Public → **README chara** (Add a README file uncheck) → Create repository
2. Muse app installation e repo ta select koro
3. Milo ke bolo "repo hoise" → Milo push kore dibe (frontend + backend + deploy file shoho)

Push na hoile alternative: Vercel e `deploy/frontend` folder drag-drop kora jay,
kintu tokhon backend URL bosano jabe na (build agei kora, localhost dhora).
Tai GitHub path tai best.

## Step 1 — Backend: Render (free)
1. render.com → Sign up with GitHub (free, card lage na)
2. Dashboard → **New +** → **Blueprint** → `cr7-intelligence` repo select koro
   (repo te `render.yaml` ache, Render nijei service banabe: `cr7-intelligence-api`, Docker, free plan)
   - Blueprint na paile: **New + → Web Service** → repo → Runtime: **Docker** → Root Directory: `backend` → Instance: **Free**
3. Environment variables (Blueprint e agei dewa ache):
   - `CORS_ORIGINS` = `http://localhost:5173` (Vercel domain code ei allow kora, `*.vercel.app`)
   - `MAX_UPLOAD_MB` = `100`
   - `CR7_API_TOKEN` = optional, na dile khula (demo r jonno thik ache)
4. **Create / Deploy** → 3–5 minute build
5. URL paba emon: `https://cr7-intelligence-api.onrender.com`
6. Check: browser e kholo `https://cr7-intelligence-api.onrender.com/api/v1/health`
   → `{"status":"ok",...}` ashle backend live ✅

**Free tier limit (shotti):** 15 minute keu na ashle server ghumaiya jay.
Porer first request e **30–60 second** lagbe jagaite (cold start). Tarpor fast.
Disk free te permanent na — upload/DB restart e muche jete pare. Demo r jonno ok.
YOLO detection image e default nai (torch boro, free RAM 512MB te chap).
API cholbe, health e `detector_configured:false` dekhabe — honest.
Detection chaile pore paid instance / alada setup lagbe.

## Step 2 — Frontend: Vercel (free)
1. vercel.com → Sign up with GitHub (Hobby free plan)
2. **Add New → Project** → `cr7-intelligence` repo → Import
3. Framework: **Vite** (auto dhorbe, `vercel.json` ache)
4. **Environment Variables** e add koro (deploy er AGE, nahole localhost dhore nibe):
   - Name: `VITE_API_URL`
   - Value: `https://cr7-intelligence-api.onrender.com` (Step 1 er URL, sheshe slash na)
5. **Deploy** → 1–2 minute
6. URL paba: `https://cr7-intelligence.vercel.app` type
7. Phone e khule test: 991 archive, iconic goal, video inline chole kina
   (YouTube embed Safari/Vercel e cholar kotha — eitai ashol test)

## Step 3 — Connect check
- Frontend theke Dataset QA / archive seed button chap dile Render backend e jabe.
- First chap e 30–60s lagte pare (backend ghum theke jagbe) — bhoy nai, abar chap dio.
- Backend URL bodlaile Vercel e `VITE_API_URL` update kore **Redeploy** korte hobe
  (env build time e boshe).

## Cost
- Vercel Hobby: **$0** (personal project, bandwidth limit ache kintu demo te lagbe na)
- Render Free: **$0** (ghumaiya jay, 512MB RAM, 750 hour/month)
- Total: **$0** — card lagbe na duita tei GitHub sign up e.

## Ki ki ready ache (Milo kore dise)
- `deploy/frontend/` — build kora static site (5.8MB, 991 data shoho) + `vercel.json`
- Project root `vercel.json` — Vite build + SPA rewrite
- `backend/Dockerfile` — python3.12 + ffmpeg + tesseract, healthcheck shoho
- `render.yaml` — Render blueprint, free plan, health `/api/v1/health`
- CORS: `*.vercel.app` allow kora code e, test pass
- Local test: frontend serve 200, 991 JSON load hoy; backend health ok, goals 200

## Tomar click list (shesh)
1. GitHub repo banao + Milo ke bolo (push Milo korbe)
2. Render sign up (GitHub) → Blueprint → repo → Deploy
3. Health URL check
4. Vercel sign up (GitHub) → Import repo → `VITE_API_URL` bosao → Deploy
5. Phone e Vercel URL khule video test
