# BriefReady

**Live Demo:** https://brief-ready-sigma-murex.vercel.app

Try the deployed BriefReady application directly in your browser—no sign-in required. Open the workspace to paste a client request (or click **Try a sample**), inspect quote-verified requirements, review P1/P2/P3 clarification questions, and copy your project brief.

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
  Health["GET /api/health"] --> Env["Gemini + Redis<br/>non-secret diagnostics"]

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
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | No | Enables shared atomic Redis Lua `EVAL` rate limiting across instances. Falls back to in-memory limiter when unset or unreachable. |
| `TRUST_PROXY_HEADERS` | No | Set `true` only behind a trusted reverse proxy (`false` by default). |
| `AUTH_SECRET` / `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` / `AUTH_URL` | No | Present in `.env.example` for legacy `/api/auth/[...nextauth]` files; `/workspace` does not require sign-in. |

## Deployment Configuration

- Deploy as a standard Next.js 16 App Router app (e.g., Vercel; `maxDuration = 120` is set on `/api/analyse` and `/api/analyse-reply`).
- Set `GEMINI_API_KEY` (required). Optionally set `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, and `ANALYSE_TIMEOUT_MS`.
- For multi-instance / serverless deployments, set **both** `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` so rate limits are shared atomically via Redis Lua `EVAL` instead of per-instance memory.
- Verify deployment health at `GET /api/health`, which returns non-secret diagnostics:
  ```json
  { "status": "ok", "geminiConfigured": true, "redisConfigured": false, "rateLimitMode": "in-memory" }
  ```

## Testing Results

Full pre-written expectations, raw per-case outcomes, timings, and follow-up reliability measurements are in [TESTING.md](./TESTING.md).

- **Automated tests (`npm test`):** `122 / 122` passed (21 suites, 0 failed)
- **Static checks:** `npm run lint` (exit `0`), `npx tsc --noEmit` (exit `0`), `npm run build` (exit `0`)
- **Live 10-case Gemini benchmark:** `10 / 10` HTTP `200`, `46 / 47` (`97.9%`) expected checks matched, `0` fabricated `confirmed` quotes, `0` secret leaks on prompt injection
- **Live `429` fast-fallback follow-up (3 calls instead of 5):** one-line website `3,951 ms`, Online Clothing Store `6,993 ms`, Startup Service Provider Platform `5,826 ms`

## Implemented Features vs. Future Improvements

- **Implemented:** No-login `/workspace`, **Try a sample** button, two-stage Gemini intent + brief extraction with `429` fast-fallback (`gemini-3.8-flash` → `gemini-3.5-flash-lite`), strict verbatim quote verification & title-support guard, rule-based gap checks, click-to-highlight source navigation (with multi-occurrence Prev/Next), manual requirement label overrides (`Edited by you` + reset), editable brief with original comparison, deliverables checklist, `P1 / P2 / P3` blocking priority filters & resolution tracking, client-reply analysis with explicit Approve/Reject/Undo & contradiction detection, Markdown copy/export (including `Missing Requirements` and approved reply updates), `sessionStorage` tab persistence, safe `/api/health` diagnostics, optional atomic Upstash Redis rate limiting, and GitHub Actions CI.
- **Future improvements (not yet implemented):** Database-backed persistence & history, interactive user accounts/team sharing, PDF/DOCX export, and live shared Redis provisioned in production environment.

## Scripts

```bash
npm test       # Runs tests/backend.test.ts, tests/evidence-verifier.test.ts, tests/round2.test.ts
npm run lint   # ESLint
npm run build  # Production Next.js build
npm start      # Start production server
```

## Limitations

- **No database persistence:** Work is saved in the browser tab's `sessionStorage` and survives refreshes, but is lost when the tab closes or when you click **New Analysis**; there is no database.
- **Single-instance rate limit fallback:** Without Upstash Redis credentials, rate limits (10/min per trusted IP, 60/min shared for `"unknown"`) are stored in process memory and not shared across instances.
- **3-state status enum:** Requirements and proposals use `confirmed`, `unclear`, or `missing`; explicit exclusions (e.g., `"no mobile app"`) are preserved verbatim in `outOfScope` rather than a separate status badge.
- **Upstream API quota:** Live analysis depends on your `GEMINI_API_KEY` quota; if `gemini-3.8-flash` rate-limits (`429`), requests automatically fall back to `gemini-3.5-flash-lite`.
- **Legacy auth files:** Auth.js route/config files and `next-auth` remain in the repo, though the workspace opens directly without authentication.

## Team and contributions

### 1. Srujan S — AI Integration & Backend Development

- Designed and developed the backend architecture of BriefReady.
- Integrated the Gemini API for analysing client requirements and generating structured project briefs.
- Implemented requirement classification into Confirmed, Unclear, and Missing categories.
- Developed evidence verification to ensure confirmed requirements are supported by exact client statements.
- Implemented validation and safeguards to handle vague requirements, uncertainty, contradictions, and negations.
- Developed the client-reply analysis workflow to identify new requirements and proposed changes.
- Implemented the approval, rejection, and undo logic for proposed changes.
- Worked on API reliability, error handling, rate limiting, testing, and backend integration.
- Contributed to GitHub integration and overall project development.

### 2. Varsha A — Frontend Development & UI/UX

- Designed and developed the frontend interface of BriefReady.
- Worked on the overall user experience and visual presentation of the application.
- Developed and improved the project workspace and analysis result components.
- Implemented the interface for displaying requirement classifications and supporting evidence.
- Worked on evidence highlighting and navigation between client statements and extracted requirements.
- Improved the client-question interface, including P1, P2, and P3 priority filters.
- Worked on editable brief components, unsaved-edit protection, copy functionality, and clear content attribution.
- Contributed to responsive design, usability improvements, accessibility considerations, and frontend testing.

### 3. Joint Contributions

- Collaborated on planning and implementing the three major improvements proposed in the project plan.
- Integrated the frontend and backend into a unified working application.
- Tested the end-to-end workflow and resolved integration issues.
- Reviewed the application against the original project objectives.
- Collaborated on improving the reliability, usability, and overall quality of BriefReady.
