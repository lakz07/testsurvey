# SelfScope AI

SelfScope AI is a full-stack survey platform where users complete AI-guided text/voice surveys and admins manage surveys, view responses, and analyze results.

## Features
- User portal: register/login, take surveys (text or voice), review answers, download a personal PDF report, view submission history, delete account/data.
- Admin portal: dashboard stats, create/publish/pause/close surveys, view submissions (anonymous mode hides identity), analytics (themes, dimensions, response rates), AI analytics assistant grounded in stored data, CSV export.
- Backend: Node/Express API + SQLite (`node:sqlite`) database at `data/selfscope.db`.
- Voice: browser SpeechRecognition + SpeechSynthesis (best in Chrome/Edge). Text fallback always available.

## Local run (development)
```bash
npm install
npm run dev:server   # API on http://localhost:3001 (seeds DB/admin)
npm run dev          # Vite UI on http://localhost:5173 (proxies /api)
```

## Production run
```bash
npm install
npm run build
npm start            # serves the built website + API on http://localhost:3001
```

Open http://localhost:3001

## Default admin (seeded on first run)
- Email: `admin@selfscope.local`
- Password: `Admin123!`

Set before first run to override:
```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=StrongPassword123! npm start
```

## Deploy as a website
This is a single Node.js web service (frontend build served by Express).

- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`
- **Environment:** set `PORT` (platform-provided), optionally `ADMIN_EMAIL`, `ADMIN_PASSWORD`
- **Persistent disk:** mount a disk for `/data` if you want the SQLite database to survive restarts/redeploys.

Works well on hosts that support Node web services (Render, Railway, Fly.io, a VPS, etc.). For static-only hosting (Netlify/Vercel static), you would need to host the API separately.
