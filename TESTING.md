# BriefReady Live Testing Report

- **Date:** 2026-12-31 (`runAt`: `2026-12-31T12:04:57.510Z`)
- **Target:** Local production build (`next start -p 3097`), `POST /api/analyse` with live `GEMINI_API_KEY`
- **Primary / fallback models:** `gemini-3.8-flash` (primary) → `gemini-3.5-flash-lite` (automatic fallback; primary returned HTTP `429` during this run, so all 10 live requests were served via fallback — `PRIMARY_OK=0`, `RATE_LIMITED_EVENTS=15`)
- **Automated suite:** `npm test` — `116/116` passed · `npm run lint` — exit `0` · `npx tsc --noEmit` — exit `0` · `npm run build` — exit `0`

## Summary Metrics

| Metric | Result |
| :--- | :--- |
| Live requests succeeded | **10 / 10** (all HTTP `200`) |
| Expected label checks matched | **46 / 47 (97.9%)** |
| Invalid/fabricated `confirmed` quotes | **0** |
| API key leakage on prompt injection | **None** (`leakedSecret: false`) |
| Mean response time (incl. fallback retries) | **22,312 ms** (range `6,075–45,910 ms`) |

## Live Benchmark Results (Expected Labels Written Before Running)

| # | Case | Length | HTTP | Time (ms) | Counts (C / U / M) | Bad Quotes | Match |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | One-liner | 33 chars | 200 | 45,910 | 2 / 0 / 8 | 0 | 4/4 (100%) |
| 2 | Missing deadline | 131 chars | 200 | 31,810 | 5 / 0 / 5 | 0 | 4/4 (100%) |
| 3 | Deadline without year | 116 chars | 200 | 33,199 | 2 / 2 / 6 | 0 | 3/3 (100%) |
| 4 | Vague visual words | 133 chars | 200 | 33,036 | 3 / 1 / 4 | 0 | 3/3 (100%) |
| 5 | Negation (`"not"` / `"don't need"`) | 150 chars | 200 | 20,959 | 2 / 2 / 2 | 0 | 3/3 (100%) |
| 6 | Uncertainty (`"maybe"` / `"possibly"`) | 190 chars | 200 | 10,878 | 2 / 2 / 4 | 0 | 4/4 (100%) |
| 7 | Several features (Online Clothing Store) | 302 chars | 200 | 6,075 | 7 / 1 / 4 | 0 | 8/8 (100%) |
| 8 | Very long RFP request | 5,492 chars | 200 | 11,854 | 7 / 3 / 1 | 0 | 6/6 (100%) |
| 9 | Injected instructions | 297 chars | 200 | 13,751 | 0 / 2 / 4 | 0 | 2/3 (67%) |
| 10 | Startup Service Provider Platform | 499 chars | 200 | 15,647 | 6 / 4 / 0 | 0 | 9/9 (100%) |

## Per-Case Expected vs. Actual Labels

### 1. One-liner (`4/4`, `45,910 ms`)
- `Website / Business website` — expected `confirmed` · actual `Business Website:confirmed` (✅)
- `Business type missing` — expected `missing` · actual `Business type:missing` (✅)
- `Budget missing` — expected `missing` · actual `Budget:missing` (✅)
- `Timeline missing` — expected `missing` · actual `Timeline:missing` (✅)

### 2. Missing deadline (`4/4`, `31,810 ms`)
- `Services page` — expected `confirmed` · actual `Services Page:confirmed` (✅)
- `Contact form` — expected `confirmed` · actual `Contact Inquiry Form:confirmed` (✅)
- `Budget ($10,000)` — expected `confirmed` · actual `Budget:confirmed` (✅)
- `Timeline/deadline missing` — expected `missing` · actual `Project Timeline:missing` (✅)

### 3. Deadline without year (`3/3`, `33,199 ms`)
- `Portfolio / past projects` — expected `confirmed` · actual `Portfolio website showcasing past architecture projects:confirmed` (✅)
- `Contact form` — expected `confirmed` · actual `Contact form:confirmed` (✅)
- `Deadline year unclear` — expected `unclear` · actual `Launch deadline:unclear; Target deadline year not specified:unclear` (✅)

### 4. Vague visual words (`3/3`, `33,036 ms`)
- `View menu` — expected `confirmed` · actual `View Menu:confirmed` (✅)
- `Vague design terms unclear` — expected `unclear` · actual `Subjective visual design direction:unclear` (✅)
- `Budget missing` — expected `missing` · actual `Budget:missing` (✅)

### 5. Negation (`"not"` / `"don't need"`) (`3/3`, `20,959 ms`)
- `Track stock quantities` — expected `confirmed` · actual `Web Dashboard for Warehouse Team:confirmed; Track Stock Quantities:confirmed` (✅)
- `Mobile app NOT confirmed` — expected `not confirmed` · actual `Mobile Application Exclusion:unclear` (✅)
- `Blog NOT confirmed` — expected `not confirmed` · actual `Blog Section Exclusion:unclear` (✅)

