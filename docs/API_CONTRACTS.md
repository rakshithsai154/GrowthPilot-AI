# GrowthPilot AI — Shared API Contracts

> **Document Status:** Frozen API Contract Specification (Planning Stage — No Application Code Implemented)  
> **Reference Architecture:** [PROJECT_ARCHITECTURE.md](file:///Users/rakshithsaivangala/GrowthPilot-AI/docs/PROJECT_ARCHITECTURE.md)  
> **Base URL:** `/api/v1` (Local Dev: `http://localhost:4000/api/v1`, proxied by Vite at `/api/v1`)  
> **Content-Type:** `application/json` (except poster image binary preview/download endpoints)

---

## Global Contract Conventions

### Hard Scope & Manual-Only Guardrails
1. **No automatic Instagram posting, WhatsApp messaging, campaign publishing, or social media scheduling.**
2. **No automatic influencer outreach, DMs, emails, or payment processing.**
3. **Instagram and WhatsApp endpoints only generate copy/hashtags** for manual copy-and-paste by the user.
4. **Poster endpoints generate and store actual image files** (PNG/WebP) locally and expose explicit browser preview and binary attachment download routes.
5. **Campaign results are entered manually** by the user; no external social media analytics APIs are called.

### Standard Success Envelope
All JSON endpoints return:
```json
{
  "success": true,
  "data": {},
  "meta": {
    "timestamp": "2026-12-18T12:00:00.000Z"
  }
}
```

### Standard Authentication Header
Protected endpoints require a JWT Bearer token returned by `/api/v1/auth/login` or `/api/v1/auth/register`:
```text
Authorization: Bearer <jwt_token>
```

### Ownership & Integration Note (Alignment with `PROJECT_ARCHITECTURE.md`)
* **Member 1** consumes all endpoints via `frontend/src/api/*` and builds UI against these exact payloads.
* **Member 2** owns Authentication, System Health, Business, Sales, AI Business Analysis (Insights), Posters, and Dashboard endpoints, plus shared middleware (`authMiddleware.js`, `validateRequest.js`, `errorHandler.js`) and core helpers (`llmClient.js`, `imageGenService.js`).
  * *Auth-to-Business Scoping Note:* Member 2 adds a `users` table (`id, name, email, password_hash, token_version, created_at, updated_at`) and links `businesses.user_id` (foreign key to `users.id`) in `schema.sql` during Phase 0/1 so every `:businessId` route enforces ownership for the authenticated user.
* **Member 3** owns Influencer, Campaign Strategy, Instagram & WhatsApp Content, Campaign Results, and Hindsight Memory endpoints, plus `influencers.seed.json` and `hindsightService.js`.

---

## Endpoint Summary & Ownership Index

| Section | Endpoint | Method | Owner / Backend Module |
| :--- | :--- | :--- | :--- |
| **0. Health** | `/api/v1/health` | `GET` | **Member 2** (`routes/index.js`) |
| **1. Auth** | `/api/v1/auth/register` | `POST` | **Member 2** (`authController.js` / `authService.js`) |
| **1. Auth** | `/api/v1/auth/login` | `POST` | **Member 2** (`authController.js` / `authService.js`) |
| **1. Auth** | `/api/v1/auth/me` | `GET` | **Member 2** (`authController.js` / `authService.js`) |
| **1. Auth** | `/api/v1/auth/logout` | `POST` | **Member 2** (`authController.js` / `authService.js`) |
| **2. Business** | `/api/v1/businesses` | `POST` | **Member 2** (`businessController.js` / `businessService.js`) |
| **2. Business** | `/api/v1/businesses` | `GET` | **Member 2** (`businessController.js` / `businessService.js`) |
| **2. Business** | `/api/v1/businesses/:businessId` | `GET` | **Member 2** (`businessController.js` / `businessService.js`) |
| **2. Business** | `/api/v1/businesses/:businessId` | `PUT` | **Member 2** (`businessController.js` / `businessService.js`) |
| **3. Sales** | `/api/v1/businesses/:businessId/sales` | `POST` | **Member 2** (`salesController.js` / `salesService.js`) |
| **3. Sales** | `/api/v1/businesses/:businessId/sales/import` | `POST` | **Member 2** (`salesController.js` / `salesService.js`) |
| **3. Sales** | `/api/v1/businesses/:businessId/sales` | `GET` | **Member 2** (`salesController.js` / `salesService.js`) |
| **3. Sales** | `/api/v1/businesses/:businessId/sales/:saleId` | `PUT` | **Member 2** (`salesController.js` / `salesService.js`) |
| **3. Sales** | `/api/v1/businesses/:businessId/sales/:saleId` | `DELETE` | **Member 2** (`salesController.js` / `salesService.js`) |
| **3. Sales** | `/api/v1/businesses/:businessId/sales/analytics` | `GET` | **Member 2** (`salesController.js` / `salesService.js`) |
| **4. AI Analysis** | `/api/v1/businesses/:businessId/insights/generate` | `POST` | **Member 2** (`insightsController.js` / `insightsService.js`) |
| **4. AI Analysis** | `/api/v1/businesses/:businessId/insights` | `GET` | **Member 2** (`insightsController.js` / `insightsService.js`) |
| **5. Influencers** | `/api/v1/influencers` | `GET` | **Member 3** (`influencerController.js` / `influencerService.js`) |
| **5. Influencers** | `/api/v1/businesses/:businessId/influencers/recommend` | `POST` | **Member 3** (`influencerController.js` / `influencerService.js`) |
| **5. Influencers** | `/api/v1/businesses/:businessId/influencers/:influencerId/negotiate` | `POST` | **Member 3** (`influencerController.js` / `influencerService.js`) |
| **5. Influencers** | `/api/v1/businesses/:businessId/influencers/shortlist` | `GET` | **Member 3** (`influencerController.js` / `influencerService.js`) |
| **5. Influencers** | `/api/v1/businesses/:businessId/influencers/shortlist/:recId` | `PATCH` | **Member 3** (`influencerController.js` / `influencerService.js`) |
| **6. Campaigns** | `/api/v1/businesses/:businessId/campaigns` | `POST` | **Member 3** (`campaignController.js` / `campaignContentService.js`) |
| **6. Campaigns** | `/api/v1/businesses/:businessId/campaigns` | `GET` | **Member 3** (`campaignController.js` / `campaignContentService.js`) |
| **6. Campaigns** | `/api/v1/businesses/:businessId/campaigns/:campaignId` | `GET` | **Member 3** (`campaignController.js` / `campaignContentService.js`) |
| **6. Campaigns** | `/api/v1/businesses/:businessId/campaigns/:campaignId` | `PUT` | **Member 3** (`campaignController.js` / `campaignContentService.js`) |
| **6. Campaigns** | `/api/v1/businesses/:businessId/campaigns/generate` | `POST` | **Member 3** (`campaignController.js` / `campaignContentService.js`) |
| **7. Posters** | `/api/v1/businesses/:businessId/posters/generate` | `POST` | **Member 2** (`posterController.js` / `imageGenService.js`) |
| **7. Posters** | `/api/v1/businesses/:businessId/posters` | `GET` | **Member 2** (`posterController.js` / `imageGenService.js`) |
| **7. Posters** | `/api/v1/posters/:posterId` | `GET` | **Member 2** (`posterController.js` / `imageGenService.js`) |
| **7. Posters** | `/api/v1/posters/:posterId/file` | `GET` | **Member 2** (`posterController.js` / `imageGenService.js`) |
| **7. Posters** | `/api/v1/posters/:posterId/download` | `GET` | **Member 2** (`posterController.js` / `imageGenService.js`) |
| **7. Posters** | `/api/v1/posters/:posterId` | `DELETE` | **Member 2** (`posterController.js` / `imageGenService.js`) |
| **8. IG & WA Content** | `/api/v1/businesses/:businessId/campaigns/:campaignId/contents/instagram` | `POST` | **Member 3** (`campaignController.js` / `campaignContentService.js`) |
| **8. IG & WA Content** | `/api/v1/businesses/:businessId/campaigns/:campaignId/contents/whatsapp` | `POST` | **Member 3** (`campaignController.js` / `campaignContentService.js`) |
| **9. Results** | `/api/v1/businesses/:businessId/campaigns/:campaignId/results` | `POST` | **Member 3** (`campaignController.js` / `campaignContentService.js`) |
| **9. Results** | `/api/v1/businesses/:businessId/campaigns/:campaignId/results` | `GET` | **Member 3** (`campaignController.js` / `campaignContentService.js`) |
| **9. Results** | `/api/v1/businesses/:businessId/campaigns/:campaignId/results/:resultId` | `PUT` | **Member 3** (`campaignController.js` / `campaignContentService.js`) |
| **10. Hindsight** | `/api/v1/businesses/:businessId/memory/retain` | `POST` | **Member 3** (`memoryController.js` / `hindsightService.js`) |
| **10. Hindsight** | `/api/v1/businesses/:businessId/memory/recall` | `POST` | **Member 3** (`memoryController.js` / `hindsightService.js`) |
| **10. Hindsight** | `/api/v1/businesses/:businessId/memory/reflect` | `POST` | **Member 3** (`memoryController.js` / `hindsightService.js`) |
| **10. Hindsight** | `/api/v1/businesses/:businessId/memory/logs` | `GET` | **Member 3** (`memoryController.js` / `hindsightService.js`) |
| **11. Dashboard** | `/api/v1/businesses/:businessId/dashboard` | `GET` | **Member 2** (`dashboardController.js` / `dashboardService.js`) |

---

## 0. System Health API

### 0.1 Health Check
1. **API Name:** System Health Check
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/health`
4. **Purpose:** Verifies Express server, SQLite database connectivity, and Hindsight service reachability.
5. **Authentication Requirement:** Public (no token required).
6. **Request Parameters:** None.
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "services": {
      "database": "connected",
      "hindsight": "reachable"
    },
    "uptimeSeconds": 1842
  },
  "meta": {
    "timestamp": "2026-12-18T12:00:00.000Z"
  }
}
```
9. **Error Response JSON Example (`503 Service Unavailable`):**
```json
{
  "success": false,
  "error": {
    "code": "SERVICE_UNAVAILABLE",
    "message": "SQLite database health check failed",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `backend/src/routes/index.js`

---

## 1. AUTHENTICATION APIs

**Authentication Strategy:** Stateless JWT Bearer authentication (`Authorization: Bearer <token>`) with server-side `token_version` stored in SQLite `users` table so `/auth/logout` immediately invalidates previously issued tokens for that user.

### 1.1 Register User
1. **API Name:** Register User
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/auth/register`
4. **Purpose:** Creates a new user account, hashes password with bcrypt/argon2, and returns an access token.
5. **Authentication Requirement:** Public (no token required).
6. **Request Parameters:** Body JSON (`name`, `email`, `password`).
7. **Request JSON Example:**
```json
{
  "name": "Rakshith Vangala",
  "email": "rakshith@brewandbloom.com",
  "password": "StrongPassword!2026"
}
```
8. **Success Response JSON Example (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "name": "Rakshith Vangala",
      "email": "rakshith@brewandbloom.com",
      "createdAt": "2026-12-18T12:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "tokenType": "Bearer",
    "expiresIn": "7d"
  },
  "meta": {
    "timestamp": "2026-12-18T12:00:00.000Z"
  }
}
```
9. **Error Response JSON Example (`409 Conflict`):**
```json
{
  "success": false,
  "error": {
    "code": "EMAIL_ALREADY_EXISTS",
    "message": "An account with this email already exists",
    "details": [
      { "field": "email", "issue": "Email is already registered" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `authRoutes.js` → `authController.js` → `authService.js`

---

### 1.2 User Login
1. **API Name:** User Login
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/auth/login`
4. **Purpose:** Authenticates an existing user with email and password and issues a JWT Bearer token.
5. **Authentication Requirement:** Public (no token required).
6. **Request Parameters:** Body JSON (`email`, `password`).
7. **Request JSON Example:**
```json
{
  "email": "rakshith@brewandbloom.com",
  "password": "StrongPassword!2026"
}
```
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "name": "Rakshith Vangala",
      "email": "rakshith@brewandbloom.com",
      "createdAt": "2026-12-18T12:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "tokenType": "Bearer",
    "expiresIn": "7d"
  },
  "meta": {
    "timestamp": "2026-12-18T12:01:00.000Z"
  }
}
```
9. **Error Response JSON Example (`401 Unauthorized`):**
```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `authRoutes.js` → `authController.js` → `authService.js`

---

### 1.3 Get Current User
1. **API Name:** Get Current Authenticated User
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/auth/me`
4. **Purpose:** Returns the currently authenticated user's profile and active business summary.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>`).
6. **Request Parameters:** Header `Authorization: Bearer <token>`.
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "name": "Rakshith Vangala",
      "email": "rakshith@brewandbloom.com",
      "createdAt": "2026-12-18T12:00:00.000Z"
    },
    "businessCount": 1
  },
  "meta": {
    "timestamp": "2026-12-18T12:02:00.000Z"
  }
}
```
9. **Error Response JSON Example (`401 Unauthorized`):**
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication token is missing, invalid, or expired",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `authRoutes.js` → `authController.js` → `authMiddleware.js`

---

### 1.4 Logout User
1. **API Name:** Logout User
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/auth/logout`
4. **Purpose:** Increments `token_version` for the current user in SQLite, invalidating active JWTs, and instructs client to clear local token storage.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>`).
6. **Request Parameters:** Header `Authorization: Bearer <token>`.
7. **Request JSON Example:**
```json
{}
```
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "loggedOut": true,
    "message": "Session invalidated successfully"
  },
  "meta": {
    "timestamp": "2026-12-18T12:03:00.000Z"
  }
}
```
9. **Error Response JSON Example (`401 Unauthorized`):**
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication token is missing, invalid, or expired",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `authRoutes.js` → `authController.js` → `authService.js`

---

## 2. BUSINESS APIs

### 2.1 Create Business Profile
1. **API Name:** Create Business Profile
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses`
4. **Purpose:** Creates a new business profile for the authenticated user and assigns an isolated `hindsightBankId`.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>`).
6. **Request Parameters:** Body JSON (`name`, `category`, `location`, `description`, `targetAudience`, `brandTone`, `currency`, `monthlyMarketingBudget`, `contactEmail`, `contactPhone`, `instagramHandle`, `whatsappBusinessNumber`). Note: `category` maps to/accepts `industry` for compatibility with `businesses.industry` in SQLite.
7. **Request JSON Example:**
```json
{
  "name": "Brew & Bloom Cafe",
  "category": "Food & Beverage",
  "location": "Austin, TX",
  "description": "Specialty coffee bar and artisanal bakery in downtown Austin.",
  "targetAudience": "Young professionals and remote workers aged 22-38",
  "brandTone": "warm, vibrant, modern",
  "currency": "USD",
  "monthlyMarketingBudget": 1200,
  "contactEmail": "hello@brewandbloom.com",
  "contactPhone": "+1-512-555-0140",
  "instagramHandle": "@brewandbloomatx",
  "whatsappBusinessNumber": "+1-512-555-0199"
}
```
8. **Success Response JSON Example (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": 1,
    "name": "Brew & Bloom Cafe",
    "category": "Food & Beverage",
    "location": "Austin, TX",
    "description": "Specialty coffee bar and artisanal bakery in downtown Austin.",
    "targetAudience": "Young professionals and remote workers aged 22-38",
    "brandTone": "warm, vibrant, modern",
    "currency": "USD",
    "monthlyMarketingBudget": 1200,
    "contactEmail": "hello@brewandbloom.com",
    "contactPhone": "+1-512-555-0140",
    "instagramHandle": "@brewandbloomatx",
    "whatsappBusinessNumber": "+1-512-555-0199",
    "hindsightBankId": "gp-business-1",
    "createdAt": "2026-12-18T12:05:00.000Z",
    "updatedAt": "2026-12-18T12:05:00.000Z"
  },
  "meta": {
    "timestamp": "2026-12-18T12:05:00.000Z"
  }
}
```
9. **Error Response JSON Example (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Business profile validation failed",
    "details": [
      { "field": "name", "issue": "Business name is required" },
      { "field": "category", "issue": "Business category is required" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `businessRoutes.js` → `businessController.js` → `businessService.js`

---

### 2.2 List User Businesses
1. **API Name:** List Business Profiles
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses`
4. **Purpose:** Lists all business profiles owned by the authenticated user for workspace switching.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>`).
6. **Request Parameters:** None.
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "businesses": [
      {
        "id": 1,
        "name": "Brew & Bloom Cafe",
        "category": "Food & Beverage",
        "location": "Austin, TX",
        "currency": "USD",
        "monthlyMarketingBudget": 1200,
        "hindsightBankId": "gp-business-1",
        "createdAt": "2026-12-18T12:05:00.000Z"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-12-18T12:06:00.000Z"
  }
}
```
9. **Error Response JSON Example (`401 Unauthorized`):**
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication token is missing, invalid, or expired",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `businessRoutes.js` → `businessController.js` → `businessService.js`

