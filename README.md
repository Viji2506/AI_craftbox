# CraftBox-AI: Virtual Craft Design & 3D Visualization Platform

CraftBox-AI is an AI-assisted virtual studio where crafters, students, and hobbyists design handicrafts in interactive 3D with physically inspired procedural materials, collaborate with a designer-in-the-loop AI assistant, and export printable craft plans before touching physical materials.

## Architecture Overview (Fig. 1 Flow)

1. **Web / Mobile Interface (Next.js App Router + React + Tailwind CSS)**:
   - Landing page (`/`), Interactive 3D Studio (`/studio`), and Dashboard (`/dashboard`).
2. **Backend Server (`src/app/api/**`)**:
   - REST API endpoints with Zod validation, bcrypt + httpOnly JWT cookie auth (`/api/auth/*`), rate-limited AI routes (`/api/ai/suggest`, `/api/ai/modify`), project CRUD (`/api/projects/*`), material/knowledge lookup (`/api/materials/*`), export logging (`/api/render/export`), and activity history (`/api/history`).
3. **AI / LLM Module (`src/lib/ai-engine.ts`)**:
   - Server-side Google Gemini integration (`GEMINI_API_KEY`) grounded with selected Material metadata and retrieved Craft Knowledge Base rules.
   - Structured ideation factors (`material`, `occasion`, `style`, `intent`) returning ranked JSON suggestion cards (`Accept`, `Edit`, `Reject`).
   - Automatic deterministic CraftBox Recommendation Engine fallback when `GEMINI_API_KEY` is unset or unreachable.
4. **3D Rendering & Visualization Module (`src/components/studio/CraftViewport.tsx`)**:
   - Three.js + `@react-three/fiber` + `@react-three/drei` with procedural canvas PBR textures (`paper`, `clay`, `terracotta`, `fabric`, `mixed-media`), non-destructive bend/taper/twist geometry deformations, cross-section cut planes, 3D annotations, distance measurement, and high-quality Studio Preview mode.
5. **Database & Knowledge Store (`prisma/schema.prisma`, `src/lib/seed-data.ts`)**:
   - SQLite via Prisma storing users, seeded materials, craft knowledge patterns, saved projects, version snapshots, preferences, and activity history.

## Folder Structure

- `frontend/` — Next.js App Router UI, Tailwind CSS, Three.js / React Three Fiber 3D Studio, and `/api/*` proxy rewrite to the backend.
- `backend/` — Next.js API server (`src/app/api/**`), AI engine (`src/lib/ai-engine.ts`), JWT auth (`src/lib/auth.ts`), and MongoDB + Mongoose (`src/models/`, `src/lib/mongodb.ts`).

## Environment Variables

Backend (`backend/.env.example` → `backend/.env`):

```env
MONGODB_URI="mongodb://127.0.0.1:27017/craftbox-ai"
JWT_SECRET="replace-with-32-char-random-secret"
FRONTEND_URL="http://localhost:3000"
GEMINI_API_KEY="" # Optional: server-side Google Gemini API key
```

Frontend (`frontend/.env.example` → `frontend/.env`):

```env
BACKEND_URL="http://localhost:4000"
```

## Deployment (Backend on Render + Frontend on Vercel + 14-Min Keep-Alive Ping)

1. **MongoDB Atlas**:
   - In MongoDB Atlas **Network Access**, allow `0.0.0.0/0` so Render's dynamic outbound IPs can connect.
2. **Deploy Backend on Render (`backend/`)**:
   - Use the root [`render.yaml`](./render.yaml) Blueprint or create a Node Web Service with Root Directory `backend`:
     - **Build Command**: `npm install && npm run build`
     - **Start Command**: `npm start` (binds `0.0.0.0:$PORT` via `backend/scripts/start.mjs`)
     - **Health Check Path**: `/api/ping`
     - **Environment Variables**: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL` (your Vercel URL, e.g. `https://your-app.vercel.app`), `GEMINI_API_KEY` (optional).
3. **Deploy Frontend on Vercel (`frontend/`)**:
   - Create a Vercel project with Root Directory `frontend`.
   - Set Environment Variable `BACKEND_URL` to your Render backend URL (e.g. `https://your-backend.onrender.com`) before deploying so Next.js `/api/*` rewrites proxy cleanly to Render.
4. **Keep-Alive Ping (Prevent 15-Minute Free-Tier Sleep)**:
   - Backend provides `GET /api/ping` and `HEAD /api/ping` (fast 200 OK without blocking on DB), plus an automatic 14-minute keep-alive timer (`backend/src/lib/keepalive.ts`) when `RENDER_EXTERNAL_URL` or `KEEPALIVE_URL` is set.
   - To guarantee external wake-up even after inactivity overnight, add a GitHub Repository Variable `BACKEND_PING_URL=https://your-backend.onrender.com/api/ping` for [`.github/workflows/keep-alive.yml`](./.github/workflows/keep-alive.yml) (runs every 14 minutes) or point UptimeRobot / cron-job.org to `https://your-backend.onrender.com/api/ping`.

## Local Setup

```bash
npm run install:all
npm run db:seed

# In terminal 1 (API server on port 4000)
npm run dev:backend

# In terminal 2 (Web UI on port 3000)
npm run dev:frontend
```

Open [http://localhost:3000](http://localhost:3000) (API health check: [http://localhost:4000/api/health](http://localhost:4000/api/health)).

## Assumptions & Design Decisions

- **MongoDB + Mongoose Persistence**: Stores users, login logs, materials, craft knowledge rules, saved 3D projects (including scene data, versions, and preview thumbnails), and activity history natively as MongoDB documents via Mongoose (`backend/src/models/index.ts`, `backend/src/lib/mongodb.ts`).
- **Gemini API Key Optionality**: If `GEMINI_API_KEY` is absent or rate-limited, CraftBox-AI seamlessly switches to its built-in material-aware recommendation and geometric modifier engine so all AI workflows remain functional.
- **Procedural PBR Textures**: Paper fibers, clay fingerprints, porous terracotta, and woven fabric bump/roughness maps are generated client-side on HTML5 canvases with zero external asset dependencies.
- **Measurement Scale**: 1 Three.js world unit maps to 10 cm craft scale in the studio measurement tool.
- **Demo Guest Account**: Clicking "Continue as Guest" signs into `guest@craftbox.ai` (`craftbox-demo-2026`) pre-seeded with starter craft templates.