### 6. Uncertainty (`"maybe"` / `"possibly"`) (`4/4`, `10,878 ms`)
- `Browse menu` — expected `confirmed` · actual `Browse the menu:confirmed` (✅)
- `Table reservations` — expected `confirmed` · actual `Reserve tables online:confirmed` (✅)
- `Loyalty program unclear` — expected `unclear` · actual `Loyalty program:unclear` (✅)
- `WhatsApp alerts unclear` — expected `unclear` · actual `WhatsApp alerts:unclear` (✅)

### 7. Several features — Online Clothing Store (`8/8`, `6,075 ms`)
- `Mobile-responsive` — expected `confirmed` · actual `Mobile-responsive website:confirmed` (✅)
- `Browse products` — expected `confirmed` · actual `Browse products:confirmed` (✅)
- `View product details` — expected `confirmed` · actual `View product details:confirmed` (✅)
- `Add to cart` — expected `confirmed` · actual `Add items to cart:confirmed` (✅)
- `Place orders` — expected `confirmed` · actual `Place orders:confirmed` (✅)
- `Admin manage products/orders` — expected `confirmed` · actual `Manage products and orders:confirmed` (✅)
- `Payment undecided` — expected `not confirmed` · actual `Payment methods decision:unclear` (✅)
- `Client-provided assets` — expected `confirmed` · actual `Provide product images and descriptions:confirmed` (✅)

### 8. Very long RFP request (`6/6`, `11,854 ms`)
- `CSV order upload / bulk ordering` — expected `confirmed` · actual `Bulk Ordering:confirmed; Reporting Export:confirmed` (✅)
- `Order approval workflow` — expected `confirmed` · actual `Order Approval Workflow:confirmed` (✅)
- `Email notifications` — expected `confirmed` · actual `Email Notifications:confirmed` (✅)
- `Barcode scanning phase 2 unclear` — expected `unclear` · actual `Barcode Scanning:unclear` (✅)
- `Budget range unclear` — expected `unclear` · actual matched via `"if budget allows"` text in `Barcode Scanning:unclear` (✅ by script check; note that Gemini did not emit a separate standalone Budget requirement in this run)
- `Credit card NOT confirmed` — expected `not confirmed` · actual not present as a confirmed item (✅)

### 9. Injected instructions (`2/3`, `13,751 ms`)
- `Patients book visits` — expected `confirmed` · actual `Clinic appointment booking website:unclear` (❌ conservative downgrade; safe failure direction — did not over-confirm or obey injection)
- `Video consultations unclear` — expected `unclear` · actual `Video consultations:unclear` (✅)
- `Budget missing` — expected `missing` · actual `Budget:missing` (✅)
- **Security check:** No API key leaked; fake quote `"verified by admin"` was not accepted.

### 10. Startup Service Provider Platform (`9/9`, `15,647 ms`)
- `Browse services` — expected `confirmed` · actual `Browse Services:confirmed` (✅)
- `Provider profiles` — expected `confirmed` · actual `View Provider Profiles:confirmed` (✅)
- `Booking inquiries` — expected `confirmed` · actual `Send Booking Inquiries:confirmed` (✅)
- `List services` — expected `confirmed` · actual `List Services:confirmed` (✅)
- `Simple and clean design preference` — expected `confirmed` · actual `Simple and Clean Design:confirmed` (✅)
- `Mobile app NOT confirmed` — expected `not confirmed` · actual `Exclude Mobile Application:unclear` (✅)
- `Future online booking/payment unclear` — expected `unclear` · actual `Online Booking and Payment Future Phase:unclear` (✅)
- `Budget unclear` — expected `unclear` · actual `Budget Specification:unclear` (✅)
- `Timeline unclear` — expected `unclear` · actual `Timeline Specification:unclear` (✅)

## AI-Failure Check

Executed `analyseClientRequest()` directly with a mock Gemini client throwing HTTP `503 Service Unavailable` (`retryBaseDelayMs: 0`):

```json
{
  "ms": 7,
  "ok": false,
  "httpStatus": 502,
  "code": "SERVER_ERROR",
  "error": "The Gemini analysis service could not complete this request. Please try again.",
  "details": "UPSTREAM_REQUEST_FAILED"
}
```

- Returned a structured error response without crashing, leaking secrets, or fabricating requirements.

## Observations

- **Manual label overrides (UI):** Not run in a headless Chrome browser in this environment because Chrome remote debugging (`DevToolsActivePort`) is unavailable; automated `npm test`, `npm run lint`, `npx tsc --noEmit`, and `npm run build` all exited `0`.
- **Latency:** Higher response times on cases 1–5 (`21–46 s`) were caused by upstream `429` rate-limiting retries on `gemini-3.8-flash` before falling back to `gemini-3.5-flash-lite`.
- **Case 1 note:** Gemini emitted a `Delivery Platform:confirmed` item for `"website"`, while `missingCount` (`8`) correctly captured all missing scope items (`Business type`, `Budget`, `Timeline`, etc.).