---

### 2.3 Get Business Profile
1. **API Name:** Get Business Profile
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses/:businessId`
4. **Purpose:** Fetches full business profile details for a specific business owned by the authenticated user.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path parameter `businessId` (integer).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": 1,
    "name": "Brew & Bloom Cafe",
    "category": "Food & Beverage",
    "location": "Austin, TX",
    "description": "Specialty coffee bar and artisanal bakery in downtown Austin.",
    "targetAudience": "Young professionals and remote workers aged 22-38",
    "brandTone": "warm, vibrant, modern",
    "currency": "USD",
    "monthlyMarketingBudget": 1200,
    "contactEmail": "hello@brewandbloom.com",
    "contactPhone": "+1-512-555-0140",
    "instagramHandle": "@brewandbloomatx",
    "whatsappBusinessNumber": "+1-512-555-0199",
    "hindsightBankId": "gp-business-1",
    "createdAt": "2026-12-18T12:05:00.000Z",
    "updatedAt": "2026-12-18T12:05:00.000Z"
  },
  "meta": {
    "timestamp": "2026-12-18T12:07:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_NOT_FOUND",
    "message": "Business profile with id 99 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `businessRoutes.js` → `businessController.js` → `businessService.js`

---

### 2.4 Update Business Profile
1. **API Name:** Update Business Profile
2. **HTTP Method:** `PUT`
3. **URL Path:** `/api/v1/businesses/:businessId`
4. **Purpose:** Updates business profile metadata, contact details, brand tone, or monthly marketing budget.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Body JSON (updatable business fields).
7. **Request JSON Example:**
```json
{
  "name": "Brew & Bloom Cafe & Roastery",
  "category": "Food & Beverage",
  "location": "Austin, TX",
  "description": "Specialty coffee bar, micro-roastery, and artisanal bakery in downtown Austin.",
  "targetAudience": "Young professionals, coffee enthusiasts, and remote workers aged 22-42",
  "brandTone": "warm, artisanal, energetic",
  "currency": "USD",
  "monthlyMarketingBudget": 1500,
  "contactEmail": "hello@brewandbloom.com",
  "contactPhone": "+1-512-555-0140",
  "instagramHandle": "@brewandbloomatx",
  "whatsappBusinessNumber": "+1-512-555-0199"
}
```
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": 1,
    "name": "Brew & Bloom Cafe & Roastery",
    "category": "Food & Beverage",
    "location": "Austin, TX",
    "description": "Specialty coffee bar, micro-roastery, and artisanal bakery in downtown Austin.",
    "targetAudience": "Young professionals, coffee enthusiasts, and remote workers aged 22-42",
    "brandTone": "warm, artisanal, energetic",
    "currency": "USD",
    "monthlyMarketingBudget": 1500,
    "contactEmail": "hello@brewandbloom.com",
    "contactPhone": "+1-512-555-0140",
    "instagramHandle": "@brewandbloomatx",
    "whatsappBusinessNumber": "+1-512-555-0199",
    "hindsightBankId": "gp-business-1",
    "createdAt": "2026-12-18T12:05:00.000Z",
    "updatedAt": "2026-12-18T12:10:00.000Z"
  },
  "meta": {
    "timestamp": "2026-12-18T12:10:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_NOT_FOUND",
    "message": "Business profile with id 99 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `businessRoutes.js` → `businessController.js` → `businessService.js`

---

## 3. SALES APIs

### 3.1 Add Sales Record
1. **API Name:** Add Sales Record
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/sales`
4. **Purpose:** Records a sales entry (including date, product details, units/orders, unit price, revenue, and channel).
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Body JSON (`saleDate`, `productName`, `category`, `channel`, `quantity`, `ordersCount`, `unitPrice`, `revenue`, `notes`). If `revenue` is omitted, backend computes `quantity * unitPrice`.
7. **Request JSON Example:**
```json
{
  "saleDate": "2026-12-17",
  "productName": "Iced Matcha Latte",
  "category": "Beverages",
  "channel": "in_store",
  "quantity": 42,
  "ordersCount": 35,
  "unitPrice": 5.5,
  "revenue": 231.0,
  "notes": "Afternoon rush combo promo"
}
```
8. **Success Response JSON Example (`201 Created`):**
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
    "ordersCount": 35,
    "unitPrice": 5.5,
    "revenue": 231.0,
    "notes": "Afternoon rush combo promo",
    "createdAt": "2026-12-18T12:12:00.000Z"
  },
  "meta": {
    "timestamp": "2026-12-18T12:12:00.000Z"
  }
}
```
9. **Error Response JSON Example (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid sales entry payload",
    "details": [
      { "field": "quantity", "issue": "Quantity must be an integer greater than 0" },
      { "field": "saleDate", "issue": "Must be a valid YYYY-MM-DD date" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `salesRoutes.js` → `salesController.js` → `salesService.js`

---

### 3.2 Bulk Import Sales Records
1. **API Name:** Bulk Import Sales Records
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/sales/import`
4. **Purpose:** Bulk imports multiple sales entries from either structured JSON rows or raw CSV text in a single transaction.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Body JSON (`format`: `"json"` | `"csv"`, plus `records` array or `csvText` string).
7. **Request JSON Example:**
```json
{
  "format": "json",
  "records": [
    {
      "saleDate": "2026-12-15",
      "productName": "Sourdough Croissant",
      "category": "Bakery",
      "channel": "in_store",
      "quantity": 60,
      "ordersCount": 48,
      "unitPrice": 4.8,
      "revenue": 288.0
    },
    {
      "saleDate": "2026-12-16",
      "productName": "Holiday Pastry Gift Box",
      "category": "Gift Boxes",
      "channel": "whatsapp_manual",
      "quantity": 12,
      "ordersCount": 10,
      "unitPrice": 45.0,
      "revenue": 540.0
    }
  ]
}
```
8. **Success Response JSON Example (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "importedCount": 2,
    "failedCount": 0,
    "totalImportedRevenue": 828.0
  },
  "meta": {
    "timestamp": "2026-12-18T12:14:00.000Z"
  }
}
```
9. **Error Response JSON Example (`422 Unprocessable Entity`):**
```json
{
  "success": false,
  "error": {
    "code": "CSV_PARSE_ERROR",
    "message": "Row 2 is missing required column 'productName'",
    "details": [
      { "field": "records[1].productName", "issue": "Required field missing" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `salesRoutes.js` → `salesController.js` → `salesService.js` + `csvParser.js`

---

### 3.3 List Sales Records
1. **API Name:** List Sales Records
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses/:businessId/sales`
4. **Purpose:** Returns paginated sales records with optional filtering by date range, category, channel, or search query.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Query `startDate`, `endDate`, `category`, `channel`, `search`, `page` (default `1`), `limit` (default `25`).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": 104,
        "businessId": 1,
        "saleDate": "2026-12-17",
        "productName": "Iced Matcha Latte",
        "category": "Beverages",
        "channel": "in_store",
        "quantity": 42,
        "ordersCount": 35,
        "unitPrice": 5.5,
        "revenue": 231.0,
        "notes": "Afternoon rush combo promo"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 25,
      "totalItems": 1,
      "totalPages": 1
    }
  },
  "meta": {
    "timestamp": "2026-12-18T12:15:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_NOT_FOUND",
    "message": "Business profile with id 99 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `salesRoutes.js` → `salesController.js` → `salesService.js`

---

### 3.4 Update Sales Record
1. **API Name:** Update Sales Record
2. **HTTP Method:** `PUT`
3. **URL Path:** `/api/v1/businesses/:businessId/sales/:saleId`
4. **Purpose:** Updates an existing sales record (e.g., correcting quantity, unit price, revenue, orders count, or category).
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer), `saleId` (integer); Body JSON.
7. **Request JSON Example:**
```json
{
  "saleDate": "2026-12-17",
  "productName": "Iced Matcha Latte",
  "category": "Beverages",
  "channel": "in_store",
  "quantity": 45,
  "ordersCount": 38,
  "unitPrice": 5.5,
  "revenue": 247.5,
  "notes": "Corrected end-of-day register count"
}
```
8. **Success Response JSON Example (`200 OK`):**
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
    "quantity": 45,
    "ordersCount": 38,
    "unitPrice": 5.5,
    "revenue": 247.5,
    "notes": "Corrected end-of-day register count"
  },
  "meta": {
    "timestamp": "2026-12-18T12:16:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "SALE_NOT_FOUND",
    "message": "Sales record with id 999 was not found for business 1",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `salesRoutes.js` → `salesController.js` → `salesService.js`

---

### 3.5 Delete Sales Record
1. **API Name:** Delete Sales Record
2. **HTTP Method:** `DELETE`
3. **URL Path:** `/api/v1/businesses/:businessId/sales/:saleId`
4. **Purpose:** Permanently removes an erroneous or duplicate sales record.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer), `saleId` (integer).
7. **Request JSON Example:** None (`DELETE` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "deletedId": 104,
    "deleted": true
  },
  "meta": {
    "timestamp": "2026-12-18T12:17:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "SALE_NOT_FOUND",
    "message": "Sales record with id 999 was not found for business 1",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `salesRoutes.js` → `salesController.js` → `salesService.js`

---

### 3.6 Analyze Sales Data (Deterministic Analytics)
1. **API Name:** Analyze Sales Data
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses/:businessId/sales/analytics`
4. **Purpose:** Computes deterministic SQLite aggregations: revenue, orders, units sold, period growth, daily/weekly trends, top products, category breakdown, channel split, and peak/slow weekday metrics.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Query `startDate` (`YYYY-MM-DD`, optional), `endDate` (`YYYY-MM-DD`, optional), `granularity` (`"daily"` | `"weekly"`, default `"daily"`).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "period": {
      "startDate": "2026-11-18",
      "endDate": "2026-12-18",
      "granularity": "daily"
    },
    "summary": {
      "totalRevenue": 18450.0,
      "totalOrders": 312,
      "totalUnitsSold": 2410,
      "averageOrderValue": 59.13,
      "revenueGrowthPercent": 14.2
    },
    "trend": [
      { "date": "2026-12-15", "revenue": 610.5, "orders": 14, "units": 82 },
      { "date": "2026-12-16", "revenue": 685.0, "orders": 16, "units": 91 }
    ],
    "topProducts": [
      { "productName": "Iced Matcha Latte", "category": "Beverages", "revenue": 4290.0, "units": 780 },
      { "productName": "Sourdough Croissant", "category": "Bakery", "revenue": 3120.0, "units": 650 }
    ],
    "categoryBreakdown": [
      { "category": "Beverages", "revenue": 9800.0, "sharePercent": 53.1 },
      { "category": "Bakery", "revenue": 5400.0, "sharePercent": 29.3 },
      { "category": "Gift Boxes", "revenue": 3250.0, "sharePercent": 17.6 }
    ],
    "channelBreakdown": [
      { "channel": "in_store", "revenue": 13100.0, "sharePercent": 71.0 },
      { "channel": "whatsapp_manual", "revenue": 3250.0, "sharePercent": 17.6 },
      { "channel": "instagram_manual", "revenue": 2100.0, "sharePercent": 11.4 }
    ],
    "weekdayPerformance": {
      "strongestDay": { "day": "Saturday", "avgRevenue": 940.0 },
      "weakestDay": { "day": "Tuesday", "avgRevenue": 410.0 }
    }
  },
  "meta": {
    "timestamp": "2026-12-18T12:18:00.000Z"
  }
}
```
9. **Error Response JSON Example (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "INVALID_DATE_RANGE",
    "message": "startDate cannot be later than endDate",
    "details": [
      { "field": "startDate", "issue": "Must be <= endDate" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `salesRoutes.js` → `salesController.js` → `salesService.js`

---

## 4. AI BUSINESS ANALYSIS APIs

### 4.1 Generate AI Business Analysis & Insights
1. **API Name:** Generate AI Business Analysis
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/insights/generate`
4. **Purpose:** Combines deterministic sales analytics, business profile context, and optional recalled Hindsight memories via `llmClient.js` to produce sales analysis, business growth insights, marketing recommendations, and weak/strong sales period identification.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Body JSON (`startDate`, `endDate`, `focusArea`, `useHindsightMemory`).
7. **Request JSON Example:**
```json
{
  "startDate": "2026-11-18",
  "endDate": "2026-12-18",
  "focusArea": "Increase weekday afternoon beverage and pastry sales",
  "useHindsightMemory": true
}
```
8. **Success Response JSON Example (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "id": 12,
    "businessId": 1,
    "period": {
      "startDate": "2026-11-18",
      "endDate": "2026-12-18"
    },
    "salesAnalysis": {
      "executiveSummary": "Revenue grew 14.2% to $18,450 across 312 orders, led by Iced Matcha Latte and manual WhatsApp gift-box pre-orders.",
      "metricsSnapshot": {
        "totalRevenue": 18450.0,
        "totalOrders": 312,
        "averageOrderValue": 59.13,
        "revenueGrowthPercent": 14.2
      }
    },
    "salesPeriods": {
      "strongPeriods": [
        {
          "label": "Weekends (Fri-Sun)",
          "avgRevenue": 890.0,
          "driver": "High walk-in foot traffic and holiday pastry box pickups"
        }
      ],
      "weakPeriods": [
        {
          "label": "Tuesdays & Wednesdays",
          "avgRevenue": 415.0,
          "cause": "Lower downtown commuter volume and fewer bundled offers"
        }
      ]
    },
    "growthInsights": [
      {
        "title": "Afternoon Beverage-to-Pastry Attach Gap",
        "observation": "Beverages generate 53.1% of revenue while bakery attach rate drops sharply after 11 AM.",
        "opportunity": "Pair afternoon matcha drinks with discounted sourdough items."
      }
    ],
    "marketingRecommendations": [
      {
        "title": "Launch Tuesday/Wednesday Afternoon Matcha + Pastry Bundle",
        "channel": "whatsapp",
        "rationale": "Targets weak mid-week period using manual WhatsApp VIP broadcast copy, which historically converts well.",
        "priority": "high",
        "expectedImpact": "+10-15% mid-week revenue lift"
      },
      {
        "title": "Weekend Gift Box Carousel & Story Poster",
        "channel": "instagram",
        "rationale": "Reinforces strongest weekend demand with visual urgency.",
        "priority": "medium",
        "expectedImpact": "+12% weekend pre-orders"
      }
    ],
    "risks": [
      {
        "title": "High reliance on top single SKU",
        "mitigation": "Promote gift boxes and seasonal cold brew alongside Matcha Latte."
      }
    ],
    "hindsightUsed": true,
    "modelName": "configured-llm-model",
    "createdAt": "2026-12-18T12:20:00.000Z"
  },
  "meta": {
    "timestamp": "2026-12-18T12:20:00.000Z"
  }
}
```
9. **Error Response JSON Example (`502 Bad Gateway`):**
```json
{
  "success": false,
  "error": {
    "code": "LLM_PROVIDER_ERROR",
    "message": "AI analysis service failed to return a valid structured insight payload",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `insightsRoutes.js` → `insightsController.js` → `insightsService.js` (calls Member 3's `hindsightService.recallCampaignContext()` optionally)

---

### 4.2 List Saved AI Business Analyses
1. **API Name:** List Saved AI Business Insights
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses/:businessId/insights`
4. **Purpose:** Lists historical AI business analyses and growth insight reports for a business.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Query `limit` (default `10`).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "insights": [
      {
        "id": 12,
        "businessId": 1,
        "period": { "startDate": "2026-11-18", "endDate": "2026-12-18" },
        "executiveSummary": "Revenue grew 14.2% to $18,450 across 312 orders, led by Iced Matcha Latte and manual WhatsApp gift-box pre-orders.",
        "hindsightUsed": true,
        "createdAt": "2026-12-18T12:20:00.000Z"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-12-18T12:21:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_NOT_FOUND",
    "message": "Business profile with id 99 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `insightsRoutes.js` → `insightsController.js` → `insightsService.js`

---

## 5. INFLUENCER APIs

> **Strict Scope Rule:** All influencer endpoints work off the curated local dataset (`influencers` table) and generate price estimates, negotiation strategies, and **copy-only outreach drafts**. Automatic outreach, messaging, or payment endpoints are prohibited.

### 5.1 List & Filter Influencers
1. **API Name:** List and Filter Influencers
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/influencers`
4. **Purpose:** Lists and filters the curated influencer dataset by location, category/niche, platform, follower count range, engagement rate, and budget ceiling.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>`).
6. **Request Parameters:** Query `location`, `category` (or `niche`), `platform` (`instagram` | `youtube` | `tiktok` | `multi`), `minFollowers`, `maxFollowers`, `minEngagement`, `maxBudget`, `search`, `page` (default `1`), `limit` (default `20`).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": 7,
        "name": "Maya Lin",
        "handle": "@mayabitesatx",
        "platform": "instagram",
        "category": "Food & Cafes",
        "location": "Austin, TX",
        "followersCount": 24500,
        "avgViews": 6800,
        "engagementRate": 5.4,
        "audienceAgeGroup": "21-35",
        "estimatedMinRate": 250,
        "estimatedMaxRate": 450,
        "currency": "USD",
        "contactReference": "mayabitesatx@example.com (manual outreach only)"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalItems": 1,
      "totalPages": 1
    }
  },
  "meta": {
    "timestamp": "2026-12-18T12:25:00.000Z"
  }
}
```
9. **Error Response JSON Example (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "minFollowers cannot be greater than maxFollowers",
    "details": [
      { "field": "minFollowers", "issue": "Must be <= maxFollowers" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `influencerRoutes.js` → `influencerController.js` → `influencerService.js`

---

### 5.2 Recommend Influencers for Business
1. **API Name:** Recommend Influencers
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/influencers/recommend`
4. **Purpose:** Ranks and recommends best-fit influencers from the curated dataset based on business category, location, campaign goal, and budget.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Body JSON (`goal`, `category`, `location`, `maxBudget`, `preferredPlatform`, `limit`).
7. **Request JSON Example:**
```json
{
  "goal": "Promote winter holiday pastry gift boxes",
  "category": "Food & Beverage",
  "location": "Austin, TX",
  "maxBudget": 600,
  "preferredPlatform": "instagram",
  "limit": 5
}
```
8. **Success Response JSON Example (`200 OK`):**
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
          "category": "Food & Cafes",
          "location": "Austin, TX",
          "followersCount": 24500,
          "avgViews": 6800,
          "engagementRate": 5.4,
          "estimatedMinRate": 250,
          "estimatedMaxRate": 450,
          "currency": "USD"
        },
        "matchScore": 92,
        "estimatedFee": 360,
        "fitReason": "Strong Austin local foodie audience with 5.4% engagement within your $600 budget."
      }
    ]
  },
  "meta": {
    "timestamp": "2026-12-18T12:26:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_NOT_FOUND",
    "message": "Business profile with id 99 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `influencerRoutes.js` → `influencerController.js` → `influencerService.js` + `pricingCalculator.js`

---

### 5.3 Estimate Price, Negotiation Suggestions & Outreach Draft
1. **API Name:** Estimate Influencer Price, Negotiation Plan & Outreach Draft
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/influencers/:influencerId/negotiate`
4. **Purpose:** Calculates deterministic estimated influencer fee and opening offer range (`pricingCalculator.js`), generates AI negotiation talking points, generates a manual copy-only outreach message draft, and saves to the business's shortlist.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer), `influencerId` (integer); Body JSON (`campaignId`, `campaignGoal`, `proposedDeliverables`, `targetBudget`).
7. **Request JSON Example:**
```json
{
  "campaignId": 8,
  "campaignGoal": "Holiday pastry box launch",
  "proposedDeliverables": [
    "1 Instagram Reel",
    "3 Instagram Story frames with link sticker"
  ],
  "targetBudget": 350
}
```
8. **Success Response JSON Example (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "recommendationId": 21,
    "businessId": 1,
    "influencerId": 7,
    "pricing": {
      "currency": "USD",
      "baselineCpmRate": 14.0,
      "estimatedFairFee": 360,
      "openingOffer": 290,
      "recommendedOfferMin": 290,
      "recommendedOfferMax": 380
    },
    "negotiationSuggestions": [
      "Open at $290-$300 plus a complimentary Holiday Pastry Gift Box ($45 retail value).",
      "Request 30-day organic repost rights so you can manually share the Reel on your brand feed.",
      "Offer an optional performance perk: $50 bonus if promo code MAYA15 achieves 20 redemptions."
    ],
    "outreachMessageDraft": "Hi Maya! We love your Austin cafe spotlights at @mayabitesatx. We're Brew & Bloom Cafe and are launching our Holiday Pastry Gift Box this week. Would you be open to collaborating on 1 Reel + 3 Stories? Our initial budget is $290 plus a complimentary gift box to taste and feature. Let us know if you'd like the full brief!",
    "status": "shortlisted",
    "manualActionNotice": "Copy this outreach draft to contact the influencer manually. GrowthPilot AI does not send messages or process payments."
  },
  "meta": {
    "timestamp": "2026-12-18T12:28:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "INFLUENCER_NOT_FOUND",
    "message": "Influencer with id 999 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `influencerRoutes.js` → `influencerController.js` → `influencerService.js` + `pricingCalculator.js`

---

### 5.4 Get Shortlisted Influencers
1. **API Name:** Get Shortlisted Influencers
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses/:businessId/influencers/shortlist`
4. **Purpose:** Retrieves saved influencer recommendations, estimated fees, negotiation notes, and manual outreach tracking statuses.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Query `status` (optional).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "shortlist": [
      {
        "recommendationId": 21,
        "influencerId": 7,
        "name": "Maya Lin",
        "handle": "@mayabitesatx",
        "platform": "instagram",
        "followersCount": 24500,
        "engagementRate": 5.4,
        "estimatedFairFee": 360,
        "recommendedOfferMin": 290,
        "recommendedOfferMax": 380,
        "status": "shortlisted",
        "createdAt": "2026-12-18T12:28:00.000Z"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-12-18T12:29:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_NOT_FOUND",
    "message": "Business profile with id 99 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `influencerRoutes.js` → `influencerController.js` → `influencerService.js`

---

### 5.5 Update Shortlisted Influencer Status
1. **API Name:** Update Shortlisted Influencer Manual Status
2. **HTTP Method:** `PATCH`
3. **URL Path:** `/api/v1/businesses/:businessId/influencers/shortlist/:recId`
4. **Purpose:** Updates manual tracking status after the business owner contacts or negotiates with the influencer externally.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer), `recId` (integer); Body JSON (`status`).
7. **Request JSON Example:**
```json
{
  "status": "contacted_manually"
}
```
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "recommendationId": 21,
    "status": "contacted_manually",
    "updatedAt": "2026-12-18T12:30:00.000Z"
  },
  "meta": {
    "timestamp": "2026-12-18T12:30:00.000Z"
  }
}
```
9. **Error Response JSON Example (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid shortlist status value",
    "details": [
      { "field": "status", "issue": "Must be one of: shortlisted, contacted_manually, agreed, declined" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `influencerRoutes.js` → `influencerController.js` → `influencerService.js`

---

## 6. CAMPAIGN APIs

> **Manual Lifecycle Only:** Valid campaign `status` values are strictly `draft`, `assets_ready`, `manually_published`, `completed`, and `archived`. There are no scheduling or auto-publishing states.

### 6.1 Create Campaign
1. **API Name:** Create Campaign
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/campaigns`
4. **Purpose:** Creates a new campaign record in `draft` status prior to or alongside asset generation.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Body JSON (`title`, `goal`, `targetProduct`, `targetAudience`, `offerDetails`, `budget`, `targetChannels`).
7. **Request JSON Example:**
```json
{
  "title": "Holiday Matcha & Pastry Box Promo",
  "goal": "seasonal_promo",
  "targetProduct": "Holiday Pastry Gift Box",
  "targetAudience": "Austin coffee lovers and corporate gift buyers",
  "offerDetails": "15% off pre-orders placed before Dec 23",
  "budget": 400,
  "targetChannels": ["instagram", "whatsapp"]
}
```
8. **Success Response JSON Example (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "id": 8,
    "businessId": 1,
    "title": "Holiday Matcha & Pastry Box Promo",
    "goal": "seasonal_promo",
    "targetProduct": "Holiday Pastry Gift Box",
    "targetAudience": "Austin coffee lovers and corporate gift buyers",
    "offerDetails": "15% off pre-orders placed before Dec 23",
    "budget": 400,
    "targetChannels": ["instagram", "whatsapp"],
    "status": "draft",
    "createdAt": "2026-12-18T12:32:00.000Z"
  },
  "meta": {
    "timestamp": "2026-12-18T12:32:00.000Z"
  }
}
```
9. **Error Response JSON Example (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid campaign payload",
    "details": [
      { "field": "targetChannels", "issue": "Allowed values are 'instagram' and 'whatsapp' only" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `campaignRoutes.js` → `campaignController.js` → `campaignContentService.js`

---

### 6.2 List Campaigns
1. **API Name:** List Campaigns
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses/:businessId/campaigns`
4. **Purpose:** Lists all campaigns for a business with optional status filtering.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Query `status` (optional), `page` (default `1`), `limit` (default `20`).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": 8,
        "businessId": 1,
        "title": "Holiday Matcha & Pastry Box Promo",
        "goal": "seasonal_promo",
        "targetProduct": "Holiday Pastry Gift Box",
        "budget": 400,
        "targetChannels": ["instagram", "whatsapp"],
        "status": "assets_ready",
        "postersCount": 1,
        "contentsCount": 2,
        "hasLoggedResults": false,
        "createdAt": "2026-12-18T12:32:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalItems": 1,
      "totalPages": 1
    }
  },
  "meta": {
    "timestamp": "2026-12-18T12:33:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_NOT_FOUND",
    "message": "Business profile with id 99 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `campaignRoutes.js` → `campaignController.js` → `campaignContentService.js`

---

### 6.3 Get Campaign Details
1. **API Name:** Get Campaign Details
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses/:businessId/campaigns/:campaignId`
4. **Purpose:** Retrieves full campaign details including strategy summary, generated Instagram & WhatsApp content blocks, linked posters, and logged results.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer), `campaignId` (integer).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "campaign": {
      "id": 8,
      "businessId": 1,
      "title": "Holiday Matcha & Pastry Box Promo",
      "goal": "seasonal_promo",
      "targetProduct": "Holiday Pastry Gift Box",
      "targetAudience": "Austin coffee lovers and corporate gift buyers",
      "offerDetails": "15% off pre-orders placed before Dec 23",
      "budget": 400,
      "targetChannels": ["instagram", "whatsapp"],
      "strategySummary": "Lead with scarcity ('pre-order before Dec 23') and pair visual 4:5 Instagram storytelling with high-intent WhatsApp VIP broadcast copy.",
      "posterPromptBrief": "Artisanal holiday pastry gift box next to ceremonial matcha latte on warm oak table, cozy festive morning light, clean typography space.",
      "hindsightContextUsed": "Recalled Nov Autumn Box campaign: WhatsApp VIP list drove 2.3x higher conversion than generic posts.",
      "status": "assets_ready",
      "createdAt": "2026-12-18T12:32:00.000Z",
      "updatedAt": "2026-12-18T12:35:00.000Z"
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
    "posters": [
      {
        "id": 15,
        "title": "Holiday Matcha & Pastry Box Promo — 4:5",
        "aspectRatio": "4:5",
        "previewUrl": "/api/v1/posters/15/file",
        "downloadUrl": "/api/v1/posters/15/download",
        "downloadCount": 0
      }
    ],
    "results": []
  },
  "meta": {
    "timestamp": "2026-12-18T12:36:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "CAMPAIGN_NOT_FOUND",
    "message": "Campaign with id 999 was not found for business 1",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `campaignRoutes.js` → `campaignController.js` → `campaignContentService.js`

---

### 6.4 Update Campaign
1. **API Name:** Update Campaign
2. **HTTP Method:** `PUT`
3. **URL Path:** `/api/v1/businesses/:businessId/campaigns/:campaignId`
4. **Purpose:** Updates campaign brief fields, budget, target channels, or manual lifecycle status (`draft`, `assets_ready`, `manually_published`, `completed`, `archived`).
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer), `campaignId` (integer); Body JSON (updatable fields).
7. **Request JSON Example:**
```json
{
  "title": "Holiday Matcha & Pastry Box Promo (Extended)",
  "offerDetails": "15% off pre-orders placed before Dec 24",
  "budget": 450,
  "targetChannels": ["instagram", "whatsapp"],
  "status": "manually_published"
}
```
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "id": 8,
    "businessId": 1,
    "title": "Holiday Matcha & Pastry Box Promo (Extended)",
    "goal": "seasonal_promo",
    "offerDetails": "15% off pre-orders placed before Dec 24",
    "budget": 450,
    "targetChannels": ["instagram", "whatsapp"],
    "status": "manually_published",
    "updatedAt": "2026-12-18T12:38:00.000Z"
  },
  "meta": {
    "timestamp": "2026-12-18T12:38:00.000Z"
  }
}
```
9. **Error Response JSON Example (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "INVALID_CAMPAIGN_STATUS",
    "message": "Unsupported campaign status 'scheduled'",
    "details": [
      { "field": "status", "issue": "Allowed values: draft, assets_ready, manually_published, completed, archived" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `campaignRoutes.js` → `campaignController.js` → `campaignContentService.js`

---

### 6.5 Generate Campaign Strategy (& Initial Assets)
1. **API Name:** Generate Campaign Strategy
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/campaigns/generate`
4. **Purpose:** Recalls relevant Hindsight campaign memories, generates an AI marketing campaign strategy (either for an existing `campaignId` or creating a new campaign), generates initial Instagram/WhatsApp copy for selected target channels, and optionally generates a downloadable poster via Member 2's `imageGenService.js`.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Body JSON (`campaignId` optional, `title`, `goal`, `targetProduct`, `targetAudience`, `offerDetails`, `targetChannels`, `budget`, `generatePoster`, `posterAspectRatio`, `posterStyle`).
7. **Request JSON Example:**
```json
{
  "title": "Holiday Matcha & Pastry Box Promo",
  "goal": "seasonal_promo",
  "targetProduct": "Holiday Pastry Gift Box",
  "targetAudience": "Austin coffee lovers and remote workers",
  "offerDetails": "15% off pre-orders placed before Dec 23",
  "targetChannels": ["instagram", "whatsapp"],
  "budget": 400,
  "generatePoster": true,
  "posterAspectRatio": "4:5",
  "posterStyle": "warm editorial coffee shop aesthetic"
}
```
8. **Success Response JSON Example (`201 Created`):**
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
      "posterPromptBrief": "Artisanal holiday pastry gift box next to ceremonial matcha latte on warm oak table, cozy festive morning light.",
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
  },
  "meta": {
    "timestamp": "2026-12-18T12:40:00.000Z"
  }
}
```
9. **Error Response JSON Example (`502 Bad Gateway`):**
```json
{
  "success": false,
  "error": {
    "code": "LLM_PROVIDER_ERROR",
    "message": "Failed to generate campaign strategy from AI provider",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `campaignRoutes.js` → `campaignController.js` → `campaignContentService.js` (collaborates with Member 2's `llmClient.js` and `imageGenService.js`, plus `hindsightService.js`)

---

## 7. POSTER APIs

> **Actual Generated Images Only:** `imageGenService.js` calls the configured image-generation API, writes real PNG/WebP image binaries to `backend/storage/posters/`, and serves those files. No placeholder SVGs or mock data URLs in production flow.

### 7.1 Generate Promotional Poster
1. **API Name:** Generate Promotional Poster
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/posters/generate`
4. **Purpose:** Calls the external image-generation service to produce an actual promotional poster image file, saves it locally, and stores metadata in SQLite.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Body JSON (`campaignId` optional, `title`, `headlineText`, `subheadlineText`, `visualPrompt`, `aspectRatio` [`"1:1"` | `"4:5"` | `"9:16"`], `stylePreset`).
7. **Request JSON Example:**
```json
{
  "campaignId": 8,
  "title": "Holiday Box Story Variant",
  "headlineText": "15% OFF HOLIDAY GIFT BOXES",
  "subheadlineText": "Pre-order by Dec 23 • Brew & Bloom Cafe",
  "visualPrompt": "Artisanal pastry gift box with matcha latte, warm festive bakery photography, clean headline area",
  "aspectRatio": "9:16",
  "stylePreset": "minimalist warm cream and emerald"
}
```
8. **Success Response JSON Example (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "id": 16,
    "businessId": 1,
    "campaignId": 8,
    "title": "Holiday Box Story Variant",
    "promptUsed": "Promotional poster for Brew & Bloom Cafe: Artisanal pastry gift box with matcha latte...",
    "aspectRatio": "9:16",
    "stylePreset": "minimalist warm cream and emerald",
    "imageProvider": "configured-image-provider",
    "mimeType": "image/png",
    "previewUrl": "/api/v1/posters/16/file",
    "downloadUrl": "/api/v1/posters/16/download",
    "downloadCount": 0,
    "createdAt": "2026-12-18T12:42:00.000Z"
  },
  "meta": {
    "timestamp": "2026-12-18T12:42:00.000Z"
  }
}
```
9. **Error Response JSON Example (`502 Bad Gateway`):**
```json
{
  "success": false,
  "error": {
    "code": "IMAGE_GENERATION_FAILED",
    "message": "External image-generation service failed to produce an image",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `posterRoutes.js` → `posterController.js` → `imageGenService.js`

---

### 7.2 List Business Posters
1. **API Name:** List Business Posters
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses/:businessId/posters`
4. **Purpose:** Lists all generated posters for a business, optionally filtered by `campaignId`.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Query `campaignId` (integer, optional).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "posters": [
      {
        "id": 16,
        "businessId": 1,
        "campaignId": 8,
        "title": "Holiday Box Story Variant",
        "aspectRatio": "9:16",
        "previewUrl": "/api/v1/posters/16/file",
        "downloadUrl": "/api/v1/posters/16/download",
        "downloadCount": 2,
        "createdAt": "2026-12-18T12:42:00.000Z"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-12-18T12:43:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_NOT_FOUND",
    "message": "Business profile with id 99 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `posterRoutes.js` → `posterController.js` → `imageGenService.js`

---

### 7.3 Get Poster Details
1. **API Name:** Get Poster Details
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/posters/:posterId`
4. **Purpose:** Returns metadata, prompt used, preview URL, download URL, and download count for a specific poster.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + business ownership check).
6. **Request Parameters:** Path `posterId` (integer).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "id": 16,
    "businessId": 1,
    "campaignId": 8,
    "title": "Holiday Box Story Variant",
    "promptUsed": "Promotional poster for Brew & Bloom Cafe: Artisanal pastry gift box with matcha latte...",
    "aspectRatio": "9:16",
    "stylePreset": "minimalist warm cream and emerald",
    "imageProvider": "configured-image-provider",
    "mimeType": "image/png",
    "previewUrl": "/api/v1/posters/16/file",
    "downloadUrl": "/api/v1/posters/16/download",
    "downloadCount": 2,
    "createdAt": "2026-12-18T12:42:00.000Z"
  },
  "meta": {
    "timestamp": "2026-12-18T12:44:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "POSTER_NOT_FOUND",
    "message": "Poster with id 999 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `posterRoutes.js` → `posterController.js` → `imageGenService.js`

---

### 7.4 Preview Poster Image File
1. **API Name:** Preview Poster Image File
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/posters/:posterId/file`
4. **Purpose:** Streams the generated poster image binary inline (`Content-Type: image/png` or `image/webp`) for UI preview.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + business ownership check).
6. **Request Parameters:** Path `posterId` (integer).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response Example (`200 OK`):**
```text
HTTP/1.1 200 OK
Content-Type: image/png
Content-Disposition: inline; filename="poster-16.png"
<binary image stream>
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "POSTER_FILE_NOT_FOUND",
    "message": "Poster image file for id 16 could not be found on disk",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `posterRoutes.js` → `posterController.js` → `imageGenService.js` + `fileStorage.js`

---

### 7.5 Download Poster Image
1. **API Name:** Download Poster Image
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/posters/:posterId/download`
4. **Purpose:** Streams the actual generated poster image file as an attachment (`Content-Disposition: attachment`) for manual user publishing and increments `download_count` in SQLite.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + business ownership check).
6. **Request Parameters:** Path `posterId` (integer).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response Example (`200 OK`):**
```text
HTTP/1.1 200 OK
Content-Type: image/png
Content-Disposition: attachment; filename="holiday-box-story-variant-16.png"
<binary image stream>
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "POSTER_NOT_FOUND",
    "message": "Poster with id 999 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `posterRoutes.js` → `posterController.js` → `imageGenService.js` + `fileStorage.js`

---

### 7.6 Delete Poster
1. **API Name:** Delete Poster
2. **HTTP Method:** `DELETE`
3. **URL Path:** `/api/v1/posters/:posterId`
4. **Purpose:** Removes poster metadata from SQLite and deletes the local image file from `backend/storage/posters/`.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + business ownership check).
6. **Request Parameters:** Path `posterId` (integer).
7. **Request JSON Example:** None (`DELETE` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "deletedId": 16,
    "deleted": true
  },
  "meta": {
    "timestamp": "2026-12-18T12:46:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "POSTER_NOT_FOUND",
    "message": "Poster with id 999 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `posterRoutes.js` → `posterController.js` → `imageGenService.js`

---

## 8. INSTAGRAM AND WHATSAPP CONTENT APIs

> **Content-Generation Only:** These endpoints solely generate and store text variants (captions, hashtags, WhatsApp promotional drafts) in `campaign_contents`. They never call Meta/Instagram/WhatsApp APIs, schedule posts, or dispatch messages.

### 8.1 Generate Instagram Captions & Hashtags
1. **API Name:** Generate Instagram Captions and Hashtags
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/campaigns/:campaignId/contents/instagram`
4. **Purpose:** Generates Instagram caption variants and targeted hashtags for a campaign (enriched by business tone and recalled Hindsight memory) and saves them to `campaign_contents`.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer), `campaignId` (integer); Body JSON (`format` [`"feed_post"` | `"reel"` | `"story"` | `"carousel"`], `tone`, `variantsCount`, `hashtagCount`, `includeHashtags`, `customInstructions`).
7. **Request JSON Example:**
```json
{
  "format": "feed_post",
  "tone": "warm and urgent",
  "variantsCount": 2,
  "hashtagCount": 8,
  "includeHashtags": true,
  "customInstructions": "Highlight locally baked sourdough and matcha pairing"
}
```
8. **Success Response JSON Example (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "campaignId": 8,
    "channel": "instagram",
    "variants": [
      {
        "id": 33,
        "variantName": "Feed Post — Festive Scarcity",
        "headline": "Fresh from our ovens to your holiday table",
        "caption": "Treat your team or family to our Holiday Pastry Gift Box—handcrafted sourdough croissants paired with ceremonial matcha treats. Pre-order before Dec 23 for 15% off!",
        "hashtags": [
          "#AustinEats",
          "#AustinCoffee",
          "#BrewAndBloom",
          "#HolidayGiftBox",
          "#MatchaLovers",
          "#SourdoughPastry",
          "#SupportLocalATX",
          "#AustinBakery"
        ],
        "callToAction": "Tap link in bio or DM 'HOLIDAY' to reserve your box.",
        "tone": "warm and urgent"
      },
      {
        "id": 34,
        "variantName": "Feed Post — Short & Punchy",
        "headline": "15% off pre-orders ends Dec 23",
        "caption": "Limited holiday batch! Reserve your Brew & Bloom Pastry + Matcha Gift Box before Dec 23 and save 15%.",
        "hashtags": [
          "#ATXFoodie",
          "#BrewAndBloom",
          "#HolidayTreats",
          "#AustinCafe",
          "#GiftLocal",
          "#MatchaTime",
          "#ArtisanBakery",
          "#DowntownAustin"
        ],
        "callToAction": "DM 'BOX' now to lock in your pickup time.",
        "tone": "warm and urgent"
      }
    ],
    "manualActionNotice": "Copy captions and hashtags to post manually on Instagram. Auto-posting and scheduling are not supported."
  },
  "meta": {
    "timestamp": "2026-12-18T12:48:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "CAMPAIGN_NOT_FOUND",
    "message": "Campaign with id 999 was not found for business 1",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `campaignRoutes.js` → `campaignController.js` → `campaignContentService.js`

---

### 8.2 Generate WhatsApp Promotional Message Drafts
1. **API Name:** Generate WhatsApp Promotional Message Drafts
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/campaigns/:campaignId/contents/whatsapp`
4. **Purpose:** Generates WhatsApp promotional message drafts (formatted for manual broadcast/1-to-1 copy-paste) tailored to the campaign offer and saves them to `campaign_contents`.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer), `campaignId` (integer); Body JSON (`audienceSegment` [`"vip_regulars"` | `"new_leads"` | `"corporate_gifting"`], `tone`, `variantsCount`, `includeEmojis`, `customInstructions`).
7. **Request JSON Example:**
```json
{
  "audienceSegment": "vip_regulars",
  "tone": "friendly and personal",
  "variantsCount": 2,
  "includeEmojis": true,
  "customInstructions": "Keep messages concise so customers can reply BOX to reserve"
}
```
8. **Success Response JSON Example (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "campaignId": 8,
    "channel": "whatsapp",
    "variants": [
      {
        "id": 35,
        "variantName": "VIP Regulars — Early Access",
        "headline": "Early Access: 15% Off Holiday Gift Boxes",
        "messageText": "Hi! Brew & Bloom here ☕🎄 As one of our regulars, you get early access to our Holiday Pastry Gift Boxes (sourdough pastries + ceremonial matcha treats) at 15% off! Reply BOX before Dec 23 to reserve yours for pickup.",
        "callToAction": "Reply BOX to reserve",
        "tone": "friendly and personal"
      },
      {
        "id": 36,
        "variantName": "VIP Regulars — Last-Chance Reminder",
        "headline": "Final Days for 15% Off Pre-Orders",
        "messageText": "Quick reminder from Brew & Bloom! Only a few Holiday Pastry Gift Boxes left at 15% off before Dec 23. Reply with your preferred pickup day and we'll set one aside for you!",
        "callToAction": "Reply with pickup day",
        "tone": "friendly and personal"
      }
    ],
    "manualActionNotice": "Copy message drafts to send manually via WhatsApp. Automatic WhatsApp messaging is disabled."
  },
  "meta": {
    "timestamp": "2026-12-18T12:50:00.000Z"
  }
}
```
9. **Error Response JSON Example (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "variantsCount must be between 1 and 5",
    "details": [
      { "field": "variantsCount", "issue": "Expected integer between 1 and 5" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `campaignRoutes.js` → `campaignController.js` → `campaignContentService.js`

---

## 9. CAMPAIGN RESULTS APIs

> **Manual Metrics Entry Only:** All performance metrics (`reach`, `views`, `clicks`, `enquiries`, `orders`, `revenue`, `campaignCost`) are manually recorded by the business owner after manually publishing assets. No social media analytics APIs are accessed.

### 9.1 Enter Campaign Results Manually
1. **API Name:** Enter Campaign Results Manually
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/campaigns/:campaignId/results`
4. **Purpose:** Stores manually entered campaign performance metrics in SQLite (`campaign_results`), computes ROI, and triggers Hindsight memory retention (`hindsightService.retainCampaignOutcome()`).
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer), `campaignId` (integer); Body JSON (`channelUsed`, `reach`, `views`, `clicks`, `enquiries`, `orders`, `revenue`, `campaignCost`, `reportedPeriod`, `qualitativeNotes`, `syncToHindsight`).
7. **Request JSON Example:**
```json
{
  "channelUsed": "both",
  "reach": 4100,
  "views": 4800,
  "clicks": 92,
  "enquiries": 53,
  "orders": 38,
  "revenue": 1710.0,
  "campaignCost": 380.0,
  "reportedPeriod": "2026-12-18 to 2026-12-24",
  "qualitativeNotes": "WhatsApp VIP message generated 27 of the 38 orders; 4:5 poster had strong saves on Instagram.",
  "syncToHindsight": true
}
```
8. **Success Response JSON Example (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "result": {
      "id": 5,
      "campaignId": 8,
      "businessId": 1,
      "channelUsed": "both",
      "reach": 4100,
      "views": 4800,
      "clicks": 92,
      "enquiries": 53,
      "orders": 38,
      "revenue": 1710.0,
      "campaignCost": 380.0,
      "roiPercentage": 350.0,
      "reportedPeriod": "2026-12-18 to 2026-12-24",
      "qualitativeNotes": "WhatsApp VIP message generated 27 of the 38 orders; 4:5 poster had strong saves on Instagram.",
      "hindsightRetained": true,
      "createdAt": "2026-12-25T10:00:00.000Z"
    },
    "memorySync": {
      "status": "success",
      "bankId": "gp-business-1",
      "message": "Campaign performance and qualitative learnings retained in Hindsight Memory."
    }
  },
  "meta": {
    "timestamp": "2026-12-25T10:00:00.000Z"
  }
}
```
9. **Error Response JSON Example (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Campaign result metrics cannot be negative",
    "details": [
      { "field": "revenue", "issue": "Must be >= 0" },
      { "field": "campaignCost", "issue": "Must be >= 0" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `campaignRoutes.js` → `campaignController.js` → `campaignContentService.js` + `hindsightService.js`

---

### 9.2 Get Campaign Results
1. **API Name:** Get Campaign Results
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses/:businessId/campaigns/:campaignId/results`
4. **Purpose:** Retrieves all manually logged performance result records and aggregated totals for a campaign.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer), `campaignId` (integer).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "campaignId": 8,
    "totals": {
      "reach": 4100,
      "views": 4800,
      "clicks": 92,
      "enquiries": 53,
      "orders": 38,
      "revenue": 1710.0,
      "campaignCost": 380.0,
      "roiPercentage": 350.0
    },
    "results": [
      {
        "id": 5,
        "channelUsed": "both",
        "reach": 4100,
        "views": 4800,
        "clicks": 92,
        "enquiries": 53,
        "orders": 38,
        "revenue": 1710.0,
        "campaignCost": 380.0,
        "roiPercentage": 350.0,
        "reportedPeriod": "2026-12-18 to 2026-12-24",
        "qualitativeNotes": "WhatsApp VIP message generated 27 of the 38 orders; 4:5 poster had strong saves on Instagram.",
        "hindsightRetained": true,
        "createdAt": "2026-12-25T10:00:00.000Z"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-12-25T10:05:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "CAMPAIGN_NOT_FOUND",
    "message": "Campaign with id 999 was not found for business 1",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `campaignRoutes.js` → `campaignController.js` → `campaignContentService.js`

---

### 9.3 Update Campaign Results
1. **API Name:** Update Campaign Results
2. **HTTP Method:** `PUT`
3. **URL Path:** `/api/v1/businesses/:businessId/campaigns/:campaignId/results/:resultId`
4. **Purpose:** Updates previously entered manual campaign results (recalculating ROI) and optionally re-retains the corrected learning in Hindsight Memory.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer), `campaignId` (integer), `resultId` (integer); Body JSON.
7. **Request JSON Example:**
```json
{
  "channelUsed": "both",
  "reach": 4350,
  "views": 5100,
  "clicks": 98,
  "enquiries": 57,
  "orders": 41,
  "revenue": 1845.0,
  "campaignCost": 380.0,
  "reportedPeriod": "2026-12-18 to 2026-12-25",
  "qualitativeNotes": "Updated with late holiday Eve pickups; 41 total box orders.",
  "syncToHindsight": true
}
```
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "result": {
      "id": 5,
      "campaignId": 8,
      "channelUsed": "both",
      "reach": 4350,
      "views": 5100,
      "clicks": 98,
      "enquiries": 57,
      "orders": 41,
      "revenue": 1845.0,
      "campaignCost": 380.0,
      "roiPercentage": 385.53,
      "reportedPeriod": "2026-12-18 to 2026-12-25",
      "qualitativeNotes": "Updated with late holiday Eve pickups; 41 total box orders.",
      "hindsightRetained": true
    },
    "memorySync": {
      "status": "success",
      "bankId": "gp-business-1",
      "message": "Updated campaign learning retained in Hindsight Memory."
    }
  },
  "meta": {
    "timestamp": "2026-12-25T10:10:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "CAMPAIGN_RESULT_NOT_FOUND",
    "message": "Campaign result with id 999 was not found for campaign 8",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `campaignRoutes.js` → `campaignController.js` → `campaignContentService.js` + `hindsightService.js`

---

## 10. HINDSIGHT MEMORY APIs

> **Adapter Boundary & SDK Rule:** These are **application-facing REST endpoints** owned by GrowthPilot AI. All external Hindsight communication is strictly isolated inside `backend/src/services/hindsightService.js`. Exact external Hindsight SDK method names, signatures, and HTTP routes are **not invented** in this contract and must be verified against official Hindsight documentation by Member 3 in `docs/HINDSIGHT_SETUP.md` before implementation.

### 10.1 Retain Campaign Memory
1. **API Name:** Retain Campaign Information and Results
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/memory/retain`
4. **Purpose:** Explicitly retains a campaign summary, result metrics, or marketing lesson into the business's isolated Hindsight memory bank (and records an audit entry in `hindsight_sync_logs`). Can also be used to retry a failed/offline sync.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Body JSON (`sourceType` [`"campaign_result"` | `"campaign_brief"` | `"manual_note"`], `sourceId` optional integer, `campaignId` optional integer, `content`, `tags`).
7. **Request JSON Example:**
```json
{
  "sourceType": "campaign_result",
  "sourceId": 5,
  "campaignId": 8,
  "content": "Holiday Matcha & Pastry Box Promo (Dec 18-24): 15% off pre-order bundle promoted via manual WhatsApp VIP broadcast and 4:5 Instagram poster. Generated $1,845 revenue on $380 spend (385.5% ROI, 41 orders). WhatsApp VIP list drove the majority of direct pre-orders.",
  "tags": ["seasonal_promo", "whatsapp", "instagram", "gift_box"]
}
```
8. **Success Response JSON Example (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "bankId": "gp-business-1",
    "operation": "retain",
    "status": "success",
    "fallbackUsed": false,
    "logId": 19,
    "retainedAt": "2026-12-25T10:12:00.000Z"
  },
  "meta": {
    "timestamp": "2026-12-25T10:12:00.000Z"
  }
}
```
9. **Error Response JSON Example (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Memory content is required for retain operation",
    "details": [
      { "field": "content", "issue": "Must be a non-empty string" }
    ]
  }
}
```
*(Note: If Hindsight server is temporarily unreachable, `hindsightService` logs `status: "skipped_offline"` in `hindsight_sync_logs` and returns `200`/`201` with `status: "skipped_offline"` and `fallbackUsed: true` rather than crashing the workflow.)*

10. **Responsible Member / Module:** **Member 3** — `memoryRoutes.js` → `memoryController.js` → `hindsightService.js`

---

### 10.2 Recall Relevant Previous Campaigns
1. **API Name:** Recall Relevant Previous Campaigns
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/memory/recall`
4. **Purpose:** Queries the business's Hindsight memory bank (with automatic SQLite fallback if Hindsight is offline) for relevant past campaigns, offers, channels, and outcomes.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Body JSON (`query`, `limit`).
7. **Request JSON Example:**
```json
{
  "query": "Past seasonal gift box or pastry bundle promotions on WhatsApp and Instagram",
  "limit": 5
}
```
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "bankId": "gp-business-1",
    "operation": "recall",
    "source": "hindsight",
    "fallbackUsed": false,
    "memories": [
      {
        "text": "Holiday Matcha & Pastry Box Promo (Dec 18-24) achieved 385.5% ROI with 41 orders; WhatsApp VIP broadcast drove the majority of pre-orders.",
        "category": "experience",
        "relevanceScore": 0.94
      },
      {
        "text": "Autumn Box 4:5 editorial poster received noticeably higher Instagram saves than text-heavy square promos.",
        "category": "observation",
        "relevanceScore": 0.87
      }
    ]
  },
  "meta": {
    "timestamp": "2026-12-25T10:15:00.000Z"
  }
}
```
9. **Error Response JSON Example (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Recall query string is required",
    "details": [
      { "field": "query", "issue": "Must be a non-empty string" }
    ]
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `memoryRoutes.js` → `memoryController.js` → `hindsightService.js`

---

### 10.3 Reflect on Previous Campaign Outcomes
1. **API Name:** Reflect on Previous Campaign Outcomes
2. **HTTP Method:** `POST`
3. **URL Path:** `/api/v1/businesses/:businessId/memory/reflect`
4. **Purpose:** Requests synthesized, cross-campaign strategic reasoning from Hindsight Memory (or falls back to summarized SQLite `campaign_results` + `hindsight_sync_logs` if Hindsight is offline).
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Body JSON (`query`).
7. **Request JSON Example:**
```json
{
  "query": "Which promotional channels, poster styles, and offer structures produced the best ROI for seasonal campaigns?"
}
```
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "bankId": "gp-business-1",
    "operation": "reflect",
    "source": "hindsight",
    "fallbackUsed": false,
    "answer": "Across recorded campaigns, manual WhatsApp VIP broadcasts paired with 15% pre-order bundle discounts delivered higher conversion rates and ROI than standalone generic discount posts, while 4:5 editorial posters drove stronger Instagram saves.",
    "supportingEvidence": [
      {
        "text": "Holiday Matcha & Pastry Box Promo achieved 385.5% ROI with 41 orders.",
        "sourceType": "campaign_result"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-12-25T10:16:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_NOT_FOUND",
    "message": "Business profile with id 99 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `memoryRoutes.js` → `memoryController.js` → `hindsightService.js`

---

### 10.4 Get Memory Sync Logs
1. **API Name:** Get Hindsight Memory Sync Logs
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses/:businessId/memory/logs`
4. **Purpose:** Lists historical `retain`, `recall`, and `reflect` audit records from `hindsight_sync_logs` so the user can inspect retained learnings and sync health.
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Query `operation` (`retain` | `recall` | `reflect`, optional), `limit` (default `25`).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "bankId": "gp-business-1",
    "logs": [
      {
        "id": 19,
        "operation": "retain",
        "sourceType": "campaign_result",
        "sourceId": 5,
        "payloadSummary": "Holiday Matcha & Pastry Box Promo: $1,845 revenue, 385.5% ROI, 41 orders.",
        "status": "success",
        "errorMessage": null,
        "createdAt": "2026-12-25T10:12:00.000Z"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-12-25T10:17:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_NOT_FOUND",
    "message": "Business profile with id 99 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 3** — `memoryRoutes.js` → `memoryController.js` → `hindsightService.js`

---

## 11. DASHBOARD APIs

### 11.1 Get Unified Dashboard Summary
1. **API Name:** Get Business Dashboard Summary
2. **HTTP Method:** `GET`
3. **URL Path:** `/api/v1/businesses/:businessId/dashboard`
4. **Purpose:** Aggregates all dashboard widgets in a single response: high-level KPI summary, revenue summary, sales trends, campaign performance overview, influencer shortlist summary, recent posters, and latest AI insight. *(Detailed sales drill-downs are served by `GET /api/v1/businesses/:businessId/sales/analytics`.)*
5. **Authentication Requirement:** Required (`Authorization: Bearer <token>` + ownership check).
6. **Request Parameters:** Path `businessId` (integer); Query `days` (integer, default `30`, max `365`).
7. **Request JSON Example:** None (`GET` request with no body).
8. **Success Response JSON Example (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "dashboardSummary": {
      "periodDays": 30,
      "totalRevenue": 18450.0,
      "revenueGrowthPercent": 14.2,
      "totalOrders": 312,
      "activeCampaignsCount": 2,
      "generatedPostersCount": 4,
      "downloadedPostersCount": 3
    },
    "revenueSummary": {
      "currency": "USD",
      "currentPeriodRevenue": 18450.0,
      "previousPeriodRevenue": 16155.0,
      "averageOrderValue": 59.13,
      "topChannel": "in_store"
    },
    "salesTrends": [
      { "date": "2026-12-15", "revenue": 610.5, "orders": 14 },
      { "date": "2026-12-16", "revenue": 685.0, "orders": 16 },
      { "date": "2026-12-17", "revenue": 742.0, "orders": 19 }
    ],
    "campaignPerformance": {
      "totalCampaigns": 4,
      "totalLoggedRevenue": 3120.0,
      "totalLoggedCost": 720.0,
      "averageRoiPercentage": 333.33,
      "recentCampaigns": [
        {
          "id": 8,
          "title": "Holiday Matcha & Pastry Box Promo",
          "status": "completed",
          "revenue": 1845.0,
          "campaignCost": 380.0,
          "roiPercentage": 385.53
        }
      ]
    },
    "influencerSummary": {
      "shortlistedCount": 3,
      "contactedManuallyCount": 1,
      "agreedCount": 1,
      "topShortlisted": [
        {
          "recommendationId": 21,
          "name": "Maya Lin",
          "handle": "@mayabitesatx",
          "estimatedFairFee": 360,
          "status": "contacted_manually"
        }
      ]
    },
    "latestInsight": {
      "id": 12,
      "executiveSummary": "Revenue grew 14.2% to $18,450 across 312 orders, led by Iced Matcha Latte and manual WhatsApp gift-box pre-orders.",
      "createdAt": "2026-12-18T12:20:00.000Z"
    }
  },
  "meta": {
    "timestamp": "2026-12-25T10:20:00.000Z"
  }
}
```
9. **Error Response JSON Example (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_NOT_FOUND",
    "message": "Business profile with id 99 was not found",
    "details": []
  }
}
```
10. **Responsible Member / Module:** **Member 2** — `dashboardRoutes.js` → `dashboardController.js` → `dashboardService.js`

---

## 12. ERROR HANDLING

### 12.1 Standard Error Envelope
Every non-2xx JSON response generated by `backend/src/middleware/errorHandler.js` (owned by **Member 2**) follows this exact schema:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable description of what went wrong",
    "details": [
      {
        "field": "optionalFieldName",
        "issue": "Specific validation or constraint explanation"
      }
    ]
  }
}
```

### 12.2 HTTP Status Codes & Canonical Error Codes

| Category | HTTP Status | Error `code` Examples | When Returned |
| :--- | :--- | :--- | :--- |
| **Validation Errors** | `400 Bad Request` | `VALIDATION_ERROR`, `INVALID_DATE_RANGE`, `INVALID_CAMPAIGN_STATUS` | Missing required fields, invalid types, negative numeric values, disallowed enum values (e.g., attempting `"scheduled"`). |
| **Unprocessable Import** | `422 Unprocessable Entity` | `CSV_PARSE_ERROR`, `MALFORMED_PAYLOAD` | CSV sales import contains unreadable rows or mismatched headers. |
| **Authentication Errors** | `401 Unauthorized` | `UNAUTHORIZED`, `INVALID_CREDENTIALS`, `TOKEN_EXPIRED` | Missing/malformed Bearer token, invalid login credentials, or token invalidated via `/auth/logout`. |
| **Authorization / Ownership** | `403 Forbidden` | `FORBIDDEN_BUSINESS_ACCESS` | Authenticated user attempts to access or modify a `businessId` or `posterId` owned by another user. |
| **Not-Found Errors** | `404 Not Found` | `BUSINESS_NOT_FOUND`, `SALE_NOT_FOUND`, `INFLUENCER_NOT_FOUND`, `CAMPAIGN_NOT_FOUND`, `POSTER_NOT_FOUND`, `POSTER_FILE_NOT_FOUND`, `CAMPAIGN_RESULT_NOT_FOUND` | Requested resource ID does not exist in SQLite or poster image file is missing on disk. |
| **Conflict Errors** | `409 Conflict` | `EMAIL_ALREADY_EXISTS`, `DUPLICATE_RESOURCE` | Registration email already exists or unique constraint violation. |
| **Upstream AI / External Errors** | `502 Bad Gateway` / `503 Service Unavailable` | `LLM_PROVIDER_ERROR`, `IMAGE_GENERATION_FAILED`, `SERVICE_UNAVAILABLE` | External LLM API or image-generation provider failed/timed out, or SQLite health check failed. |
| **Server Errors** | `500 Internal Server Error` | `INTERNAL_SERVER_ERROR`, `DATABASE_ERROR` | Unhandled runtime exceptions or unexpected SQLite errors (stack traces are logged server-side only, never exposed to clients). |

### 12.3 Concrete Error Format Examples

**Validation Error (`400 Bad Request`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "field": "budget", "issue": "Expected number >= 0" },
      { "field": "targetChannels", "issue": "Must contain at least one of: instagram, whatsapp" }
    ]
  }
}
```

**Authentication Error (`401 Unauthorized`):**
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication token is missing, invalid, or expired",
    "details": []
  }
}
```

**Not-Found Error (`404 Not Found`):**
```json
{
  "success": false,
  "error": {
    "code": "CAMPAIGN_NOT_FOUND",
    "message": "Campaign with id 42 was not found for business 1",
    "details": []
  }
}
```

**Server Error (`500 Internal Server Error`):**
```json
{
  "success": false,
  "error": {
    "code": "INTERNAL_SERVER_ERROR",
    "message": "An unexpected server error occurred",
    "details": []
  }
}
```
