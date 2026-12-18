# Hindsight Memory Setup & Verified SDK Reference

> **Verified Against:** Installed `@vectorize-io/hindsight-client` (`dist/index.d.mts`, `dist/index.mjs`, `README.md`)  
> **Isolation Boundary:** All Hindsight communication is encapsulated inside [hindsightService.js](file:///c:/Users/saket/GrowthPilot-AI/backend/src/services/hindsightService.js).

---

## 1. Local / Hosted Hindsight Service Configuration

GrowthPilot AI connects to a running Hindsight server via `backend/.env`:

```env
HINDSIGHT_API_URL=http://localhost:8888
HINDSIGHT_API_KEY=
HINDSIGHT_TIMEOUT_MS=6000
```

### Option A: Self-Hosted via Docker (Recommended for Local Development)
If Docker Desktop is installed locally:

```powershell
docker run -it --pull always --name hindsight --restart unless-stopped `
  -p 8888:8888 -p 9999:9999 `
  -e HINDSIGHT_API_LLM_API_KEY=<your-llm-api-key> `
  -v hindsight-data:/home/hindsight/.pg0 `
  ghcr.io/vectorize-io/hindsight:latest
```

- **Hindsight API URL:** `http://localhost:8888`
- **Hindsight Web UI:** `http://localhost:9999`

### Option B: Hosted Hindsight Endpoint
Set `HINDSIGHT_API_URL` and `HINDSIGHT_API_KEY` in `backend/.env` to your hosted Hindsight URL and bearer key.

---

## 2. Verified `@vectorize-io/hindsight-client` Signatures

Inspected directly from `backend/node_modules/@vectorize-io/hindsight-client/dist/index.d.mts`:

- **Constructor:**
  ```js
  import { HindsightClient } from '@vectorize-io/hindsight-client';
  const client = new HindsightClient({ baseUrl, apiKey });
  ```
- **Health / Version:** `await client.getVersion({ signal })`
- **Bank Provisioning:**
  ```js
  await client.createBank(bankId, {
    name: business.name,
    reflectMission: '...',
    retainMission: '...',
    signal
  });
  ```
- **Retain (Store Memory):**
  ```js
  await client.retain(bankId, contentString, {
    timestamp: new Date().toISOString(),
    context: sourceType,
    metadata: { ... },
    tags: [...],
    signal
  });
  ```
- **Recall (Retrieve Memories):**
  ```js
  const res = await client.recall(bankId, queryString, {
    budget: 'mid',
    signal
  });
  // Returns { results: [{ id, text, type, context, ... }] }
  ```
- **Reflect (Synthesize Lessons):**
  ```js
  const res = await client.reflect(bankId, queryString, {
    budget: 'low',
    includeFacts: true,
    signal
  });
  // Returns { text, based_on?: { memories?: [...] } }
  ```

---

## 3. Bank Isolation & Honest Offline Behavior

- **Per-Business Bank Isolation:** Every business has a unique `hindsight_bank_id` (`gp-business-<id>`). No two businesses ever share a bank ID.
- **No Fake Retain Claims:** If `HINDSIGHT_API_URL` is unconfigured or unreachable, `retain` logs `status = 'skipped_offline'` (or `'failed'`) in `hindsight_sync_logs` and keeps `campaign_results.hindsight_retained = 0` so the user can retry later via `POST /api/v1/businesses/:businessId/memory/retain`.
- **SQLite Fallback for Recall & Reflect:** When Hindsight is unreachable or unconfigured, `recall` and `reflect` query the business's own SQLite `campaign_results` and successful/local `hindsight_sync_logs` and explicitly return `source: 'sqlite_fallback'` and `fallbackUsed: true`.
