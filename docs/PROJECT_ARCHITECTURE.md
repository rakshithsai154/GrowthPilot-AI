# GrowthPilot AI — Project Architecture & Engineering Plan

> **Document Status:** Proposed Architecture (Planning Stage Only — Pending Team Review & Approval)  
> **Scope Restriction:** Architecture and planning specification only. No application source code is implemented until the team approves this document.

---

## Table of Contents

1. [Complete Project Architecture](#1-complete-project-architecture)
2. [Complete Folder Structure](#2-complete-folder-structure)
3. [Responsibilities of Each Member](#3-responsibilities-of-each-member)
4. [Database Schema (SQLite)](#4-database-schema-sqlite)
5. [API Endpoint List](#5-api-endpoint-list)
6. [Request and Response JSON Formats](#6-request-and-response-json-formats)
7. [Frontend Page List](#7-frontend-page-list)
8. [Backend Module List](#8-backend-module-list)
9. [Hindsight Integration Architecture](#9-hindsight-integration-architecture)
10. [Development Order and Integration Dependencies](#10-development-order-and-integration-dependencies)

---

## 1. Complete Project Architecture

### 1.1 Product Overview & Core Capabilities

**GrowthPilot AI** is an AI-assisted marketing, sales intelligence, and campaign-asset studio for small and medium businesses. It combines structured business and sales tracking in SQLite, AI-powered analytics and content generation, a curated influencer discovery and price-negotiation engine, downloadable promotional poster generation, and long-term campaign learning via Hindsight Memory.

### 1.2 Hard Architectural Restrictions (Non-Negotiable)

The system is strictly a **decision-support and content-generation platform**, never an automated publishing tool:

| Restricted Capability | Enforcement Across Stack |
| :--- | :--- |
| **No automatic Instagram posting** | No Meta/Instagram Graph API credentials, OAuth flows, or publishing webhooks in backend or frontend. |
| **No automatic WhatsApp messaging** | No WhatsApp Business Cloud API, Twilio WhatsApp sender, or contact-list blasting endpoints. |
| **No automatic campaign publishing** | Campaigns are generated as drafts/asset bundles. Users must manually copy text and download posters. |
| **No social media scheduling** | No cron jobs, queues, `scheduled_at` publish workers, or calendar auto-dispatchers. |
| **Manual asset usage only** | Posters are saved locally and served via explicit download endpoints; captions, hashtags, and WhatsApp messages provide copy-to-clipboard UX only. |

### 1.3 High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (React + Vite + Tailwind CSS) — Member 1"]
        UI["Pages: Dashboard, Profile, Sales, Insights, Influencers, Campaigns, Posters, Memory"]
        API_Client["Typed HTTP API Client (Axios / Fetch)"]
        UI --> API_Client
    end

    subgraph Server["Backend API Server (Node.js + Express) — Member 2 & Member 3"]
        Routes["Express Route Layer (/api/v1/*)"]
        Validation["Request Validation & Error Middleware"]
        
        subgraph CoreServices["Business & Data Services (Member 2)"]
            BizSvc["Business & Sales Analytics Service"]
            InsightSvc["AI Business Insights Service"]
            DashSvc["Dashboard Aggregation Service"]
            LLMClient["LLM Provider Adapter"]
            ImgClient["Image-Generation Adapter & Poster Storage"]
        end

        subgraph GrowthServices["Influencer, Content & Memory Services (Member 3)"]
            InfSvc["Influencer Matching & Negotiation Service"]
            CampSvc["Campaign, IG Caption & WhatsApp Generator"]
            HindsightAdapter["Hindsight Memory Adapter"]
            PromptLib["Prompt Templates & Output Parsers"]
        end

        Routes --> Validation
        Validation --> CoreServices
        Validation --> GrowthServices
        CampSvc --> LLMClient
        CampSvc --> ImgClient
        CampSvc --> HindsightAdapter
        InsightSvc --> LLMClient
        InsightSvc --> HindsightAdapter
        InfSvc --> LLMClient
    end

    subgraph Storage["Local Persistence — Member 2 (Schema) & Member 3 (Seeds)"]
        SQLite[("SQLite Database\n(better-sqlite3, WAL mode)")]
        PosterFS[("Local File Storage\n/storage/posters/*.png")]
    end

    subgraph External["External Services"]
        LLM_API["LLM API\n(OpenAI / Gemini / Anthropic via env config)"]
        IMG_API["Image Generation Service\n(Configurable Provider API)"]
        HindsightSrv["Hindsight Memory Service\n(Self-hosted Docker / Hosted Endpoint)"]
    end

    API_Client <-->|"REST JSON + File Download"| Routes
    CoreServices <--> SQLite
    GrowthServices <--> SQLite
    ImgClient <--> PosterFS
    LLMClient <-->|"HTTPS JSON"| LLM_API
    ImgClient <-->|"HTTPS / Binary"| IMG_API
    HindsightAdapter <-->|"HTTP / Official Client"| HindsightSrv
```

### 1.4 Technology Stack Choices & Rationale

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend** | React + Vite + Tailwind CSS | Fast HMR dev server, clean component modularity, rapid utility-first UI styling, easy chart integration (e.g., Recharts). |
| **Backend** | Node.js + Express.js | Lightweight REST API, clean separation of routes/controllers/services, easy local file streaming for poster downloads. |
| **Database** | SQLite (`better-sqlite3`) | Zero-infrastructure local relational storage, ACID transactions, synchronous speed for analytics aggregations, WAL mode for concurrent reads. |
| **LLM Integration** | Provider-agnostic `llmClient` adapter | Isolates prompt orchestration and JSON-structured responses behind one service so API provider/model can be configured via `.env`. |
| **Image Generation** | Provider-agnostic `imageGenClient` + local disk store | Generates promotional poster images from structured campaign briefs, persists PNG/WebP locally, and exposes attachment-download headers. |
| **Long-Term Memory** | Hindsight Memory Service | Extracts structured facts, entities, and cross-campaign learnings per business memory bank (`Retain` / `Recall` / `Reflect`). |
| **Testing** | Vitest / Jest + Supertest + React Testing Library | Unit tests for pricing/analytics/parsers, API contract integration tests with in-memory/temp SQLite, and UI smoke tests. |

### 1.5 Cross-Cutting Design Decisions

1. **Multi-Profile Ready (`business_id` scoping):** Although typical usage starts with a single active business profile, all core tables reference `business_id` so the app cleanly supports switching or managing multiple business profiles and isolating each business's Hindsight Memory bank.
2. **Deterministic First, AI Second:** Sales metrics (revenue growth, top products, weekday trends) and influencer baseline pricing (CPM/engagement brackets) are calculated deterministically in code before invoking the LLM. This prevents hallucinated arithmetic.
3. **Graceful Degradation:** If the Hindsight service or Image Generation API is temporarily offline during development or testing, the backend returns clear status flags and falls back cleanly (e.g., SQLite historical campaign summaries when Hindsight is unavailable) instead of crashing core CRUD flows.
4. **Strict Manual Workflow States:** Campaigns track `draft` → `assets_ready` → `manually_published` → `completed` → `archived`. Marking a campaign `manually_published` is a user-triggered tracking action after they download/copy assets and post externally—never an automated dispatch.

---

## 2. Complete Folder Structure

Owner tags: **[M1]** = Member 1, **[M2]** = Member 2, **[M3]** = Member 3, **[Shared]** = Joint contract/root config.

```text
GrowthPilot-AI/
├── README.md                                 # [Shared] Setup, env vars, runbook
├── .gitignore                                # [Shared] Ignore node_modules, .env, *.db, posters
├── package.json                              # [Shared] Root convenience scripts (dev, test, lint)
│
├── docs/
│   ├── PROJECT_ARCHITECTURE.md               # [Shared] This architecture blueprint
│   ├── API_CONTRACTS.md                      # [M2/M1] Frozen OpenAPI/JSON examples (optional split)
│   └── HINDSIGHT_SETUP.md                    # [M3] Verified Hindsight setup & official SDK notes
│
├── frontend/                                 # [M1] React + Vite + Tailwind CSS Application
│   ├── index.html                            # [M1]
│   ├── package.json                          # [M1]
│   ├── vite.config.js                        # [M1] Dev proxy to Express (/api -> localhost:4000)
│   ├── tailwind.config.js                    # [M1]
│   ├── postcss.config.js                     # [M1]
│   ├── .env.example                          # [M1] VITE_API_BASE_URL
│   └── src/
│       ├── main.jsx                          # [M1] App bootstrap
│       ├── App.jsx                           # [M1] Router + layout shell + active business context
│       ├── index.css                         # [M1] Tailwind directives & design tokens
│       ├── api/                              # [M1] Backend API client modules
│       │   ├── client.js                     # [M1] Base fetch/axios wrapper & error normalizer
│       │   ├── businessApi.js                # [M1]
│       │   ├── salesApi.js                   # [M1]
│       │   ├── insightsApi.js                # [M1]
│       │   ├── influencersApi.js             # [M1]
│       │   ├── campaignsApi.js               # [M1]
│       │   ├── postersApi.js                 # [M1] Includes binary download helper
│       │   ├── memoryApi.js                  # [M1]
│       │   └── dashboardApi.js               # [M1]
│       ├── context/
│       │   └── BusinessContext.jsx           # [M1] Active business selector & global notifications
│       ├── components/
│       │   ├── layout/
│       │   │   ├── Sidebar.jsx               # [M1] Navigation rail
│       │   │   ├── Topbar.jsx                # [M1] Active business switcher & health badge
│       │   │   └── PageHeader.jsx            # [M1]
│       │   ├── common/
│       │   │   ├── Card.jsx                  # [M1]
│       │   │   ├── StatTile.jsx              # [M1]
│       │   │   ├── CopyButton.jsx            # [M1] Copy-to-clipboard for IG/WhatsApp text
│       │   │   ├── EmptyState.jsx            # [M1]
│       │   │   ├── LoadingSpinner.jsx        # [M1]
│       │   │   └── ErrorBanner.jsx           # [M1]
│       │   ├── sales/
│       │   │   ├── SalesEntryForm.jsx        # [M1]
│       │   │   ├── SalesCsvUpload.jsx        # [M1]
│       │   │   └── SalesTrendChart.jsx       # [M1]
│       │   ├── influencers/
│       │   │   ├── InfluencerCard.jsx        # [M1]
│       │   │   ├── InfluencerFilterBar.jsx   # [M1]
│       │   │   └── NegotiationDrawer.jsx     # [M1] Price range & manual outreach script
│       │   ├── campaigns/
│       │   │   ├── CampaignBriefForm.jsx     # [M1]
│       │   │   ├── InstagramPackCard.jsx     # [M1] Caption + hashtags + copy button (manual only)
│       │   │   ├── WhatsAppPackCard.jsx      # [M1] Message templates + copy button (manual only)
│       │   │   ├── PosterPreviewCard.jsx     # [M1] Preview + explicit Download button
│       │   │   └── CampaignResultModal.jsx   # [M1] Log real-world outcomes -> Hindsight Retain
│       │   └── memory/
│       │       └── MemoryTimeline.jsx        # [M1] Learned insights & recall query explorer
│       └── pages/
│           ├── DashboardPage.jsx             # [M1]
│           ├── BusinessProfilePage.jsx       # [M1]
│           ├── SalesAnalyticsPage.jsx        # [M1]
│           ├── AiInsightsPage.jsx            # [M1]
│           ├── InfluencerDiscoveryPage.jsx   # [M1]
│           ├── CampaignStudioPage.jsx        # [M1]
│           ├── CampaignDetailPage.jsx        # [M1]
│           ├── PosterGalleryPage.jsx         # [M1]
│           └── MemoryInsightsPage.jsx        # [M1]
│
└── backend/                                  # [M2 / M3] Node.js + Express + SQLite API
    ├── package.json                          # [M2]
    ├── .env.example                          # [M2/M3] Port, SQLite path, LLM, Image, Hindsight config
    ├── src/
    │   ├── server.js                         # [M2] HTTP server startup & DB initialization
    │   ├── app.js                            # [M2] Express app, middleware, route registration
    │   ├── config/
    │   │   ├── env.js                        # [M2] Validated environment config
    │   │   └── db.js                         # [M2] SQLite connection, WAL mode, migration runner
    │   ├── db/
    │   │   ├── schema.sql                    # [M2] Complete DDL (with M3 review on influencer/campaign tables)
    │   │   ├── migrate.js                    # [M2] Idempotent migration script
    │   │   └── seeds/
    │   │       ├── influencers.seed.json     # [M3] Curated influencer dataset
    │   │       └── seedRunner.js             # [M3] Seeds influencers + optional demo business
    │   ├── middleware/
    │   │   ├── validateRequest.js            # [M2] Schema validation (e.g., Zod)
    │   │   ├── errorHandler.js               # [M2] Unified JSON error envelope
    │   │   └── asyncHandler.js               # [M2] Express async wrapper
    │   ├── routes/
    │   │   ├── index.js                      # [M2] Mounts /api/v1/* routes + /health
    │   │   ├── businessRoutes.js             # [M2]
    │   │   ├── salesRoutes.js                # [M2]
    │   │   ├── insightsRoutes.js             # [M2]
    │   │   ├── dashboardRoutes.js            # [M2]
    │   │   ├── influencerRoutes.js           # [M3]
    │   │   ├── campaignRoutes.js             # [M3]
    │   │   ├── posterRoutes.js               # [M2]
    │   │   └── memoryRoutes.js               # [M3]
    │   ├── controllers/
    │   │   ├── businessController.js         # [M2]
    │   │   ├── salesController.js            # [M2]
    │   │   ├── insightsController.js         # [M2]
    │   │   ├── dashboardController.js        # [M2]
    │   │   ├── influencerController.js       # [M3]
    │   │   ├── campaignController.js         # [M3]
    │   │   ├── posterController.js           # [M2]
    │   │   └── memoryController.js           # [M3]
    │   ├── services/
    │   │   ├── businessService.js            # [M2] Business CRUD & profile context builder
    │   │   ├── salesService.js               # [M2] Sales CRUD, CSV parse, SQL aggregations
    │   │   ├── insightsService.js            # [M2] Sales + business -> AI recommendations
    │   │   ├── dashboardService.js           # [M2] KPI & chart aggregations
    │   │   ├── llmClient.js                  # [M2] Shared LLM API wrapper (retries, JSON mode)
    │   │   ├── imageGenService.js            # [M2] Image API call, local save, download stream
    │   │   ├── influencerService.js          # [M3] Discovery ranking, pricing & negotiation logic
    │   │   ├── campaignContentService.js     # [M3] Campaign strategy, IG captions/hashtags, WhatsApp copy
    │   │   └── hindsightService.js           # [M3] Hindsight Memory adapter & fallback logic
    │   ├── prompts/
    │   │   ├── insightsPrompts.js            # [M2] Business & sales insight prompt templates
    │   │   ├── negotiationPrompts.js         # [M3] Influencer fit & negotiation prompt templates
    │   │   ├── campaignPrompts.js            # [M3] Campaign brief, IG, WhatsApp & poster prompt templates
    │   │   └── memoryPrompts.js              # [M3] Reflection & recall query templates
    │   └── utils/
    │       ├── csvParser.js                  # [M2] Safe CSV sales parsing
    │       ├── pricingCalculator.js          # [M3] Deterministic influencer CPM/CPE rate model
    │       └── fileStorage.js                # [M2] Safe local path resolution for poster files
    ├── storage/
    │   └── posters/                          # [M2] Generated poster image files (gitignored)
    └── tests/
        ├── setup/
        │   └── testDb.js                     # [M3] Isolated temp/in-memory SQLite helper
        ├── unit/
        │   ├── salesService.test.js          # [M3] (with M2 review)
        │   ├── pricingCalculator.test.js     # [M3]
        │   ├── campaignParser.test.js        # [M3]
        │   └── hindsightService.test.js      # [M3] Mocked Hindsight adapter tests
        └── integration/
            ├── businessSales.api.test.js     # [M3]
            ├── influencers.api.test.js       # [M3]
            └── campaigns.api.test.js         # [M3]
```

---

## 3. Responsibilities of Each Member

### 3.1 Role Breakdown

#### Member 1 — React Frontend, Tailwind CSS & Integration Lead
* **Primary Ownership:** Entire `frontend/` workspace, UI/UX design system, API client integration, end-to-end user flows, and manual-only UX guardrails.
* **Key Deliverables:**
  * Responsive Tailwind CSS shell (`Sidebar`, `Topbar`, `BusinessContext`) with active business selection.
  * All 9 frontend pages (Dashboard, Business Profile, Sales & Analytics, AI Insights, Influencer Discovery, Campaign Studio, Campaign Detail, Poster Gallery, Memory Insights).
  * Interactive charts for sales trends and campaign performance.
  * Explicit **Download Poster** functionality (binary blob download + preview) and **Copy to Clipboard** components for Instagram captions/hashtags and WhatsApp promotional messages.
  * Integration lead duties: maintaining Vite proxy config, verifying every API request/response contract against backend endpoints, handling loading/empty/error states cleanly, and running end-to-end manual walkthroughs before demos.

#### Member 2 — Node.js, Express, SQLite, Backend APIs & AI Business Logic
* **Primary Ownership:** Backend core infrastructure (`app.js`, `server.js`, `db.js`, `schema.sql`, middleware), Business/Sales/Insights/Dashboard/Poster modules, shared `llmClient.js`, and `imageGenService.js`.
* **Key Deliverables:**
  * SQLite schema, migration runner, and database access patterns (`better-sqlite3` with foreign keys and indexes).
  * Express server setup, request validation middleware, unified error-handling envelope, and static/attachment poster download streaming.
  * Business profile CRUD APIs and Sales entry/CSV import + deterministic analytics calculations (revenue, growth, top products, time-series buckets).
  * AI Business Insights & Recommendations engine combining deterministic sales metrics with `llmClient.js` (and pulling optional Hindsight memory context from Member 3's service).
  * Promotional poster generation service (`imageGenService.js`) calling the configured image-generation API, writing PNG/WebP files to `backend/storage/posters/`, and serving safe attachment downloads.

#### Member 3 — Hindsight Memory, Influencer Dataset, Marketing Content Generation & Testing
* **Primary Ownership:** Hindsight Memory architecture & adapter, curated influencer dataset & pricing/negotiation logic, AI marketing campaign + Instagram + WhatsApp content generation, and backend unit/integration test suite.
* **Key Deliverables:**
  * Official Hindsight documentation verification (`docs/HINDSIGHT_SETUP.md`), environment setup (Docker/API), and `hindsightService.js` adapter (`Retain`, `Recall`, `Reflect` + SQLite fallback logging).
  * Curated, realistic `influencers.seed.json` dataset + `seedRunner.js` covering diverse niches, cities, follower tiers, engagement rates, and pricing benchmarks.
  * Influencer discovery/matching algorithm, deterministic price estimation (`pricingCalculator.js`), and AI negotiation script/offer generator (`influencerService.js`).
  * AI Marketing Campaign generator (`campaignContentService.js`): cohesive campaign brief, **Instagram captions & hashtags**, **WhatsApp promotional messages**, and structured **poster prompt briefs** (handed off to Member 2's `imageGenService.js`), enriched with recalled Hindsight campaign memories.
  * Campaign result ingestion pipeline (storing manual campaign performance into SQLite + Hindsight `Retain`) and the automated test suite (`backend/tests/`).

### 3.2 Ownership Matrix

| Domain / Artifact | Primary Owner | Collaborator / Reviewer |
| :--- | :--- | :--- |
| `frontend/**` | **Member 1** | Member 2 & 3 (API integration check) |
| `backend/src/config/*`, `middleware/*`, `app.js`, `server.js` | **Member 2** | Member 3 (plugs in routes) |
| `backend/src/db/schema.sql`, `migrate.js` | **Member 2** | Member 3 (reviews influencer/campaign/memory tables) |
| `business*`, `sales*`, `insights*`, `dashboard*`, `poster*` | **Member 2** | Member 1 (consumes APIs) |
| `llmClient.js`, `imageGenService.js` | **Member 2** | Member 3 (uses `llmClient` for campaigns/negotiation) |
| `influencers.seed.json`, `influencer*`, `pricingCalculator.js` | **Member 3** | Member 1 (UI filters), Member 2 (DB integration) |
| `campaign*` (strategy, IG, WhatsApp, results) | **Member 3** | Member 2 (poster generation handoff) |
| `hindsightService.js`, `memory*`, `docs/HINDSIGHT_SETUP.md` | **Member 3** | Member 2 (consumes memory context in insights) |
| `backend/tests/**` | **Member 3** | Member 2 (fixes core bugs surfaced by tests) |

---

## 4. Database Schema (SQLite)

All tables use `INTEGER PRIMARY KEY AUTOINCREMENT` or UUID `TEXT PRIMARY KEY` consistently (below uses `INTEGER PRIMARY KEY AUTOINCREMENT` for clean SQLite indexing and compact joins), ISO-8601 UTC timestamps (`TEXT`), and strict `FOREIGN KEY` constraints (`PRAGMA foreign_keys = ON;`).

**Schema Owner:** Member 2 (core DDL & migrations), with Member 3 owning seed data (`influencers`) and co-reviewing `campaigns`, `campaign_contents`, `campaign_results`, and `hindsight_sync_logs`.

```sql
PRAGMA foreign_keys = ON;

-- 1. Business Profiles (Owner: Member 2)
CREATE TABLE IF NOT EXISTS businesses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  industry TEXT NOT NULL,
  description TEXT,
  target_audience TEXT,
  location TEXT,
  brand_tone TEXT DEFAULT 'friendly',
  currency TEXT DEFAULT 'USD',
  monthly_marketing_budget REAL DEFAULT 0,
  instagram_handle TEXT,
  whatsapp_business_number TEXT,
  hindsight_bank_id TEXT UNIQUE, -- e.g. 'gp-business-1'
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Sales Records (Owner: Member 2)
CREATE TABLE IF NOT EXISTS sales_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  sale_date TEXT NOT NULL, -- YYYY-MM-DD
  product_name TEXT NOT NULL,
  category TEXT,
  channel TEXT DEFAULT 'in_store', -- 'in_store' | 'whatsapp_manual' | 'instagram_manual' | 'website' | 'other'
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price REAL NOT NULL CHECK (unit_price >= 0),
  total_amount REAL NOT NULL CHECK (total_amount >= 0),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_sales_business_date ON sales_records(business_id, sale_date);
CREATE INDEX IF NOT EXISTS idx_sales_business_category ON sales_records(business_id, category);

-- 3. AI Business Insights (Owner: Member 2)
CREATE TABLE IF NOT EXISTS business_insights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  metrics_snapshot_json TEXT NOT NULL, -- Deterministic metrics passed to LLM
  summary TEXT NOT NULL,
  recommendations_json TEXT NOT NULL,  -- Array of structured action items
  risks_json TEXT NOT NULL,            -- Array of identified bottlenecks/risks
  hindsight_used INTEGER NOT NULL DEFAULT 0, -- 0 or 1
  model_name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_insights_business_created ON business_insights(business_id, created_at DESC);

-- 4. Curated Influencer Dataset (Owner: Member 3)
CREATE TABLE IF NOT EXISTS influencers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  handle TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL CHECK (platform IN ('instagram', 'youtube', 'tiktok', 'multi')),
  niche TEXT NOT NULL,
  location TEXT NOT NULL,
  followers_count INTEGER NOT NULL CHECK (followers_count >= 0),
  avg_views INTEGER DEFAULT 0,
  engagement_rate REAL NOT NULL CHECK (engagement_rate >= 0), -- percentage, e.g. 4.8
  audience_age_group TEXT,
  audience_gender_split TEXT,
  estimated_min_rate REAL NOT NULL,
  estimated_max_rate REAL NOT NULL,
  currency TEXT DEFAULT 'USD',
  past_brand_categories_json TEXT DEFAULT '[]',
  contact_info TEXT, -- Reference handle/email for manual outreach only
  bio_summary TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_influencers_niche_loc ON influencers(niche, location);
CREATE INDEX IF NOT EXISTS idx_influencers_followers ON influencers(followers_count);

-- 5. Influencer Negotiation & Shortlist Plans (Owner: Member 3)
CREATE TABLE IF NOT EXISTS influencer_recommendations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  influencer_id INTEGER NOT NULL,
  campaign_id INTEGER,
  match_score REAL NOT NULL, -- 0 to 100
  fit_reason TEXT NOT NULL,
  estimated_fair_price REAL NOT NULL,
  recommended_offer_min REAL NOT NULL,
  recommended_offer_max REAL NOT NULL,
  negotiation_points_json TEXT NOT NULL, -- Array of talking points & deliverables
  outreach_draft TEXT, -- Manual copy-paste outreach message
  status TEXT NOT NULL DEFAULT 'shortlisted' CHECK (status IN ('shortlisted', 'contacted_manually', 'agreed', 'declined')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (influencer_id) REFERENCES influencers(id) ON DELETE CASCADE,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL
);

-- 6. Marketing Campaigns (Owner: Member 3)
-- Note: Strictly manual status workflow. No 'scheduled' or 'auto_publishing' states.
CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  goal TEXT NOT NULL, -- e.g. 'product_launch', 'seasonal_promo', 'foot_traffic', 'clear_inventory'
  target_product TEXT,
  target_audience TEXT,
  offer_details TEXT,
  budget REAL DEFAULT 0,
  target_channels_json TEXT NOT NULL, -- e.g. ["instagram", "whatsapp"] (content targets only)
  strategy_summary TEXT,
  poster_prompt_brief TEXT,
  hindsight_context_used TEXT, -- Summary of recalled memories applied
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'assets_ready', 'manually_published', 'completed', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_campaigns_business_status ON campaigns(business_id, status);

-- 7. Generated Marketing Copy Assets: Instagram & WhatsApp (Owner: Member 3)
CREATE TABLE IF NOT EXISTS campaign_contents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('instagram', 'whatsapp')),
  variant_name TEXT NOT NULL, -- e.g. 'Storytelling Caption', 'Flash Offer Broadcast'
  headline TEXT,
  body_text TEXT NOT NULL,
  hashtags_json TEXT DEFAULT '[]', -- Populated for Instagram variants
  call_to_action TEXT,
  tone TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_contents_campaign_channel ON campaign_contents(campaign_id, channel);

-- 8. Promotional Posters (Owner: Member 2)
CREATE TABLE IF NOT EXISTS posters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  campaign_id INTEGER,
  title TEXT NOT NULL,
  prompt_used TEXT NOT NULL,
  aspect_ratio TEXT NOT NULL DEFAULT '1:1', -- '1:1' (IG Feed), '4:5', '9:16' (Story/WhatsApp Status)
  style_preset TEXT,
  image_provider TEXT NOT NULL,
  file_path TEXT NOT NULL, -- Relative path inside backend/storage/posters/
  mime_type TEXT NOT NULL DEFAULT 'image/png',
  download_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_posters_business_campaign ON posters(business_id, campaign_id);

-- 9. Campaign Results Logged Manually After Publishing (Owner: Member 3)
CREATE TABLE IF NOT EXISTS campaign_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  business_id INTEGER NOT NULL,
  channel_used TEXT NOT NULL CHECK (channel_used IN ('instagram', 'whatsapp', 'both', 'influencer')),
  impressions INTEGER DEFAULT 0,
  clicks_or_inquiries INTEGER DEFAULT 0,
  conversions INTEGER DEFAULT 0,
  revenue_generated REAL DEFAULT 0,
  actual_spend REAL DEFAULT 0,
  roi_percentage REAL, -- Computed: ((revenue - spend) / spend) * 100
  qualitative_notes TEXT,
  reported_period TEXT, -- e.g. '2026-12-01 to 2026-12-14'
  hindsight_retained INTEGER NOT NULL DEFAULT 0, -- 0 = pending/failed, 1 = retained in Hindsight
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_results_business_campaign ON campaign_results(business_id, campaign_id);

-- 10. Hindsight Memory Sync & Audit Log (Owner: Member 3)
CREATE TABLE IF NOT EXISTS hindsight_sync_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('retain', 'recall', 'reflect')),
  source_type TEXT NOT NULL, -- e.g. 'campaign_result', 'campaign_generation', 'business_insight'
  source_id INTEGER,
  bank_id TEXT NOT NULL,
  payload_summary TEXT NOT NULL, -- Local mirror summary for fallback & debugging
  status TEXT NOT NULL CHECK (status IN ('success', 'failed', 'skipped_offline')),
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_hindsight_logs_business ON hindsight_sync_logs(business_id, created_at DESC);
```

---

## 5. API Endpoint List

Base URL: `/api/v1`  
All endpoints return `application/json` (except poster image preview/download routes which stream image binaries).

### 5.1 Health & System (Owner: Member 2)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Checks Express server, SQLite connectivity, and Hindsight reachability status. |

### 5.2 Business Profile Management (Owner: Member 2)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/businesses` | List all business profiles. |
| `POST` | `/api/v1/businesses` | Create a new business profile & assign `hindsight_bank_id`. |
| `GET` | `/api/v1/businesses/:businessId` | Fetch full business profile details. |
| `PUT` | `/api/v1/businesses/:businessId` | Update business profile details. |

### 5.3 Sales Data & Analysis (Owner: Member 2)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/businesses/:businessId/sales` | List paginated sales entries with optional date/category/channel filters. |
| `POST` | `/api/v1/businesses/:businessId/sales` | Add a single sales entry. |
| `POST` | `/api/v1/businesses/:businessId/sales/import` | Bulk import sales records (JSON array or CSV payload). |
| `DELETE` | `/api/v1/businesses/:businessId/sales/:saleId` | Remove an erroneous sales record. |
| `GET` | `/api/v1/businesses/:businessId/sales/analytics` | Deterministic sales aggregations (totals, daily/weekly trends, top products, channel mix). |

### 5.4 AI Business Insights & Dashboard (Owner: Member 2)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/businesses/:businessId/dashboard` | Unified dashboard KPIs, sales trend series, active campaigns, recent posters, and top insight. |
| `GET` | `/api/v1/businesses/:businessId/insights` | List previously generated AI business insights. |
| `POST` | `/api/v1/businesses/:businessId/insights/generate` | Generate new AI insights from sales analytics + optional Hindsight context. |

### 5.5 Influencer Discovery, Pricing & Negotiation (Owner: Member 3)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/influencers` | Browse/filter curated influencer dataset (niche, location, min/max followers, max budget). |
| `POST` | `/api/v1/businesses/:businessId/influencers/recommend` | Rank & recommend best-fit influencers for a business or campaign goal. |
| `POST` | `/api/v1/businesses/:businessId/influencers/:influencerId/negotiate` | Estimate fair price range, deliverables, and AI negotiation talking points + manual outreach draft. |
| `GET` | `/api/v1/businesses/:businessId/influencers/shortlist` | List saved influencer recommendations & negotiation plans. |
| `PATCH` | `/api/v1/businesses/:businessId/influencers/shortlist/:recId` | Update manual outreach tracking status (`shortlisted`, `contacted_manually`, `agreed`, `declined`). |

### 5.6 AI Marketing Campaigns, Instagram & WhatsApp Content (Owner: Member 3)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/businesses/:businessId/campaigns` | List all campaigns for a business. |
| `POST` | `/api/v1/businesses/:businessId/campaigns/generate` | Generate campaign strategy + Instagram captions/hashtags + WhatsApp promo messages + poster prompt (recalling Hindsight memory). |
| `GET` | `/api/v1/businesses/:businessId/campaigns/:campaignId` | Get full campaign details, generated IG/WhatsApp copy, linked posters, and logged results. |
| `PATCH` | `/api/v1/businesses/:businessId/campaigns/:campaignId/status` | Update manual workflow status (`draft`, `assets_ready`, `manually_published`, `completed`, `archived`). |
| `POST` | `/api/v1/businesses/:businessId/campaigns/:campaignId/contents/regenerate` | Regenerate Instagram or WhatsApp copy variants for a campaign. |

### 5.7 Promotional Posters & Downloads (Owner: Member 2)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/businesses/:businessId/posters` | List generated posters for a business (filterable by `campaignId`). |
| `POST` | `/api/v1/businesses/:businessId/posters/generate` | Generate a promotional poster image and save locally. |
| `GET` | `/api/v1/posters/:posterId/file` | Serve poster image inline for browser preview (`<img>`). |
| `GET` | `/api/v1/posters/:posterId/download` | Serve poster image with `Content-Disposition: attachment` and increment `download_count`. |
| `DELETE` | `/api/v1/posters/:posterId` | Delete poster metadata and local image file. |

### 5.8 Campaign Results & Hindsight Memory (Owner: Member 3)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `POST` | `/api/v1/businesses/:businessId/campaigns/:campaignId/results` | Log manual campaign performance results and trigger Hindsight `Retain`. |
| `GET` | `/api/v1/businesses/:businessId/memory/logs` | View Hindsight memory sync logs and retained campaign learnings. |
| `POST` | `/api/v1/businesses/:businessId/memory/recall` | Query historical campaign memories relevant to a topic/product/channel. |
| `POST` | `/api/v1/businesses/:businessId/memory/reflect` | Synthesize long-term strategic lessons across past campaigns via Hindsight `Reflect`. |

> **Explicitly Excluded Endpoints:** There are NO endpoints for `/instagram/publish`, `/whatsapp/send`, `/campaigns/schedule`, or webhook receivers for auto-posting.

---

## 6. Request and Response JSON Formats

### 6.1 Standard Success & Error Envelopes

All JSON endpoints follow a uniform envelope so Member 1 can build one shared response/error handler:

**Success Envelope:**
```json
{
  "success": true,
  "data": { },
  "meta": {
    "timestamp": "2026-12-18T12:00:00.000Z"
  }
}
```

**Error Envelope (`4xx` / `5xx`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "budget must be a non-negative number",
    "details": [
      { "field": "budget", "issue": "Expected number >= 0" }
    ]
  }
}
```

---

### 6.2 Business Profile (`POST /api/v1/businesses`)

**Request:**
```json
{
  "name": "Brew & Bloom Cafe",
  "industry": "Food & Beverage",
  "description": "Specialty coffee bar and artisanal bakery in downtown Austin.",
  "targetAudience": "Young professionals and remote workers aged 22-38",
  "location": "Austin, TX",
  "brandTone": "warm, vibrant, modern",
  "currency": "USD",
  "monthlyMarketingBudget": 1200,
  "instagramHandle": "@brewandbloomatx",
  "whatsappBusinessNumber": "+1-512-555-0199"
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "Brew & Bloom Cafe",
    "industry": "Food & Beverage",
    "description": "Specialty coffee bar and artisanal bakery in downtown Austin.",
    "targetAudience": "Young professionals and remote workers aged 22-38",
    "location": "Austin, TX",
    "brandTone": "warm, vibrant, modern",
    "currency": "USD",
    "monthlyMarketingBudget": 1200,
    "instagramHandle": "@brewandbloomatx",
    "whatsappBusinessNumber": "+1-512-555-0199",
    "hindsightBankId": "gp-business-1",
    "createdAt": "2026-12-18T12:00:00Z"
  }
}
```

---

### 6.3 Sales Entry & Analytics

**Create Sale (`POST /api/v1/businesses/1/sales`):**
```json
{
  "saleDate": "2026-12-17",
  "productName": "Iced Matcha Latte",
  "category": "Beverages",
  "channel": "in_store",
  "quantity": 42,
  "unitPrice": 5.5,
  "notes": "Afternoon rush combo promo"
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "id": 104,
    "businessId": 1,
    "saleDate": "2026-12-17",
    "productName": "Iced Matcha Latte",
    "category": "Beverages",
    "channel": "in_store",
    "quantity": 42,
    "unitPrice": 5.5,
    "totalAmount": 231.0,
    "notes": "Afternoon rush combo promo"
  }
}
```

**Sales Analytics (`GET /api/v1/businesses/1/sales/analytics?startDate=2026-11-18&endDate=2026-12-18`):**
```json
{
  "success": true,
  "data": {
    "period": { "startDate": "2026-11-18", "endDate": "2026-12-18" },
    "summary": {
      "totalRevenue": 18450.0,
      "totalUnitsSold": 2410,
      "transactionCount": 312,
      "averageOrderValue": 59.13,
      "revenueGrowthPercent": 14.2
    },
    "dailyTrend": [
      { "date": "2026-12-15", "revenue": 610.5, "units": 82 },
      { "date": "2026-12-16", "revenue": 685.0, "units": 91 }
    ],
    "topProducts": [
      { "productName": "Iced Matcha Latte", "revenue": 4290.0, "units": 780 },
      { "productName": "Sourdough Croissant", "revenue": 3120.0, "units": 650 }
    ],
    "channelBreakdown": [
      { "channel": "in_store", "revenue": 13100.0, "sharePercent": 71.0 },
      { "channel": "whatsapp_manual", "revenue": 3250.0, "sharePercent": 17.6 },
      { "channel": "instagram_manual", "revenue": 2100.0, "sharePercent": 11.4 }
    ]
  }
}
```

---

### 6.4 AI Business Insights (`POST /api/v1/businesses/1/insights/generate`)

**Request:**
```json
{
  "startDate": "2026-11-18",
  "endDate": "2026-12-18",
  "focusArea": "Increase weekday afternoon beverage sales",
  "useHindsightMemory": true
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "id": 12,
    "businessId": 1,
    "summary": "Revenue rose 14.2% over the past 30 days, led by Iced Matcha Latte and manual WhatsApp pre-orders.",
    "recommendations": [
      {
        "title": "Launch 2-5 PM Matcha + Pastry Bundle",
        "rationale": "Afternoon beverage volume is strong while pastry attach rate drops after 11 AM.",
        "priority": "high",
        "expectedImpact": "+10-15% average ticket size"
      }
    ],
    "risks": [
      {
        "title": "High reliance on a single top SKU",
        "mitigation": "Cross-promote seasonal cold brew and combo boxes via WhatsApp broadcast copy."
      }
    ],
    "hindsightUsed": true,
    "createdAt": "2026-12-18T12:05:00Z"
  }
}
```

---

### 6.5 Influencer Recommendation & Price Negotiation

**Recommend Influencers (`POST /api/v1/businesses/1/influencers/recommend`):**
```json
{
  "goal": "Promote winter holiday pastry gift boxes",
  "maxBudget": 600,
  "preferredPlatform": "instagram",
  "location": "Austin, TX",
  "limit": 5
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "recommendations": [
      {
        "influencer": {
          "id": 7,
          "name": "Maya Lin",
          "handle": "@mayabitesatx",
          "platform": "instagram",
          "niche": "Food & Cafes",
          "location": "Austin, TX",
          "followersCount": 24500,
          "engagementRate": 5.4,
          "estimatedMinRate": 250,
          "estimatedMaxRate": 450
        },
        "matchScore": 92,
        "fitReason": "Strong Austin local foodie audience with 5.4% engagement within your $600 budget."
      }
    ]
  }
}
```

**Price Estimation & Negotiation (`POST /api/v1/businesses/1/influencers/7/negotiate`):**
```json
{
  "campaignGoal": "Holiday pastry box launch",
  "proposedDeliverables": ["1 Instagram Reel", "3 Story frames with link sticker"],
  "targetBudget": 350
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "recommendationId": 21,
    "influencerId": 7,
    "pricing": {
      "currency": "USD",
      "baselineCpmRate": 14.0,
      "estimatedFairPrice": 360,
      "recommendedOfferMin": 290,
      "recommendedOfferMax": 380
    },
    "negotiationPoints": [
      "Start with $300 + a complimentary holiday gift box ($45 retail value).",
      "Request usage rights for 30 days so you can repost content manually on your Instagram.",
      "Offer an optional performance perk: $50 bonus if promo code MAYA15 hits 20 redemptions."
    ],
    "manualOutreachDraft": "Hi Maya! We love your Austin cafe spotlights at @mayabitesatx. We're Brew & Bloom Cafe and would love to partner on our Holiday Pastry Box launch (1 Reel + 3 Stories)..."
  }
}
```

---

### 6.6 Campaign Generation (Instagram + WhatsApp + Poster Brief)

**Generate Campaign (`POST /api/v1/businesses/1/campaigns/generate`):**
```json
{
  "title": "Holiday Matcha & Pastry Box Promo",
  "goal": "seasonal_promo",
  "targetProduct": "Holiday Pastry Gift Box",
  "offerDetails": "15% off pre-orders placed before Dec 23",
  "targetChannels": ["instagram", "whatsapp"],
  "budget": 400,
  "generatePoster": true,
  "posterAspectRatio": "4:5",
  "posterStyle": "warm editorial coffee shop aesthetic"
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "campaign": {
      "id": 8,
      "businessId": 1,
      "title": "Holiday Matcha & Pastry Box Promo",
      "goal": "seasonal_promo",
      "status": "assets_ready",
      "targetChannels": ["instagram", "whatsapp"],
      "strategySummary": "Focus on scarcity ('pre-order before Dec 23') and gift convenience; past memory indicates 15% bundles outperform generic discounts.",
      "hindsightContextUsed": "Recalled Nov Autumn Box campaign: WhatsApp VIP list drove 2.3x higher conversion than generic posts."
    },
    "instagramContents": [
      {
        "id": 31,
        "channel": "instagram",
        "variantName": "Feed Post — Warm Storytelling",
        "headline": "Gifting made delicious",
        "bodyText": "Skip the last-minute stress. Our Holiday Pastry Gift Box pairs freshly baked sourdough croissants with ceremonial matcha treats—15% off when you pre-order by Dec 23.",
        "hashtags": ["#AustinEats", "#BrewAndBloom", "#HolidayGiftBox", "#SupportLocalATX"],
        "callToAction": "DM us 'HOLIDAY' or stop by before Dec 23 to reserve yours!",
        "tone": "warm"
      }
    ],
    "whatsappContents": [
      {
        "id": 32,
        "channel": "whatsapp",
        "variantName": "VIP Customer Broadcast (Manual Copy)",
        "headline": "Early Access: 15% Off Holiday Boxes",
        "bodyText": "Hi! Brew & Bloom here — as one of our regulars, you get early access to our Holiday Pastry Gift Boxes at 15% off if you reply to reserve before Dec 23. Reply BOX to see flavors!",
        "hashtags": [],
        "callToAction": "Reply BOX to reserve",
        "tone": "friendly"
      }
    ],
    "poster": {
      "id": 15,
      "title": "Holiday Matcha & Pastry Box Promo — 4:5",
      "aspectRatio": "4:5",
      "previewUrl": "/api/v1/posters/15/file",
      "downloadUrl": "/api/v1/posters/15/download"
    },
    "manualPublishingReminder": "Auto-posting is disabled. Download your poster and copy captions/messages to publish manually on Instagram and WhatsApp."
  }
}
```

---

### 6.7 Promotional Poster Generation (`POST /api/v1/businesses/1/posters/generate`)

**Request:**
```json
{
  "campaignId": 8,
  "title": "Holiday Box Story Variant",
  "headlineText": "15% OFF HOLIDAY GIFT BOXES",
  "subheadlineText": "Pre-order by Dec 23 • Brew & Bloom Cafe",
  "aspectRatio": "9:16",
  "stylePreset": "minimalist warm cream and emerald"
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "id": 16,
    "businessId": 1,
    "campaignId": 8,
    "title": "Holiday Box Story Variant",
    "aspectRatio": "9:16",
    "imageProvider": "configured-image-provider",
    "previewUrl": "/api/v1/posters/16/file",
    "downloadUrl": "/api/v1/posters/16/download",
    "downloadCount": 0,
    "createdAt": "2026-12-18T12:12:00Z"
  }
}
```

---

### 6.8 Log Campaign Results -> Hindsight Memory (`POST /api/v1/businesses/1/campaigns/8/results`)

**Request:**
```json
{
  "channelUsed": "both",
  "impressions": 4800,
  "clicksOrInquiries": 145,
  "conversions": 38,
  "revenueGenerated": 1710.0,
  "actualSpend": 380.0,
  "reportedPeriod": "2026-12-18 to 2026-12-24",
  "qualitativeNotes": "WhatsApp VIP message generated 27 of the 38 orders; 4:5 poster had strong saves on Instagram."
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "result": {
      "id": 5,
      "campaignId": 8,
      "roiPercentage": 350.0,
      "hindsightRetained": true
    },
    "memorySync": {
      "status": "success",
      "bankId": "gp-business-1",
      "message": "Campaign performance and qualitative learnings retained in Hindsight Memory."
    }
  }
}
```

---

### 6.9 Memory Recall & Reflect (`POST /api/v1/businesses/1/memory/reflect`)

**Request:**
```json
{
  "query": "Which promotional channels and offer structures produced the best ROI for holiday or seasonal campaigns?"
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "bankId": "gp-business-1",
    "source": "hindsight",
    "answer": "Across recorded campaigns, manual WhatsApp VIP broadcasts paired with 15% bundle pre-orders delivered higher conversion rates than standalone discount posts, while 4:5 Instagram posters drove stronger saves.",
    "supportingEvidence": [
      {
        "text": "Holiday Matcha & Pastry Box Promo achieved 350% ROI; 27 of 38 orders came from WhatsApp VIP message.",
        "sourceType": "campaign_result"
      }
    ],
    "fallbackUsed": false
  }
}
```

---

## 7. Frontend Page List

**Owner:** Member 1 (React + Vite + Tailwind CSS).  
Every page consumes `/api/v1/*` endpoints and enforces manual-only publishing UX.

| # | Route | Page Component | Key Features & UI Sections | Primary API Dependencies |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `/` | `DashboardPage.jsx` | Business KPI cards (Revenue, Growth, Active Campaigns, Downloaded Posters), sales mini-chart, latest AI insight banner, quick actions. | `GET /dashboard` |
| 2 | `/profile` | `BusinessProfilePage.jsx` | Create/edit business profile, industry, brand tone, budget, target audience, IG/WhatsApp reference handles (display-only, not OAuth). | `GET/POST/PUT /businesses` |
| 3 | `/sales` | `SalesAnalyticsPage.jsx` | Single sale entry form, CSV bulk import modal, filterable ledger table, daily/weekly revenue & channel charts, top-products breakdown. | `GET/POST/DELETE /sales`, `GET /sales/analytics` |
| 4 | `/insights` | `AiInsightsPage.jsx` | Date-range & focus-area selector, "Generate AI Insights" action, structured recommendations/risks cards, indicator showing whether Hindsight memory informed the insight. | `GET /insights`, `POST /insights/generate` |
| 5 | `/influencers` | `InfluencerDiscoveryPage.jsx` | Filterable influencer directory (niche, location, follower range, platform), "AI Match for My Business" button, price-estimation & negotiation drawer with manual outreach copy button, shortlist status tracker. | `GET /influencers`, `POST /influencers/recommend`, `POST .../negotiate`, `GET/PATCH .../shortlist` |
| 6 | `/campaigns` | `CampaignStudioPage.jsx` | Campaign list with manual status badges + New Campaign Generator wizard (goal, product, offer, IG/WhatsApp content target checkboxes, optional instant poster generation). | `GET /campaigns`, `POST /campaigns/generate` |
| 7 | `/campaigns/:campaignId` | `CampaignDetailPage.jsx` | Strategy summary, **Instagram Captions & Hashtags** panel with one-click copy, **WhatsApp Promotional Messages** panel with one-click copy, linked **Poster Preview + Download** button, manual status toggle ("Mark as Manually Published"), and **Log Campaign Results** modal (feeds Hindsight). Clear banner: *"Manual Publishing Only — Download assets & copy text to post yourself."* | `GET /campaigns/:id`, `PATCH .../status`, `POST .../contents/regenerate`, `POST .../results` |
| 8 | `/posters` | `PosterGalleryPage.jsx` | Standalone promotional poster generator (aspect ratio `1:1`, `4:5`, `9:16`, style presets), poster grid preview, explicit **Download PNG** button, download counter, delete option. | `GET/POST /posters`, `GET /posters/:id/file`, `GET /posters/:id/download` |
| 9 | `/memory` | `MemoryInsightsPage.jsx` | Hindsight Memory explorer: "Ask Memory (Reflect)" & "Search Past Learnings (Recall)" panels, campaign outcome history, and sync status log (`success` / `skipped_offline`). | `GET /memory/logs`, `POST /memory/recall`, `POST /memory/reflect` |

---

## 8. Backend Module List

| Module File | Owner | Responsibility |
| :--- | :--- | :--- |
| `src/server.js` & `src/app.js` | **Member 2** | Express bootstrap, CORS, JSON parsing, route mounting, graceful shutdown. |
| `src/config/env.js` & `src/config/db.js` | **Member 2** | Environment variable validation, SQLite connection (`better-sqlite3`), WAL & FK pragmas. |
| `src/db/schema.sql` & `src/db/migrate.js` | **Member 2** | Table DDL creation and idempotent schema initialization. |
| `src/middleware/validateRequest.js`, `errorHandler.js`, `asyncHandler.js` | **Member 2** | Input validation, centralized error-to-HTTP mapping, uniform JSON error responses. |
| `src/services/businessService.js` (+ route/controller) | **Member 2** | Business profile CRUD and deterministic `hindsight_bank_id` assignment. |
| `src/services/salesService.js` & `utils/csvParser.js` (+ route/controller) | **Member 2** | Sales CRUD, CSV import validation, SQL aggregations for trends/channels/top SKUs. |
| `src/services/insightsService.js` & `prompts/insightsPrompts.js` (+ route/controller) | **Member 2** | Combines sales analytics + optional Hindsight context (`hindsightService`) -> structured LLM insights. |
| `src/services/dashboardService.js` (+ route/controller) | **Member 2** | Aggregates KPIs, recent campaigns, posters, and insights for the home dashboard. |
| `src/services/llmClient.js` | **Member 2** | Provider-agnostic LLM wrapper (structured JSON output enforcement, timeout, retries). |
| `src/services/imageGenService.js` & `utils/fileStorage.js` (+ `poster*` route/controller) | **Member 2** | Calls image-generation service, saves images in `backend/storage/posters/`, streams previews and `Content-Disposition: attachment` downloads. |
| `src/db/seeds/influencers.seed.json` & `seedRunner.js` | **Member 3** | Realistic, structured influencer dataset across niches, locations, follower tiers, and pricing tiers. |
| `src/services/influencerService.js`, `utils/pricingCalculator.js`, `prompts/negotiationPrompts.js` (+ route/controller) | **Member 3** | Influencer filtering/ranking, deterministic CPM/CPE baseline price calculation, AI negotiation scripts & manual outreach drafts. |
| `src/services/campaignContentService.js` & `prompts/campaignPrompts.js` (+ `campaign*` route/controller) | **Member 3** | Campaign strategy generation, **Instagram captions/hashtags**, **WhatsApp promo messages**, poster prompt creation (delegates rendering to Member 2's `imageGenService`), and manual result recording. |
| `src/services/hindsightService.js` & `prompts/memoryPrompts.js` (+ `memory*` route/controller) | **Member 3** | Encapsulates Hindsight Memory operations (`retain`, `recall`, `reflect`), bank mapping, audit logging into `hindsight_sync_logs`, and SQLite fallback when offline. |
| `backend/tests/**` | **Member 3** | Unit tests (pricing, CSV/parsers, mocked Hindsight/LLM) and Supertest API integration tests against isolated test SQLite DBs. |

---

## 9. Hindsight Integration Architecture

### 9.1 Role of Hindsight in GrowthPilot AI

Hindsight serves as GrowthPilot AI's **long-term campaign learning layer**, complementing SQLite's structured transactional records:
* **SQLite** stores exact metrics, numbers, generated copy, and poster metadata (source of truth for tables, dashboards, and ROI math).
* **Hindsight** extracts and connects unstructured learnings across campaigns—such as *"WhatsApp VIP broadcasts outperformed generic Instagram discounts for local seasonal gift boxes"* or *"4:5 warm-toned posters drove higher saves than text-heavy graphics"*—so future recommendations improve over time.

### 9.2 Memory Bank Isolation & Conceptual Operations

Each business profile maps to a dedicated Hindsight Memory Bank (`businesses.hindsight_bank_id`, e.g., `gp-business-1`), preventing cross-business data leakage.

```mermaid
sequenceDiagram
    participant User as Business Owner (UI)
    participant CampSvc as campaignContentService.js (M3)
    participant InsightSvc as insightsService.js (M2)
    participant Adapter as hindsightService.js (M3)
    participant SQLite as SQLite (hindsight_sync_logs)
    participant HS as Hindsight Memory Server

    Note over User,HS: 1. Learning Loop (After Manual Campaign Publishing)
    User->>CampSvc: POST /campaigns/:id/results (impressions, revenue, spend, notes)
    CampSvc->>SQLite: Save campaign_results (compute ROI)
    CampSvc->>Adapter: retainCampaignOutcome(bankId, campaignSummary + metrics + notes)
    Adapter->>HS: [Retain] Store campaign outcome & learnings
    HS-->>Adapter: Accepted / Extracted
    Adapter->>SQLite: Log status='success' in hindsight_sync_logs & set hindsight_retained=1

    Note over User,HS: 2. Retrieval & Reasoning Loop (Next Campaign or Insights)
    User->>CampSvc: POST /campaigns/generate (or POST /insights/generate)
    CampSvc->>Adapter: recallRelevantLearnings(bankId, goal, product, channels)
    Adapter->>HS: [Recall / Reflect] Query relevant historical campaign memories
    HS-->>Adapter: Ranked memories / synthesized takeaways
    Adapter->>SQLite: Log recall/reflect audit entry
    Adapter-->>CampSvc: Return memory context (or SQLite fallback if offline)
    CampSvc->>User: Generate tailored campaign + IG/WhatsApp copy informed by past results
```

### 9.3 Internal Adapter Boundary (No Invented SDK Methods)

To keep the rest of the codebase insulated from external Hindsight API changes, **all Hindsight communication lives strictly inside `backend/src/services/hindsightService.js` (owned by Member 3)**. Internal GrowthPilot AI services only call domain-level wrapper functions:
* `ensureBusinessBank(business)` — Provisions/validates the business's isolated memory bank if required by the Hindsight server.
* `retainCampaignOutcome(business, campaign, result)` — Converts campaign brief, channels used, ROI, and qualitative notes into a structured natural-language memory record and persists it via Hindsight's retain mechanism.
* `recallCampaignContext(business, queryContext)` — Retrieves relevant past campaign memories before generating a new campaign or AI business insight.
* `reflectOnMarketingHistory(business, question)` — Synthesizes cross-campaign strategic recommendations for the Memory Insights page.

### 9.4 Actual Integration Requirements & Official Documentation Needed

> **Important Rule:** SDK method names, exact parameter shapes, and HTTP routes are **not assumed or invented** here. Before Member 3 writes `hindsightService.js`, Member 3 must consult the official Hindsight documentation and record verified signatures in `docs/HINDSIGHT_SETUP.md`.

**Deployment & Runtime Requirements:**
1. **Hindsight Service Runtime:** Running Hindsight server instance (self-hosted via Docker/local service at `HINDSIGHT_API_URL`, e.g., `http://localhost:8888`, or a hosted Hindsight endpoint) plus an API key if authentication is enabled (`HINDSIGHT_API_KEY`).
2. **LLM Backing for Hindsight:** Hindsight's internal fact-extraction (`Retain`) and synthesis (`Reflect`) pipelines require a configured LLM provider key on the Hindsight server side.
3. **Node.js Client vs. REST HTTP:** Evaluate the official TypeScript/Node.js package (`@vectorize-io/hindsight-client`) vs. direct REST HTTP calls from Express (`fetch`), confirming CommonJS/ESM compatibility with the backend's Node version.
4. **Timeout & Non-Blocking Behavior:** Configure strict HTTP timeouts (e.g., 5–8 seconds) and graceful fallback:
   * If Hindsight is unreachable during `retain`, record `status = 'skipped_offline'` (or `'failed'`) in `hindsight_sync_logs` and keep `campaign_results.hindsight_retained = 0` so the user's result save never fails and can be retried later.
   * If Hindsight is unreachable during `recall`/`reflect`, fall back to querying recent `campaign_results` + `hindsight_sync_logs.payload_summary` from SQLite and return `fallbackUsed: true` to the frontend.

**Official Documentation Checklist Member 3 Must Verify Before Coding:**
1. **Official Hindsight Docs & Repo:** Installation, Docker Compose / self-hosting requirements, and Postgres/`pgvector` dependencies (if self-hosting).
2. **`@vectorize-io/hindsight-client` TypeScript/JS Reference (`.d.ts` / README):** Exact constructor options, method signatures (object vs. positional arguments) for `retain`, `recall`, `reflect`, and bank management.
3. **HTTP REST API Specification (if calling via `fetch`):** Exact endpoints, headers, request body schemas, and response payload shapes.
4. **Bank Provisioning & Lifecycle:** Whether banks are auto-created on first `retain` or require an explicit create-bank call with mission/disposition configuration.
5. **Async Ingestion Semantics:** Whether `retain` completes synchronously or queues background extraction, and how quickly newly retained campaign results become queryable via `recall`/`reflect`.
6. **Error Codes & Rate Limits:** Standard HTTP error payloads for retries and offline fallback handling.

---

## 10. Development Order and Integration Dependencies

### 10.1 Dependency Graph

```mermaid
flowchart LR
    P0["Phase 0: Contracts, Env & Schema Freeze\n(M1 + M2 + M3)"] --> P1A["Phase 1A: Express + SQLite + Business/Sales\n(M2)"]
    P0 --> P1B["Phase 1B: Influencer Seed + Hindsight Verification\n(M3)"]
    P0 --> P1C["Phase 1C: React Shell + Mocked API Client\n(M1)"]
    
    P1A --> P2A["Phase 2A: LLM Insights + Poster Image Gen\n(M2)"]
    P1B --> P2B["Phase 2B: Influencer Matching/Negotiation + Hindsight Adapter\n(M3)"]
    
    P2A --> P3["Phase 3: Campaign Generator (IG + WhatsApp + Poster Handoff + Results->Hindsight)\n(M3 + M2)"]
    P2B --> P3
    P1C --> P3
    
    P3 --> P4["Phase 4: Frontend-Backend Integration & Memory UI\n(M1 leads, M2 + M3 support)"]
    P4 --> P5["Phase 5: Automated Tests, Manual Restriction Audit & Demo Polish\n(M3 tests, all review)"]
```

### 10.2 Phased Development Plan

#### Phase 0 — Contract Freeze & Environment Setup (All 3 Members)
* **Deliverables:**
  * Approve `docs/PROJECT_ARCHITECTURE.md`.
  * Finalize `.env.example` keys for backend (`PORT`, `SQLITE_DB_PATH`, `LLM_API_KEY`, `LLM_MODEL`, `IMAGE_GEN_API_KEY`, `HINDSIGHT_API_URL`, `HINDSIGHT_API_KEY`, `POSTER_STORAGE_DIR`) and frontend (`VITE_API_BASE_URL`).
  * **Member 3** verifies Hindsight official docs & local/hosted connectivity (`docs/HINDSIGHT_SETUP.md`).
  * **Member 2** creates `schema.sql` and verifies `migrate.js` with **Member 3**'s review on influencer/campaign/memory tables.
* **Exit Gate:** Shared JSON contracts frozen so Member 1 can build UI against mock fixtures while Members 2 & 3 build endpoints.

#### Phase 1 — Parallel Foundation
* **Member 2:** Build Express server (`app.js`, `server.js`, `db.js`, middleware), `/health`, Business Profile CRUD, Sales Entry + CSV import + deterministic `/sales/analytics`.
* **Member 3:** Build `influencers.seed.json` + `seedRunner.js`, `pricingCalculator.js`, `GET /influencers`, and prototype `hindsightService.js` against verified Hindsight API.
* **Member 1:** Scaffold Vite + React + Tailwind CSS app, layout shell, `BusinessContext`, `api/client.js`, Business Profile page, and Sales & Analytics page (initially mockable, switching to Member 2's endpoints as soon as ready).

#### Phase 2 — AI Core & Influencer Intelligence
* **Member 2:** Build `llmClient.js`, `insightsService.js` (`POST /insights/generate`), `dashboardService.js`, and `imageGenService.js` (`POST /posters/generate`, `/file`, `/download`).
* **Member 3:** Build `influencerService.js` (`recommend`, `negotiate`, `shortlist`), and finalize `hindsightService.js` (`retain`, `recall`, `reflect` + `hindsight_sync_logs` fallback).
* **Member 1:** Build Dashboard, AI Insights, Influencer Discovery (with Negotiation Drawer), and Poster Gallery (with explicit download verification).

#### Phase 3 — Campaign Studio & Hindsight Feedback Loop
* **Member 3 (with Member 2):** Build `campaignContentService.js` (`POST /campaigns/generate` producing strategy + Instagram captions/hashtags + WhatsApp promo copy + calling Member 2's `imageGenService.js` for poster creation, plus `hindsightService.recallCampaignContext()`).
* **Member 3:** Build `POST /campaigns/:id/results` + Hindsight `Retain` trigger and `POST /memory/recall` + `POST /memory/reflect`.
* **Member 2:** Wire optional Hindsight memory context into `insightsService.js` via Member 3's `hindsightService.js`.
* **Member 1:** Build Campaign Studio, Campaign Detail page (with Copy buttons, Poster Download button, manual status transitions, and Log Results modal), and Memory Insights page.

#### Phase 4 — Full Integration & End-to-End Verification
* **Member 1 (Integration Lead):** Connect all 9 pages to live Express APIs, eliminate mocks, verify binary poster download across browsers, and check all error/loading states.
* **Member 2 & Member 3:** Resolve payload mismatches, edge-case validation errors, and LLM JSON parsing resilience.

#### Phase 5 — Testing & Compliance Audit
* **Member 3 (Testing Lead):** Complete unit tests (`pricingCalculator`, `salesService`, `campaignParser`, mocked `hindsightService`) and integration tests (`businessSales`, `influencers`, `campaigns`) using isolated temp SQLite databases.
* **All Members — Restriction Audit:** Verify zero auto-posting, zero auto-messaging, zero scheduling endpoints/cron jobs, and verify manual download + copy workflows end to end.

### 10.3 Integration Handoff Checkpoints

| Dependency | Provider | Consumer | Handoff Artifact / Contract |
| :--- | :--- | :--- | :--- |
| SQLite tables & `db.js` helper | Member 2 | Member 3 | `schema.sql` + `db.js` exported handle |
| Shared `llmClient.js` (`generateStructuredJson`) | Member 2 | Member 3 | Typed/documented function signature & error format |
| Poster generation (`createPosterForCampaign`) | Member 2 | Member 3 | Input brief (`businessId`, `campaignId`, `prompt`, `aspectRatio`) -> `{ posterId, previewUrl, downloadUrl }` |
| Memory context (`recallCampaignContext`) | Member 3 | Member 2 | Input (`businessId`, `topic`) -> `{ memoriesText, fallbackUsed }` |
| All `/api/v1/*` REST contracts | Members 2 & 3 | Member 1 | Section 5 & Section 6 JSON envelopes + `/health` |
