# GrowthPilot AI

**GrowthPilot AI** is an AI-powered business growth, sales intelligence, influencer discovery, and marketing asset studio for small businesses.

---

## Core Capabilities & Manual-Only Guardrails

- **Authentication & Multi-Business Isolation:** JWT Bearer auth with `bcryptjs` password hashing, server-side `token_version` revocation on logout, and strict per-user business ownership checks.
- **Sales Management & Deterministic Analytics:** Single entry, atomic CSV/JSON bulk import, filtering/pagination, and deterministic SQLite aggregations (revenue, orders, units sold, AOV, period growth %, daily/weekly trends, top/weak products, category/channel mix, strongest/weakest weekdays).
- **AI Business Insights:** Grounded on verified SQLite sales analytics + optional recalled Hindsight memories via a configurable LLM provider (`openai`/OpenAI-compatible, `gemini`, or `anthropic`).
- **Sample Influencer Discovery, Pricing & Negotiation:** Curated 18-creator **sample/demo** dataset (`is_sample = 1`), deterministic CPM/engagement/deliverables fee estimation (non-binding estimates with transparent pricing factors), negotiation talking points, shortlist tracking, and manual copy-only outreach drafts.
- **Campaign Generator, Instagram & WhatsApp Copy:** Manual-lifecycle campaigns (`draft` → `assets_ready` → `manually_published` → `completed` → `archived`) with copy-ready Instagram captions/hashtags and WhatsApp promotional drafts. **Auto-posting, auto-messaging, and social scheduling are disabled by design.**
- **Real Promotional Poster Generation:** Two-stage `sharp` raster compositor generating real `.png` / `.webp` files on disk (`backend/storage/posters/`) with deterministic typography overlay over either a configured external image API or the local template fallback (`local-template-fallback`), plus authenticated inline preview and attachment download.
- **Campaign Performance & Hindsight Memory:** Manual metric tracking (`reach`, `views`, `clicks`, `enquiries`, `likes`, `comments`, `shares`, `orders`, `revenue`, `campaignCost`, ROI %) integrated with `@vectorize-io/hindsight-client` (`retain`, `recall`, `reflect`, per-business isolated bank `gp-business-<id>`, honest sync logs, and SQLite fallback when offline).

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React (`frontend/`)
- **Backend:** Node.js (v22+), Express.js, SQLite (`better-sqlite3`, WAL mode, FK constraints), Zod, JWT, bcryptjs, `sharp`, `@vectorize-io/hindsight-client` (`backend/`)
- **Testing:** Vitest + Supertest (`backend/tests/`)

---

## Quick Start (Local Development)

### 1. Install Dependencies

From the repository root:

```powershell
npm install
npm install --prefix backend
npm install --prefix frontend
```

### 2. Configure Environment Variables

Create `backend/.env` from `backend/.env.example` and `frontend/.env` from `frontend/.env.example`:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

#### Backend Environment Variables (`backend/.env`)

| Variable | Required | Default / Example | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | Yes | `4000` | Express API port |
| `NODE_ENV` | Yes | `development` | `development` \| `test` \| `production` |
| `CORS_ORIGIN` | Yes | `http://localhost:5173` | Allowed frontend origin(s) |
| `SQLITE_DB_PATH` | Yes | `./data/growthpilot.db` | SQLite database file path |
| `POSTER_STORAGE_DIR` | Yes | `./storage/posters` | Directory for rendered PNG/WebP posters |
| `JWT_SECRET` | Yes | *(change locally)* | Secret used to sign/verify JWT tokens |
| `JWT_EXPIRES_IN` | No | `7d` | JWT expiration window |
| `LLM_PROVIDER` | For AI | `openai` | `openai`, `gemini`, or `anthropic` |
| `LLM_BASE_URL` | For AI | `https://api.openai.com/v1` | OpenAI-compatible base URL |
| `LLM_API_KEY` | For AI | `""` | LLM provider API key |
| `LLM_MODEL` | For AI | `gpt-4o-mini` | Model name (e.g. `gpt-4o-mini`, `gemini-2.5-flash`) |
| `LLM_TIMEOUT_MS` | No | `30000` | Request timeout in ms |
| `IMAGE_GEN_PROVIDER` | No | `fallback` | `fallback`, `openai`, or `custom` |
| `IMAGE_GEN_BASE_URL` | No | `""` | Optional custom image endpoint |
| `IMAGE_GEN_API_KEY` | No | `""` | Optional external image API key |
| `IMAGE_GEN_MODEL` | No | `""` | e.g. `gpt-image-1` |
| `HINDSIGHT_API_URL` | Optional | `""` | Hindsight server URL (e.g. `http://localhost:8888`) |
| `HINDSIGHT_API_KEY` | Optional | `""` | Hindsight API Bearer token |
| `HINDSIGHT_TIMEOUT_MS` | No | `6000` | Hindsight request timeout in ms |

#### Frontend Environment Variables (`frontend/.env`)

```env
VITE_API_BASE_URL=/api/v1
```

### 3. Initialize Database & Seed Sample Influencers

```powershell
npm run db:migrate
npm run db:seed
```

*(Note: Backend startup also runs `runMigrations()` and `ensureInfluencersSeeded()` automatically and safely without deleting existing data.)*

### 4. Start Both Servers

```powershell
npm run dev
```

- **Frontend:** `http://localhost:5173` (proxies `/api/*` to `http://localhost:4000`)
- **Backend API:** `http://localhost:4000/api/v1`
- **Health Check:** `GET http://localhost:4000/api/v1/health`

---

## Hindsight Memory Setup

See [docs/HINDSIGHT_SETUP.md](file:///c:/Users/saket/GrowthPilot-AI/docs/HINDSIGHT_SETUP.md) for Docker self-hosting instructions and verified `@vectorize-io/hindsight-client` signatures. When `HINDSIGHT_API_URL` is unset or offline, GrowthPilot AI honestly logs `skipped_offline` in `hindsight_sync_logs` and falls back to business-scoped SQLite summaries without fabricating success.

---

## Running Tests & Production Build

```powershell
# Run all unit, integration, and 16-step E2E tests
npm test

# Build frontend production bundle
npm run build
```

---

## Project Documentation

- [docs/PROJECT_ARCHITECTURE.md](file:///c:/Users/saket/GrowthPilot-AI/docs/PROJECT_ARCHITECTURE.md) — System architecture and design principles
- [docs/API_CONTRACTS.md](file:///c:/Users/saket/GrowthPilot-AI/docs/API_CONTRACTS.md) — Canonical `/api/v1/*` endpoint specifications (43 endpoints)
- [docs/IMPLEMENTATION_NOTES.md](file:///c:/Users/saket/GrowthPilot-AI/docs/IMPLEMENTATION_NOTES.md) — Reconciled specification conflicts and implementation decisions
- [docs/HINDSIGHT_SETUP.md](file:///c:/Users/saket/GrowthPilot-AI/docs/HINDSIGHT_SETUP.md) — Verified Hindsight SDK reference & runtime setup
