# GrowthPilot AI — Implementation Notes & Decision Log

> **Created During:** Phase 1 (Architecture & Contract Reconciliation)  
> **Development Mode:** Solo Developer (local single-machine setup, Node.js v22.19.0 / npm 10.9.3)  
> **Primary Specifications:** [PROJECT_ARCHITECTURE.md](file:///Users/rakshithsaivangala/GrowthPilot-AI/docs/PROJECT_ARCHITECTURE.md) & [API_CONTRACTS.md](file:///Users/rakshithsaivangala/GrowthPilot-AI/docs/API_CONTRACTS.md)

---

## 1. Document Conflicts Identified & Resolutions

| # | Conflict Area | `PROJECT_ARCHITECTURE.md` | `API_CONTRACTS.md` / Solo Spec | Impact | Resolution Adopted |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Authentication & User Scoping** | No `users` table or `/auth/*` endpoints; single-workspace local mode. | Defines `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` with JWT + `token_version`, and requires `users` + `businesses.user_id` ownership checks. | Every `:businessId` and `:posterId` route must enforce user ownership; frontend needs Login, Register, and protected routes. | **Prefer `API_CONTRACTS.md`:** Add `users` table and `businesses.user_id` FK in `schema.sql`, plus `authMiddleware` and `businessOwnership` middleware. |
| 2 | **Business Profile Fields** | `businesses` table uses `industry`; omits `contact_email` and `contact_phone`. | Business APIs use `category`, `contactEmail`, `contactPhone` alongside `location`, `description`, `targetAudience`, `brandTone`, `currency`, `monthlyMarketingBudget`. | Form fields and DB columns would mismatch if not reconciled. | Add `contact_email` and `contact_phone` to `businesses` table; store `category` in `industry` (or `category` column) and accept/return `category` in JSON DTOs. |
| 3 | **Sales Record Columns** | `sales_records` has `quantity`, `unit_price`, `total_amount` (no `orders_count`). | Sales APIs require `ordersCount` and `revenue` (`totalAmount`). | Analytics for `totalOrders` and `averageOrderValue` require an explicit orders count per record. | Add `orders_count INTEGER NOT NULL DEFAULT 1` to `sales_records`; map `total_amount <-> revenue` consistently in `salesService.js`. |
| 4 | **AI Insights Schema** | `business_insights` has `summary`, `recommendations_json`, `risks_json`. | `/insights/generate` returns `salesAnalysis`, `salesPeriods` (`strongPeriods`, `weakPeriods`), `growthInsights`, `marketingRecommendations`, and `risks` (and prompt asks for `suggestedCampaigns` + uncertainty notes). | Stored insight records must retain all structured sections for retrieval on `/insights` and `/dashboard`. | Add `analysis_payload_json` (or store full structured JSON in `business_insights`) while keeping `summary` for quick listing/dashboard use. |
| 5 | **Campaign Update & Content Routes** | Listed `PATCH /campaigns/:id/status` and `POST /campaigns/:id/contents/regenerate`. | Defines `PUT /campaigns/:campaignId` (updates fields & status) and channel-specific `POST .../contents/instagram` and `POST .../contents/whatsapp`. | Route mismatch between frontend and backend if both aren't aligned. | **Prefer `API_CONTRACTS.md`:** Implement `PUT /campaigns/:campaignId`, `POST .../contents/instagram`, and `POST .../contents/whatsapp`. |
| 6 | **Campaign Result Metrics** | `campaign_results` has `impressions`, `clicks_or_inquiries`, `conversions`, `revenue_generated`, `actual_spend`. | Section 9 uses `reach`, `views`, `clicks`, `enquiries`, `orders`, `revenue`, `campaignCost` (prompt also mentions optional `likes`, `comments`, `shares`). | Field mapping errors in forms, ROI calculation, and DB inserts. | Align `campaign_results` columns with `API_CONTRACTS.md` (`reach`, `views`, `clicks`, `enquiries`, `orders`, `revenue`, `campaign_cost`) plus optional `likes`, `comments`, `shares` (default `0`). |
| 7 | **Poster Binary Auth vs `<img>` Tags** | Frontend `PosterPreviewCard` displays `/api/v1/posters/:id/file`. | Contract marks `/posters/:id/file` and `/posters/:id/download` as requiring `Authorization: Bearer <token>`. | Plain `<img src="...">` and `<a href="...">` do not send `Authorization` headers. | Keep contract unchanged: frontend `posterApi.js` fetches `/file` and `/download` via Axios with `responseType: 'blob'` and uses `URL.createObjectURL(blob)` for preview & download. |
| 8 | **Frontend Page Count (9 vs 19)** | Section 7 lists 9 consolidated pages. | Solo project spec Section 5 requires 19 distinct pages (Login, Register, Dashboard, Profile, Sales Management, Sales Analytics, AI Insights, Influencer Discovery, Shortlist, Negotiation, Campaign Generator, Campaign Details, Poster Generator, Poster Gallery, IG Generator, WA Generator, Campaign Performance, Hindsight Memory, Settings). | Router structure and sidebar navigation expand from 9 to 19 routes. | Implement all 19 dedicated pages in `frontend/src/pages/` consuming the frozen `/api/v1/*` contract without inventing extra backend endpoints. |
| 9 | **Team Ownership vs Solo Mode** | Docs partition tasks across Member 1, 2, 3. | Solo developer implements the entire repo sequentially on one local machine. | No multi-developer coordination needed; modular boundaries remain clean. | Retain modular code structure from `PROJECT_ARCHITECTURE.md`; execute sequentially across Phases 1–11. |

---

## 2. Unresolved Implementation Decisions (To Confirm Before/During Phase Execution)

1. **LLM Provider Configuration (`Phase 5`):**
   - Which provider will be used locally? Proposed design: support OpenAI-compatible Chat Completions (`LLM_PROVIDER=openai`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`) and Google Gemini (`LLM_PROVIDER=gemini`, `LLM_API_KEY`, `LLM_MODEL`) in `llmClient.js` via `.env`.
2. **Poster Image Renderer & Fallback (`Phase 8`):**
   - The system requires an external image-generation provider for artwork/backgrounds **plus** a deterministic text-overlay renderer (with a local template fallback when no image API key is set).
   - Proposed stack: `@resvg/resvg-js` or `sharp` (SVG-to-PNG deterministic layout engine) for crisp typography, brand colors, offer/price/contact rendering, and background image compositing into real `.png` files. Will verify native compatibility on macOS Node v22 in Phase 8 (or Phase 2 setup).
3. **Hindsight Local Runtime (`Phase 9`):**
   - Local environment check found `docker` is **not** installed, while `python3` (v3.13) and `node` (v22.19.0) are installed.
   - Before implementing `hindsightService.js`, we must verify official Hindsight documentation for:
     - Whether to run Hindsight via local Python/Node package (`hindsight-api` / `hindsight-node`), Docker Desktop (if installed later), or hosted Hindsight Cloud (`HINDSIGHT_API_URL` + `HINDSIGHT_API_KEY`).
     - Exact verified `@vectorize-io/hindsight-client` / REST signatures (recorded in `docs/HINDSIGHT_SETUP.md` before coding Phase 9).
4. **Settings Page Data (`Phase 10`):**
   - Since `API_CONTRACTS.md` does not define a `/settings` endpoint, the `Settings` page will combine `GET /auth/me`, `POST /auth/logout`, `GET /businesses`, `GET /health` (service & Hindsight status), and client-side display preferences.
5. **JWT Secret & Token Expiry (`Phase 3`):**
   - Use `JWT_SECRET` (required in `.env`, with clear startup check) and `JWT_EXPIRES_IN=7d` by default.
