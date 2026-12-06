# Loopify Studio

Make satisfying, music-synced videos in your browser: ring escapes, eliminations, thread clashes, plinko, string art and more.

Live: https://loopifystudio.pages.dev
Everything renders locally with Canvas + WebAudio + MediaRecorder; songs are never uploaded.

## Server (Cloudflare Pages)

`functions/api/*` run on Cloudflare Pages Functions:
- `GET /api/config`: public settings (Google client ID, checkout links)
- `GET /api/me`: signed-in user's plan and today's video count (Google ID token in `Authorization: Bearer`)
- `POST /api/use`: called before each recording; enforces Free limits (3/day, no Pro generators)
- `POST /api/payhip`: Payhip webhook; sets plans from "Loopify Studio Pro/Ultra" membership events

Settings: `GOOGLE_CLIENT_ID`, `PAYHIP_API_KEY` (secret), `PAY_PRO`, `PAY_ULTRA`, and a D1 database bound as `DB` (tables are created automatically).

Sign in: Google (client ID set as the GOOGLE_CLIENT_ID variable in Cloudflare).