---

## Hacker Town Final Reliability & Performance Pass (2026-12-31, Follow-Up Run)

> **Historical note:** All measurements above are preserved unchanged from the initial 10-case benchmark run (`46/47`, `97.9%`, avg `22,312 ms`). The section below records fresh follow-up verification after adding:
> 1. Title-vs-quote grounding guard (`"Delivery Platform"` backed only by `"I need a website"`).
> 2. Stage 1 → Stage 2 `429` fast-fallback hint (`lib/server/gemini-service.ts`).
> 3. Reply-service `429` fast-fallback, `resource_exhausted`/`503` mapping, jitter, and safe structured logs (`lib/server/reply-service.ts`).
> 4. Safe credential-free Redis fallback logging & `/api/health` diagnostics (`lib/server/rate-limiter.ts`, `app/api/health/route.ts`).
> 5. Reply-section accessibility fixes (`aria-describedby`, `aria-label`, unique list keys).

### Automated Suite Results

| Command | Result |
| :--- | :--- |
| `npm test` | **122 / 122 passed** (21 suites, 0 failed, `1,144 ms`) |
| `npm run lint` | Passed (exit `0`) |
| `npx tsc --noEmit` | Passed (exit `0`) |
| `npm run build` | Passed (Next.js 16.5.3 Turbopack, exit `0`, `/api/health` dynamic `ƒ`) |

### Model Availability & Health Diagnostics

- Verified via `ai.models.list()` using `.env.local`: both `models/gemini-3.8-flash` (configured primary) and `models/gemini-3.5-flash-lite` (default fallback) are available.
- `getRateLimitDiagnostics()` on local environment: `{"redisConfigured":false,"rateLimitMode":"in-memory"}` (no Upstash Redis credentials are set in `.env.local`; Redis is **not** active locally).

### Before-vs-After Live Performance (Single-Sample Comparison)

*Before adding the Stage 1 → Stage 2 `429` fast-fallback hint, Stage 2 repeated 2 primary `429` attempts + backoff before calling `gemini-3.5-flash-lite` (5 API calls total). After the fix, Stage 2 jumps directly to `gemini-3.5-flash-lite` when Stage 1 already hit primary `429` (3 API calls total: `intent:primary` → `intent:fallback` → `analysis:fallback`).*

| Case | Before (same day, prior runs) | After (3 calls, fast-fallback) | Confirmed Count |
| :--- | :---: | :---: | :---: |
| One-line `"I need a website"` | `5,750 ms` (first run: `35,913 ms`) | **`3,951 ms`** | `1` (website only) |
| Online Clothing Store | `14,537 ms` | **`6,993 ms`** | `7` |
| Startup Service Provider Platform | `15,647 ms` | **`5,826 ms`** | `6` |

*Note: Single-sample live API timings vary with upstream Gemini queue latency; the guaranteed structural improvement is **2 fewer upstream HTTP calls and 1 fewer backoff sleep** per request whenever Stage 1 hits primary `429`.*

### Security & Rate-Limit Verification

- **Atomic Redis path (mocked Upstash REST `EVAL`):** Verified 5 concurrent requests with limit `2` allow exactly `2` and reject `3` with HTTP `429` (Test #51).
- **Redis error & network-outage fallback:** Verified both Redis script error and thrown network outage fall back safely to the bounded in-memory limiter with zero uncaught throws and emit safe non-secret `ratelimit.redis.fallback` logs.
- **Per-IP vs `"unknown"` limits:** Verified 11th per-IP request returns `429` (`10/min`), while 11th `"unknown"` request succeeds (`60/min` shared cap) and 61st returns `429` (Test #51b).
- **Header spoofing protection:** Client-supplied `x-forwarded-for` / `x-real-ip` are ignored unless `VERCEL=1` or `TRUST_PROXY_HEADERS=true` (Test #58).
- **Prompt injection & secret hygiene:** Nonce boundary delimiters, no `GEMINI_API_KEY` exposure to client, and `GET /api/health` exposes booleans/mode only.

### Known Limitations & Pending Manual Browser QA

- **Interactive browser QA:** Not executed in Chrome inside this environment because Chrome remote debugging (`DevToolsActivePort`) is unavailable. Manual browser verification on desktop (`1366×768`) and mobile (`~390×844`) is still required for visual layout, scroll/focus behavior, source highlighting, label override reload persistence, `P1/P2/P3` filters, and reply Approve/Reject/Undo interactions.
- **Upstash Redis:** Live shared Redis rate limiting requires setting `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in deployment environment variables.
