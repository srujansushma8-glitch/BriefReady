# BriefReady

**Live demo:** `https://your-deployment-url.example.com` *(replace with live link)*

BriefReady turns raw, vague client project requests into an editable, evidence-backed project brief separating **Confirmed**, **Unclear**, and **Missing** items before development begins.

## Problem

Client emails, chat threads, and discovery notes mix concrete scope with vague adjectives, tentative budgets, deferred ideas, and unspoken gaps. Jumping straight into quotes or code causes scope creep, missed blockers, and rework.

## 3-Step Demo

1. **Paste or try a sample:** Open `/workspace` (no login required), paste a client request, or click **Try a sample** and press **Analyse Request**.
2. **Inspect evidence & priorities:** Click **Locate in source** to highlight exact client quotes, filter clarification questions by **P1 / P2 / P3** blocking impact, mark questions resolved, and edit brief fields with original-vs-edited comparison.
3. **Analyse client replies & copy:** Paste a client reply into the **Client reply** tab to get quote-verified update proposals (requires explicit **Approve update** / **Reject** / **Undo**), then copy the brief, checklist, questions, or full Markdown report.

## Architecture

```mermaid
flowchart LR
  UI["Workspace UI<br/>/workspace"] -->|"POST /api/analyse"| Analyse["Analyse Route<br/>lib/server/http.ts + rate-limiter.ts"]
  UI -->|"POST /api/analyse-reply"| Reply["Reply Route<br/>lib/server/http.ts + rate-limiter.ts"]
  Health["GET /api/health"] --> Env["GEMINI_API_KEY check"]

  Analyse --> Gemini["Gemini Service<br/>gemini-3.8-flash → gemini-3.5-flash-lite"]
  Gemini --> Verify["Evidence Verifier<br/>lib/server/evidence-verifier.ts"]
  Verify --> Rules["Rule Checks<br/>lib/server/rule-checks.ts"]
  Rules --> Schema["Zod Validation<br/>lib/schemas/brief.ts"]
  Schema --> UI

  Reply --> ReplySvc["Reply Service<br/>lib/server/reply-service.ts"]
  ReplySvc --> Verify
  Verify --> UI
```

## How Quote Verification Works

Core invariant: **No exact quote, no Confirmed.**

- **Verbatim substring check** (`lib/utils/quote-match.ts`): Every `confirmed` requirement, deliverable, and reply proposal must carry a non-empty `sourceQuote` / `replyQuote` matching the submitted text verbatim (outer whitespace trimmed; casing normalized to the original slice). Fabricated, paraphrased, or ellipsis-spliced quotes are rejected.
- **Negation, uncertainty, and conditional checks** (`lib/server/evidence-verifier.ts`): Negated clauses, hedges (`maybe`, `possibly`, `roughly`, `tentative`, `around ₹...`), deferred phrasing (`in the future`, `phase 2`), flexible timelines, and unframed vague design terms are downgraded from `confirmed` to `unclear`. Sentence- and contrast-scoped checks keep positive requirements confirmed when an unrelated sentence or contrast clause contains negation (e.g., `"UPI, not cash on delivery"`).
- **Cross-checks & safety** (`lib/server/evidence-verifier.ts`, `lib/server/rule-checks.ts`): Blocks online payment gateway claims when only online ordering was requested, strips inferred calendar years and currency amounts not present in source text, flags contradictions, preserves explicit exclusions in `outOfScope`, records client-provided assets separately from developer deliverables, and keeps `POST /api/analyse` inputs wrapped in unique nonce delimiter tags.
- **Deterministic blocking priorities** (`lib/utils/priorities.ts`): Assigns **P1** (blocks starting), **P2** (blocks delivery planning), and **P3** (refinement/optional policies) based on project impact.

## Local Setup

Requirements: Node.js 22+ and npm.

```bash
npm install
cp .env.example .env.local
# Set GEMINI_API_KEY in .env.local
npm run dev
```

Open `http://localhost:3000/workspace` (health check: `http://localhost:3000/api/health`).

### Environment Variables (`.env.example`)

| Variable | Required | Notes |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Yes (for live AI) | Server-only Gemini API key. Never exposed to the client. |
| `GEMINI_MODEL` | No | Overrides primary model (default `gemini-3.8-flash`; fallback `gemini-3.5-flash-lite`). |
| `ANALYSE_TIMEOUT_MS` | No | Overrides overall analysis timeout in ms. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | No | Optional shared Redis rate limiter (falls back to in-memory limiter). |
| `TRUST_PROXY_HEADERS` | No | Set `true` only behind a trusted reverse proxy (`false` by default). |
| `AUTH_SECRET` / `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` / `AUTH_URL` | No | Present in `.env.example` for legacy `/api/auth/[...nextauth]` files; `/workspace` does not require sign-in. |

## Scripts

```bash
npm test       # Runs tests/backend.test.ts, tests/evidence-verifier.test.ts, tests/round2.test.ts
npm run lint   # ESLint
npm run build  # Production Next.js build
npm start      # Start production server
```

## Limitations

- **No database persistence:** Briefs, edits, resolved questions, and reply approvals live in client state only; copy/export before refreshing or clearing.
- **Single-instance rate limit fallback:** Without Upstash Redis credentials, rate limits (10/min per trusted IP, 60/min shared for `"unknown"`) are stored in process memory and not shared across instances.
- **3-state status enum:** Requirements and proposals use `confirmed`, `unclear`, or `missing`; explicit exclusions (e.g., `"no mobile app"`) are preserved verbatim in `outOfScope` rather than a separate status badge.
- **Upstream API quota:** Live analysis depends on your `GEMINI_API_KEY` quota; if `gemini-3.8-flash` rate-limits (`429`), requests automatically fall back to `gemini-3.5-flash-lite`.
- **Legacy auth files:** Auth.js route/config files and `next-auth` remain in the repo, though the workspace opens directly without authentication.
