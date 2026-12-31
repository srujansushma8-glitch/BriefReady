import { randomBytes } from "node:crypto";
import { ApiError, GoogleGenAI, ThinkingLevel } from "@google/genai";
import {
  analyseRequestSchema,
  briefAnalysisSchema,
  type ApiErrorCode,
  type BriefAnalysis,
} from "@/lib/schemas/brief";
import {
  verifyAnalysisEvidence,
  type VerificationSummary,
} from "@/lib/server/evidence-verifier";
import {
  buildIntentRejectionMessage,
  INTENT_CLASSIFICATION_JSON_SCHEMA,
  INTENT_CLASSIFICATION_SYSTEM_INSTRUCTION,
  INTENT_MAX_OUTPUT_TOKENS,
  intentClassificationSchema,
  shouldProceedToBriefAnalysis,
  type IntentCategory,
  type IntentClassification,
} from "@/lib/server/intent-classifier";
import {
  BRIEF_ANALYSIS_JSON_SCHEMA,
  BRIEF_ANALYSIS_SYSTEM_INSTRUCTION,
  buildUntrustedRequestPrompt,
} from "@/lib/server/prompts";
import {
  INVALID_PROJECT_REQUEST_MESSAGE,
  validateProjectRequest,
} from "@/lib/server/request-validator";
import { applyRuleBasedChecks } from "@/lib/server/rule-checks";

/**
 * Primary model verified in Google's official docs and `ai.models.list()`.
 */
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
/**
 * Verified lower-latency fallback model used once when the primary model
 * fails with a transient 503/504/429/5xx or per-attempt timeout.
 */
export const DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash-lite";
/**
 * Low thinking reduces unnecessary reasoning latency for structured extraction.
 * Supported on both `gemini-3.8-flash` and `gemini-3.5-flash-lite`.
 * (Note: `MINIMAL` is rejected by `gemini-3.8-flash`.)
 */
export const DEFAULT_THINKING_LEVEL = ThinkingLevel.LOW;
/**
 * Overall deadline across Stage 1 (intent) + Stage 2 (analysis), including retries/fallback.
 * Stays safely below `maxDuration = 120` in `app/api/analyse/route.ts` (compatible with
 * Vercel Fluid Compute Hobby 300s / Pro 800s limits). Operators on custom hosts with
 * tighter limits may lower this via `ANALYSE_TIMEOUT_MS` (clamped between 10_000 and 90_000).
 */
export const DEFAULT_TIMEOUT_MS = 90_000;
export const MIN_CONFIGURED_TIMEOUT_MS = 10_000;
/**
 * Per-attempt timeout cap for Stage 2 so one hung primary socket cannot starve
 * its retry or the fallback model inside the overall deadline.
 */
export const DEFAULT_PER_ATTEMPT_TIMEOUT_MS = 30_000;
/**
 * Dedicated Stage 1 (intent classification) time budgets so Stage 1 can never
 * consume the entire overall deadline and starve Stage 2.
 */
export const DEFAULT_INTENT_TIMEOUT_MS = 20_000;
export const DEFAULT_INTENT_PER_ATTEMPT_TIMEOUT_MS = 10_000;
export const DEFAULT_INTENT_MAX_ATTEMPTS = 1;
/**
 * Maximum attempts on the primary model for Stage 2 (1 initial + 1 bounded retry).
 * If primary still fails with a retryable error, the fallback model is tried once.
 */
export const DEFAULT_MAX_ATTEMPTS = 2;
export const DEFAULT_RETRY_BASE_DELAY_MS = 1_000;
export const MAX_RETRY_DELAY_MS = 8_000;
/**
 * Sufficient output budget for detailed briefs generated from up to 20,000-character
 * client requests without truncating JSON mid-response.
 */
export const MAX_OUTPUT_TOKENS = 8_192;

const MODEL_NAME_PATTERN = /^[a-zA-Z0-9._-]{3,80}$/;
const TRANSIENT_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);
const MIN_RETRY_WINDOW_MS = 50;

export type ModelRole = "primary" | "fallback";

export type PipelineStage = "intent" | "analysis";

export interface GeminiDiagnosticLogEvent {
  event:
    | "gemini.attempt.start"
    | "gemini.attempt.success"
    | "gemini.attempt.error"
    | "gemini.fallback.start"
    | "gemini.intent.complete"
    | "gemini.request.complete";
  requestId: string;
  stage?: PipelineStage;
  model: string;
  modelRole?: ModelRole;
  thinkingLevel: ThinkingLevel;
  attempt: number;
  maxAttempts: number;
  startedAt: string;
  endedAt?: string;
  durationMs?: number;
  httpStatus?: number;
  safeErrorCode?: string;
  willRetry?: boolean;
  delayMs?: number;
  usedFallback?: boolean;
  primaryModel?: string;
  primaryFailureStatus?: number;
  primaryFailureCode?: string;
  intentCategory?: IntentCategory;
  intentConfidence?: "high" | "medium" | "low";
  proceedToAnalysis?: boolean;
  outcome?: "ok" | "error" | "rejected";
}

export type DiagnosticLogger = (entry: GeminiDiagnosticLogEvent) => void;

const defaultLogger: DiagnosticLogger = (entry) => {
  const line = JSON.stringify(entry);
  if (
    entry.event === "gemini.attempt.error" ||
    entry.event === "gemini.fallback.start" ||
    entry.outcome === "error"
  ) {
    console.warn(line);
  } else {
    console.info(line);
  }
};

export interface GeminiGenerateContentParams {
  model: string;
  contents: string;
  config: {
    systemInstruction: string;
    responseMimeType: string;
    responseJsonSchema: unknown;
    thinkingConfig: {
      thinkingLevel: ThinkingLevel;
    };
    temperature: number;
    maxOutputTokens: number;
    abortSignal: AbortSignal;
    httpOptions: {
      timeout: number;
      retryOptions: {
        attempts: number;
      };
    };
  };
}

export interface GeminiGenerateContentResponse {
  text?: string | null;
  candidates?: ReadonlyArray<{
    finishReason?: string;
  }>;
}

export interface GeminiClientLike {
  models: {
    generateContent(
      params: GeminiGenerateContentParams,
    ): Promise<GeminiGenerateContentResponse>;
  };
}

export interface AnalyseServiceSuccess {
  ok: true;
  data: BriefAnalysis;
  verification: VerificationSummary;
  intent: IntentClassification;
  modelUsed: string;
  usedFallback: boolean;
}

export interface AnalyseServiceFailure {
  ok: false;
  httpStatus: number;
  code: ApiErrorCode;
  error: string;
  details?: string;
}

export type AnalyseServiceResult =
  | AnalyseServiceSuccess
  | AnalyseServiceFailure;

export interface AnalyseServiceOptions {
  /** Override API key resolution for tests only; production reads process.env.GEMINI_API_KEY. */
  apiKey?: string;
  /** Override primary Gemini model name; production reads optional process.env.GEMINI_MODEL. */
  model?: string;
  /** Override fallback model name; production reads optional process.env.GEMINI_FALLBACK_MODEL. */
  fallbackModel?: string;
  /** Override thinking level (defaults to ThinkingLevel.LOW). */
  thinkingLevel?: ThinkingLevel;
  /** Overall deadline across all primary retries and fallback attempt (milliseconds). */
  timeoutMs?: number;
  /** Maximum duration for any single Stage 2 attempt (milliseconds), capped to remaining budget. */
  perAttemptTimeoutMs?: number;
  /** Overall Stage 1 (intent classification) deadline (milliseconds), capped to overall deadline. */
  intentTimeoutMs?: number;
  /** Maximum duration for any single Stage 1 attempt (milliseconds). */
  intentPerAttemptTimeoutMs?: number;
  /** Maximum primary attempts for Stage 1 before falling back once (defaults to 1). */
  intentMaxAttempts?: number;
  /** Maximum attempts on the primary model for Stage 2 before falling back once (defaults to 2). */
  maxAttempts?: number;
  /** Base delay for exponential backoff between transient primary retries (milliseconds). */
  retryBaseDelayMs?: number;
  /** Inject a fake/mock client implementing generateContent for tests. */
  client?: GeminiClientLike;
  /** Optional caller abort signal (e.g. client disconnected). */
  signal?: AbortSignal;
  /** Optional structured logger for diagnostics/tests (never receives keys or client text). */
  logger?: DiagnosticLogger;
  /**
   * Optional Stage 1 intent classifier override for unit tests that focus solely
   * on Stage 2 brief extraction. Production always executes Stage 1 via Gemini.
   */
  intentClassifier?: (
    originalRequest: string,
  ) => Promise<
    | { ok: true; classification: IntentClassification }
    | AnalyseServiceFailure
  >;
}

function resolveModelName(
  override: string | undefined,
  envValue: string | undefined,
  fallbackDefault: string,
): string {
  const candidate = (override ?? envValue ?? "").trim();
  if (candidate && MODEL_NAME_PATTERN.test(candidate)) {
    return candidate;
  }
  return fallbackDefault;
}

function isAbortOrTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const name = error.name.toLowerCase();
  const message = error.message.toLowerCase();
  return (
    name === "aborterror" ||
    name === "timeouterror" ||
    name === "requesttimeouterror" ||
    message.includes("timed out") ||
    message.includes("timeout") ||
    message.includes("aborted")
  );
}

function isRateLimitError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 429;
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes("429") ||
      msg.includes("resource_exhausted") ||
      msg.includes("rate limit")
    );
  }
  return false;
}

function isUpstreamTimeoutStatus(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 504 || error.status === 408)
  );
}

function getSafeProviderStatus(error: unknown): number | undefined {
  if (error instanceof ApiError) {
    return error.status;
  }
  return undefined;
}

function getSafeErrorCode(
  error: unknown,
  overallTimedOut: boolean,
  attemptTimedOut: boolean,
  callerAborted: boolean,
): string {
  if (callerAborted) return "CALLER_ABORTED";
  if (attemptTimedOut && !overallTimedOut) return "ATTEMPT_TIMEOUT";
  if (overallTimedOut || isUpstreamTimeoutStatus(error) || isAbortOrTimeoutError(error)) {
    return "UPSTREAM_TIMEOUT";
  }
  if (isRateLimitError(error)) return "UPSTREAM_RATE_LIMITED";
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) return "UPSTREAM_AUTH_ERROR";
    if (error.status === 404) return "UPSTREAM_MODEL_NOT_FOUND";
    return `UPSTREAM_HTTP_${error.status}`;
  }
  return "UPSTREAM_REQUEST_FAILED";
}

/**
 * Retries/falls back ONLY on transient upstream rate limits (429) and 5xx
 * errors (500, 502, 503, 504). Never retries or falls back on authentication
 * (401/403), invalid model (404), bad request (400), caller aborts, or schema errors.
 */
function isRetryableUpstreamError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return TRANSIENT_HTTP_STATUSES.has(error.status);
  }
  return isRateLimitError(error);
}

function computeBackoffDelayMs(
  retryIndex: number,
  baseDelayMs: number,
): number {
  if (baseDelayMs <= 0) return 0;
  const exponential = Math.min(
    MAX_RETRY_DELAY_MS,
    baseDelayMs * 2 ** retryIndex,
  );
  // Small bounded jitter (0–20%) avoids synchronized retry bursts.
  const jitter = Math.floor(Math.random() * Math.max(1, exponential * 0.2));
  return Math.min(MAX_RETRY_DELAY_MS, exponential + jitter);
}

function sleepWithSignal(
  delayMs: number,
  signal: AbortSignal,
): Promise<boolean> {
  if (delayMs <= 0) return Promise.resolve(!signal.aborted);
  if (signal.aborted) return Promise.resolve(false);

  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };

    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve(true);
    }, delayMs);

    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function mapUpstreamError(
  error: unknown,
  timedOut: boolean,
  callerAborted: boolean,
): AnalyseServiceFailure {
  if (callerAborted) {
    return {
      ok: false,
      httpStatus: 499,
      code: "NETWORK_ERROR",
      error: "The analysis request was cancelled.",
    };
  }

  if (timedOut || isUpstreamTimeoutStatus(error) || isAbortOrTimeoutError(error)) {
    return {
      ok: false,
      httpStatus: 504,
      code: "SERVER_ERROR",
      error:
        "The analysis request timed out while waiting for Gemini. Please try again.",
      details: "UPSTREAM_TIMEOUT",
    };
  }

  if (isRateLimitError(error)) {
    return {
      ok: false,
      httpStatus: 429,
      code: "SERVER_ERROR",
      error:
        "The analysis service is temporarily rate-limited. Please wait a moment and try again.",
      details: "UPSTREAM_RATE_LIMITED",
    };
  }

  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return {
        ok: false,
        httpStatus: 502,
        code: "SERVER_ERROR",
        error:
          "The analysis service could not authenticate with Gemini. Please verify server configuration.",
        details: "UPSTREAM_AUTH_ERROR",
      };
    }

    if (error.status === 404) {
      return {
        ok: false,
        httpStatus: 502,
        code: "SERVER_ERROR",
        error:
          "The configured Gemini model could not be found. Please check GEMINI_MODEL on the server.",
        details: "UPSTREAM_MODEL_NOT_FOUND",
      };
    }

    if (error.status === 503) {
      return {
        ok: false,
        httpStatus: 503,
        code: "SERVER_ERROR",
        error:
          "Gemini is temporarily overloaded right now. Please try again shortly.",
        details: "UPSTREAM_MODEL_OVERLOADED",
      };
    }

    return {
      ok: false,
      httpStatus: 502,
      code: "SERVER_ERROR",
      error:
        "The Gemini analysis service returned an unexpected error. Please try again.",
      details: `UPSTREAM_HTTP_${error.status}`,
    };
  }

  return {
    ok: false,
    httpStatus: 502,
    code: "SERVER_ERROR",
    error:
      "The Gemini analysis service could not complete this request. Please try again.",
    details: "UPSTREAM_REQUEST_FAILED",
  };
}

interface SingleAttemptResult {
  ok: boolean;
  rawText: string;
  finishReason?: string;
  error: unknown;
  attemptTimedOut: boolean;
  httpStatus?: number;
  safeErrorCode?: string;
}

function resolveOverallTimeoutMs(override: number | undefined): number {
  if (typeof override === "number" && Number.isFinite(override) && override > 0) {
    return override;
  }
  const envRaw = process.env.ANALYSE_TIMEOUT_MS?.trim();
  if (envRaw) {
    const parsed = Number.parseInt(envRaw, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.max(
        MIN_CONFIGURED_TIMEOUT_MS,
        Math.min(DEFAULT_TIMEOUT_MS, parsed),
      );
    }
  }
  return DEFAULT_TIMEOUT_MS;
}

function isTruncatedFinishReason(finishReason: string | undefined): boolean {
  return finishReason === "MAX_TOKENS";
}

function isBlockedFinishReason(finishReason: string | undefined): boolean {
  return (
    finishReason === "SAFETY" ||
    finishReason === "RECITATION" ||
    finishReason === "BLOCKLIST" ||
    finishReason === "PROHIBITED_CONTENT"
  );
}

/**
 * Full server-side analysis pipeline:
 * 1. Validate raw client request strictly against `analyseRequestSchema`.
 * 2. Read `GEMINI_API_KEY` exclusively from server environment (unless test-injected).
 * 3. Attempt primary model (`gemini-3.8-flash` by default) with bounded exponential-backoff
 *    retries on transient 429 / 5xx / per-attempt timeout errors (SDK retries disabled).
 * 4. If primary still fails with a retryable error (never auth/permission/400/404/schema),
 *    try fallback model (`gemini-3.5-flash-lite`) once with the exact same prompt, JSON schema,
 *    and remaining deadline budget.
 * 5. Parse JSON strictly, validate against `briefAnalysisSchema`, run deterministic evidence
 *    verification and rule-based gap checks, and re-validate against `briefAnalysisSchema`.
 *
 * Security notes:
 * - Never logs API keys, client text, prompts, or raw upstream error bodies.
 * - Never executes tools or code from client text.
 * - Never persists requests in a database.
 */
export async function analyseClientRequest(
  rawClientRequest: string,
  options: AnalyseServiceOptions = {},
): Promise<AnalyseServiceResult> {
  const inputValidation = analyseRequestSchema.safeParse({
    clientRequest: rawClientRequest,
  });

  if (!inputValidation.success) {
    const firstIssue = inputValidation.error.issues[0];
    return {
      ok: false,
      httpStatus: 400,
      code: "VALIDATION_ERROR",
      error:
        firstIssue?.message ?? "Please provide a valid client project request.",
    };
  }

  // Preserve the exact text inside the trimmed validated payload for verbatim verification.
  const originalRequest = inputValidation.data.clientRequest;

  // Stage 0: Lightweight deterministic screening for obviously empty, numeric/symbol-only,
  // single-word, repeated-spam, or heavily garbled keyboard-mash inputs.
  // Natural-language inputs proceed to Stage 1 semantic intent classification.
  const projectValidation = validateProjectRequest(originalRequest);
  if (!projectValidation.valid) {
    return {
      ok: false,
      httpStatus: 422,
      code: "VALIDATION_ERROR",
      error: projectValidation.message,
      details: projectValidation.code,
    };
  }

  const apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
  const client: GeminiClientLike | null =
    options.client ?? (apiKey ? new GoogleGenAI({ apiKey }) : null);

  if (!client && !options.intentClassifier) {
    return {
      ok: false,
      httpStatus: 501,
      code: "BACKEND_NOT_CONNECTED",
      error:
        "GEMINI_API_KEY is not configured on the server. Add it to .env.local to enable live analysis.",
      details: "MISSING_GEMINI_API_KEY",
    };
  }

  const logger = options.logger ?? defaultLogger;
  const requestId = randomBytes(6).toString("hex");
  const primaryModel = resolveModelName(
    options.model,
    process.env.GEMINI_MODEL,
    DEFAULT_GEMINI_MODEL,
  );
  const fallbackModel = resolveModelName(
    options.fallbackModel,
    process.env.GEMINI_FALLBACK_MODEL,
    DEFAULT_FALLBACK_MODEL,
  );
  const thinkingLevel = options.thinkingLevel ?? DEFAULT_THINKING_LEVEL;
  const timeoutMs = resolveOverallTimeoutMs(options.timeoutMs);
  const perAttemptTimeoutMs = Math.max(
    1,
    Math.min(
      timeoutMs,
      options.perAttemptTimeoutMs ?? DEFAULT_PER_ATTEMPT_TIMEOUT_MS,
    ),
  );
  const intentTimeoutMs = Math.max(
    1,
    Math.min(
      timeoutMs,
      options.intentTimeoutMs ?? DEFAULT_INTENT_TIMEOUT_MS,
    ),
  );
  const intentPerAttemptTimeoutMs = Math.max(
    1,
    Math.min(
      intentTimeoutMs,
      options.intentPerAttemptTimeoutMs ?? DEFAULT_INTENT_PER_ATTEMPT_TIMEOUT_MS,
    ),
  );
  const intentPrimaryMaxAttempts = Math.max(
    1,
    options.intentMaxAttempts ?? DEFAULT_INTENT_MAX_ATTEMPTS,
  );
  const primaryMaxAttempts = Math.max(
    1,
    options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS,
  );
  const canUseFallback = fallbackModel !== primaryModel;
  const totalMaxAttempts = primaryMaxAttempts + (canUseFallback ? 1 : 0);
  const intentMaxTotalAttempts =
    intentPrimaryMaxAttempts + (canUseFallback ? 1 : 0);
  const retryBaseDelayMs = Math.max(
    0,
    options.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS,
  );

  const requestStartMs = Date.now();
  const requestStartedAt = new Date(requestStartMs).toISOString();
  const deadlineAt = requestStartMs + timeoutMs;

  const controller = new AbortController();
  let timedOut = false;
  let callerAborted = false;

  const onCallerAbort = () => {
    callerAborted = true;
    controller.abort(options.signal?.reason);
  };

  if (options.signal) {
    if (options.signal.aborted) {
      return {
        ok: false,
        httpStatus: 499,
        code: "NETWORK_ERROR",
        error: "The analysis request was cancelled.",
      };
    }
    options.signal.addEventListener("abort", onCallerAbort, { once: true });
  }

  const timeoutHandle = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error("Gemini request timed out."));
  }, timeoutMs);

  let rawResponseText = "";
  let rawFinishReason: string | undefined;
  let lastError: unknown = null;
  let succeeded = false;
  let attemptsExecuted = 0;
  let modelUsed = primaryModel;
  let usedFallback = false;
  let primaryFailureStatus: number | undefined;
  let primaryFailureCode: string | undefined;

  async function executeSingleAttempt(
    stage: PipelineStage,
    model: string,
    modelRole: ModelRole,
    prompt: string,
    systemInstruction: string,
    responseJsonSchema: unknown,
    maxOutputTokens: number,
    attemptNumber: number,
    stageDeadlineAt: number,
    stagePerAttemptCapMs: number,
    stageMaxAttempts: number,
  ): Promise<SingleAttemptResult> {
    const remainingMs = Math.min(deadlineAt, stageDeadlineAt) - Date.now();
    const attemptTimeoutMs = Math.max(
      1,
      Math.min(stagePerAttemptCapMs, remainingMs),
    );
    const attemptController = new AbortController();
    let attemptTimedOut = false;

    const onDeadlineAbort = () => {
      attemptController.abort(controller.signal.reason);
    };
    controller.signal.addEventListener("abort", onDeadlineAbort, { once: true });

    const attemptTimer = setTimeout(() => {
      attemptTimedOut = true;
      attemptController.abort(new Error("Gemini attempt timed out."));
    }, attemptTimeoutMs);

    const attemptStartMs = Date.now();
    const attemptStartedAt = new Date(attemptStartMs).toISOString();

    logger({
      event: "gemini.attempt.start",
      requestId,
      stage,
      model,
      modelRole,
      thinkingLevel,
      attempt: attemptNumber,
      maxAttempts: stageMaxAttempts,
      startedAt: attemptStartedAt,
    });

    try {
      const response = await client!.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseJsonSchema,
          thinkingConfig: {
            thinkingLevel,
          },
          temperature: stage === "intent" ? 0 : 0.1,
          maxOutputTokens,
          abortSignal: attemptController.signal,
          httpOptions: {
            timeout: attemptTimeoutMs,
            // Disable SDK's default 5-attempt retry so our deadline-bounded loop controls retries.
            retryOptions: { attempts: 1 },
          },
        },
      });

      const attemptEndMs = Date.now();
      logger({
        event: "gemini.attempt.success",
        requestId,
        stage,
        model,
        modelRole,
        thinkingLevel,
        attempt: attemptNumber,
        maxAttempts: stageMaxAttempts,
        startedAt: attemptStartedAt,
        endedAt: new Date(attemptEndMs).toISOString(),
        durationMs: attemptEndMs - attemptStartMs,
        httpStatus: 200,
      });

      return {
        ok: true,
        rawText: typeof response.text === "string" ? response.text.trim() : "",
        finishReason: response.candidates?.[0]?.finishReason,
        error: null,
        attemptTimedOut: false,
      };
    } catch (error) {
      const attemptEndMs = Date.now();
      const httpStatus = getSafeProviderStatus(error);
      const safeErrorCode = getSafeErrorCode(
        error,
        timedOut,
        attemptTimedOut,
        callerAborted,
      );

      logger({
        event: "gemini.attempt.error",
        requestId,
        stage,
        model,
        modelRole,
        thinkingLevel,
        attempt: attemptNumber,
        maxAttempts: stageMaxAttempts,
        startedAt: attemptStartedAt,
        endedAt: new Date(attemptEndMs).toISOString(),
        durationMs: attemptEndMs - attemptStartMs,
        httpStatus,
        safeErrorCode,
        willRetry: false,
      });

      return {
        ok: false,
        rawText: "",
        error,
        attemptTimedOut,
        httpStatus,
        safeErrorCode,
      };
    } finally {
      clearTimeout(attemptTimer);
      controller.signal.removeEventListener("abort", onDeadlineAbort);
    }
  }

  async function runStageWithRetryAndFallback(
    stage: PipelineStage,
    prompt: string,
    systemInstruction: string,
    responseJsonSchema: unknown,
    maxOutputTokens: number,
    stageDeadlineAt: number,
    stagePerAttemptCapMs: number,
    stagePrimaryMaxAttempts: number,
    preferFallbackOnly = false,
  ): Promise<{
    succeeded: boolean;
    rawResponseText: string;
    finishReason?: string;
    stageTimedOut: boolean;
    lastError: unknown;
    attemptsExecuted: number;
    modelUsed: string;
    usedFallback: boolean;
    primaryFailureStatus?: number;
    primaryFailureCode?: string;
  }> {
    let stageRawText = "";
    let stageFinishReason: string | undefined;
    let stageLastError: unknown = null;
    let stageSucceeded = false;
    let stageTimedOut = false;
    let stageAttempts = 0;
    let stageModelUsed = primaryModel;
    let stageUsedFallback = false;
    let stagePrimaryFailureStatus: number | undefined;
    let stagePrimaryFailureCode: string | undefined;
    let primaryEligibleForFallback = preferFallbackOnly && canUseFallback;
    const stageMaxAttempts =
      preferFallbackOnly && canUseFallback
        ? 1
        : stagePrimaryMaxAttempts + (canUseFallback ? 1 : 0);

    for (
      let attempt = 0;
      !preferFallbackOnly && attempt < stagePrimaryMaxAttempts;
      attempt += 1
    ) {
      const remainingMs = Math.min(deadlineAt, stageDeadlineAt) - Date.now();
      if (callerAborted || timedOut || remainingMs <= 0) {
        if (!callerAborted) {
          if (stageDeadlineAt - Date.now() <= 0) stageTimedOut = true;
          else timedOut = true;
        }
        break;
      }

      stageAttempts += 1;
      const attemptResult = await executeSingleAttempt(
        stage,
        primaryModel,
        "primary",
        prompt,
        systemInstruction,
        responseJsonSchema,
        maxOutputTokens,
        stageAttempts,
        stageDeadlineAt,
        stagePerAttemptCapMs,
        stageMaxAttempts,
      );

      if (attemptResult.ok) {
        stageRawText = attemptResult.rawText;
        stageFinishReason = attemptResult.finishReason;
        stageModelUsed = primaryModel;
        stageUsedFallback = false;
        stageSucceeded = true;
        break;
      }

      stageLastError = attemptResult.error;
      stagePrimaryFailureStatus = attemptResult.httpStatus;
      stagePrimaryFailureCode = attemptResult.safeErrorCode;
      if (attemptResult.attemptTimedOut) {
        stageTimedOut = true;
      }

      const retryable =
        (attemptResult.attemptTimedOut && !timedOut && !callerAborted) ||
        isRetryableUpstreamError(attemptResult.error);

      if (!retryable || callerAborted || timedOut) {
        primaryEligibleForFallback = false;
        break;
      }

      primaryEligibleForFallback = true;

      if (attempt >= stagePrimaryMaxAttempts - 1) {
        break;
      }

      const delayMs = computeBackoffDelayMs(attempt, retryBaseDelayMs);
      const remainingAfterError =
        Math.min(deadlineAt, stageDeadlineAt) - Date.now();
      if (remainingAfterError <= delayMs + MIN_RETRY_WINDOW_MS) {
        break;
      }

      const completedSleep = await sleepWithSignal(delayMs, controller.signal);
      if (!completedSleep) {
        break;
      }
    }

    if (
      !stageSucceeded &&
      primaryEligibleForFallback &&
      canUseFallback &&
      !callerAborted &&
      !timedOut &&
      Math.min(deadlineAt, stageDeadlineAt) - Date.now() > MIN_RETRY_WINDOW_MS
    ) {
      stageUsedFallback = true;
      stageModelUsed = fallbackModel;
      stageAttempts += 1;

      logger({
        event: "gemini.fallback.start",
        requestId,
        stage,
        model: fallbackModel,
        modelRole: "fallback",
        thinkingLevel,
        attempt: stageAttempts,
        maxAttempts: stageMaxAttempts,
        startedAt: new Date().toISOString(),
        usedFallback: true,
        primaryModel,
        primaryFailureStatus: stagePrimaryFailureStatus,
        primaryFailureCode: stagePrimaryFailureCode,
      });

      const fallbackResult = await executeSingleAttempt(
        stage,
        fallbackModel,
        "fallback",
        prompt,
        systemInstruction,
        responseJsonSchema,
        maxOutputTokens,
        stageAttempts,
        stageDeadlineAt,
        stagePerAttemptCapMs,
        stageMaxAttempts,
      );

      if (fallbackResult.ok) {
        stageRawText = fallbackResult.rawText;
        stageFinishReason = fallbackResult.finishReason;
        stageSucceeded = true;
        stageTimedOut = false;
      } else {
        stageLastError = fallbackResult.error;
        if (fallbackResult.attemptTimedOut) {
          stageTimedOut = true;
        }
      }
    }

    return {
      succeeded: stageSucceeded,
      rawResponseText: stageRawText,
      finishReason: stageFinishReason,
      stageTimedOut,
      lastError: stageLastError,
      attemptsExecuted: stageAttempts,
      modelUsed: stageModelUsed,
      usedFallback: stageUsedFallback,
      primaryFailureStatus: stagePrimaryFailureStatus,
      primaryFailureCode: stagePrimaryFailureCode,
    };
  }

  let intentClassification: IntentClassification | null = null;
  let intentModelUsed = primaryModel;
  let intentUsedFallback = false;
  let intentAttemptsExecuted = 0;
  let intentPrimaryFailureStatus: number | undefined;
  let intentPrimaryFailureCode: string | undefined;
  let stage1Failure: AnalyseServiceFailure | null = null;

  try {
    // Stage 1: Independent semantic intent classification with its own time budget.
    if (options.intentClassifier) {
      const customIntent = await options.intentClassifier(originalRequest);
      if (!customIntent.ok) {
        stage1Failure = customIntent;
      } else {
        intentClassification = customIntent.classification;
      }
    } else {
      const stage1DeadlineAt = Math.min(deadlineAt, Date.now() + intentTimeoutMs);
      const { prompt: intentPrompt } = buildUntrustedRequestPrompt(originalRequest);
      const intentRun = await runStageWithRetryAndFallback(
        "intent",
        intentPrompt,
        INTENT_CLASSIFICATION_SYSTEM_INSTRUCTION,
        INTENT_CLASSIFICATION_JSON_SCHEMA,
        INTENT_MAX_OUTPUT_TOKENS,
        stage1DeadlineAt,
        intentPerAttemptTimeoutMs,
        intentPrimaryMaxAttempts,
      );
      intentModelUsed = intentRun.modelUsed;
      intentUsedFallback = intentRun.usedFallback;
      intentAttemptsExecuted = intentRun.attemptsExecuted;
      intentPrimaryFailureStatus = intentRun.primaryFailureStatus;
      intentPrimaryFailureCode = intentRun.primaryFailureCode;

      if (!intentRun.succeeded) {
        stage1Failure = mapUpstreamError(
          intentRun.lastError,
          timedOut || intentRun.stageTimedOut,
          callerAborted,
        );
      } else if (isTruncatedFinishReason(intentRun.finishReason)) {
        stage1Failure = {
          ok: false,
          httpStatus: 502,
          code: "INVALID_RESPONSE",
          error:
            "Intent classification output was truncated before completing. Please try again.",
          details: "INTENT_OUTPUT_TRUNCATED",
        };
      } else if (isBlockedFinishReason(intentRun.finishReason)) {
        stage1Failure = {
          ok: false,
          httpStatus: 502,
          code: "INVALID_RESPONSE",
          error:
            "The analysis service could not classify this request due to content restrictions.",
          details: "INTENT_OUTPUT_BLOCKED",
        };
      } else if (!intentRun.rawResponseText) {
        stage1Failure = {
          ok: false,
          httpStatus: 502,
          code: "INVALID_RESPONSE",
          error:
            "Gemini returned an empty intent classification response. Please try again.",
          details: "EMPTY_INTENT_OUTPUT",
        };
      } else {
        let parsedIntentJson: unknown;
        try {
          parsedIntentJson = JSON.parse(intentRun.rawResponseText);
        } catch {
          stage1Failure = {
            ok: false,
            httpStatus: 502,
            code: "INVALID_RESPONSE",
            error:
              "Gemini returned malformed JSON during intent classification. Please try again.",
            details: "MALFORMED_INTENT_JSON",
          };
        }

        if (!stage1Failure) {
          const parsedIntent =
            intentClassificationSchema.safeParse(parsedIntentJson);
          if (!parsedIntent.success) {
            stage1Failure = {
              ok: false,
              httpStatus: 502,
              code: "INVALID_RESPONSE",
              error:
                "The intent classification response did not match the expected schema.",
              details: "INTENT_SCHEMA_VALIDATION_FAILED",
            };
          } else {
            intentClassification = parsedIntent.data;
          }
        }
      }
    }

    if (stage1Failure) {
      const stage1EndMs = Date.now();
      logger({
        event: "gemini.request.complete",
        requestId,
        stage: "intent",
        model: intentModelUsed,
        modelRole: intentUsedFallback ? "fallback" : "primary",
        thinkingLevel,
        attempt: intentAttemptsExecuted,
        maxAttempts: intentMaxTotalAttempts,
        startedAt: requestStartedAt,
        endedAt: new Date(stage1EndMs).toISOString(),
        durationMs: stage1EndMs - requestStartMs,
        httpStatus: stage1Failure.httpStatus,
        safeErrorCode: stage1Failure.details ?? stage1Failure.code,
        usedFallback: intentUsedFallback,
        primaryModel: intentUsedFallback ? primaryModel : undefined,
        primaryFailureStatus: intentUsedFallback
          ? intentPrimaryFailureStatus
          : undefined,
        primaryFailureCode: intentUsedFallback
          ? intentPrimaryFailureCode
          : undefined,
        outcome: "error",
      });
      return stage1Failure;
    }

    if (!intentClassification) {
      return {
        ok: false,
        httpStatus: 500,
        code: "SERVER_ERROR",
        error: "Intent classification could not be completed.",
        details: "MISSING_INTENT_CLASSIFICATION",
      };
    }

    const proceed = shouldProceedToBriefAnalysis(intentClassification);
    logger({
      event: "gemini.intent.complete",
      requestId,
      stage: "intent",
      model: intentModelUsed,
      modelRole: intentUsedFallback ? "fallback" : "primary",
      thinkingLevel,
      attempt: intentAttemptsExecuted,
      maxAttempts: intentMaxTotalAttempts,
      startedAt: requestStartedAt,
      endedAt: new Date().toISOString(),
      usedFallback: intentUsedFallback,
      intentCategory: intentClassification.intent,
      intentConfidence: intentClassification.confidence,
      proceedToAnalysis: proceed,
      outcome: proceed ? "ok" : "rejected",
    });

    if (!proceed) {
      const rejectedEndMs = Date.now();
      logger({
        event: "gemini.request.complete",
        requestId,
        stage: "intent",
        model: intentModelUsed,
        modelRole: intentUsedFallback ? "fallback" : "primary",
        thinkingLevel,
        attempt: intentAttemptsExecuted,
        maxAttempts: intentMaxTotalAttempts,
        startedAt: requestStartedAt,
        endedAt: new Date(rejectedEndMs).toISOString(),
        durationMs: rejectedEndMs - requestStartMs,
        httpStatus: 422,
        safeErrorCode: "INVALID_PROJECT_REQUEST",
        usedFallback: intentUsedFallback,
        intentCategory: intentClassification.intent,
        intentConfidence: intentClassification.confidence,
        proceedToAnalysis: false,
        outcome: "rejected",
      });
      return {
        ok: false,
        httpStatus: 422,
        code: "VALIDATION_ERROR",
        error: buildIntentRejectionMessage(
          intentClassification.intent,
          INVALID_PROJECT_REQUEST_MESSAGE,
        ),
        details: "INVALID_PROJECT_REQUEST",
      };
    }

    if (!client) {
      return {
        ok: false,
        httpStatus: 501,
        code: "BACKEND_NOT_CONNECTED",
        error:
          "GEMINI_API_KEY is not configured on the server. Add it to .env.local to enable live analysis.",
        details: "MISSING_GEMINI_API_KEY",
      };
    }

    // Stage 2: Independent project-brief extraction with its own fresh nonce delimiter.
    // Optimization: if Stage 1 already hit primary 429 rate-limiting and succeeded on
    // the fallback model, skip doomed Stage 2 primary retries to cut latency and quota burn.
    const skipRateLimitedPrimary =
      intentUsedFallback &&
      intentPrimaryFailureStatus === 429 &&
      canUseFallback;
    const { prompt } = buildUntrustedRequestPrompt(originalRequest);
    const analysisRun = await runStageWithRetryAndFallback(
      "analysis",
      prompt,
      BRIEF_ANALYSIS_SYSTEM_INSTRUCTION,
      BRIEF_ANALYSIS_JSON_SCHEMA,
      MAX_OUTPUT_TOKENS,
      deadlineAt,
      perAttemptTimeoutMs,
      primaryMaxAttempts,
      skipRateLimitedPrimary,
    );

    succeeded = analysisRun.succeeded;
    rawResponseText = analysisRun.rawResponseText;
    rawFinishReason = analysisRun.finishReason;
    lastError = analysisRun.lastError;
    attemptsExecuted = analysisRun.attemptsExecuted;
    modelUsed = analysisRun.modelUsed;
    usedFallback = analysisRun.usedFallback;
    primaryFailureStatus =
      analysisRun.primaryFailureStatus ??
      (skipRateLimitedPrimary ? intentPrimaryFailureStatus : undefined);
    primaryFailureCode =
      analysisRun.primaryFailureCode ??
      (skipRateLimitedPrimary ? intentPrimaryFailureCode : undefined);
  } finally {
    clearTimeout(timeoutHandle);
    options.signal?.removeEventListener("abort", onCallerAbort);
  }

  const requestEndMs = Date.now();
  const requestEndedAt = new Date(requestEndMs).toISOString();
  const totalDurationMs = requestEndMs - requestStartMs;

  if (!succeeded) {
    const mapped = mapUpstreamError(lastError, timedOut, callerAborted);
    logger({
      event: "gemini.request.complete",
      requestId,
      model: modelUsed,
      modelRole: usedFallback ? "fallback" : "primary",
      thinkingLevel,
      attempt: attemptsExecuted,
      maxAttempts: totalMaxAttempts,
      startedAt: requestStartedAt,
      endedAt: requestEndedAt,
      durationMs: totalDurationMs,
      httpStatus: mapped.httpStatus,
      safeErrorCode: mapped.details ?? mapped.code,
      usedFallback,
      primaryModel: usedFallback ? primaryModel : undefined,
      primaryFailureStatus: usedFallback ? primaryFailureStatus : undefined,
      primaryFailureCode: usedFallback ? primaryFailureCode : undefined,
      outcome: "error",
    });
    return mapped;
  }

  if (isTruncatedFinishReason(rawFinishReason)) {
    logger({
      event: "gemini.request.complete",
      requestId,
      stage: "analysis",
      model: modelUsed,
      modelRole: usedFallback ? "fallback" : "primary",
      thinkingLevel,
      attempt: attemptsExecuted,
      maxAttempts: totalMaxAttempts,
      startedAt: requestStartedAt,
      endedAt: requestEndedAt,
      durationMs: totalDurationMs,
      httpStatus: 502,
      safeErrorCode: "OUTPUT_TRUNCATED",
      usedFallback,
      primaryModel: usedFallback ? primaryModel : undefined,
      primaryFailureStatus: usedFallback ? primaryFailureStatus : undefined,
      primaryFailureCode: usedFallback ? primaryFailureCode : undefined,
      outcome: "error",
    });
    return {
      ok: false,
      httpStatus: 502,
      code: "INVALID_RESPONSE",
      error:
        "The generated analysis was truncated before completing. Please try shortening the request or try again.",
      details: "OUTPUT_TRUNCATED",
    };
  }

  if (isBlockedFinishReason(rawFinishReason)) {
    logger({
      event: "gemini.request.complete",
      requestId,
      stage: "analysis",
      model: modelUsed,
      modelRole: usedFallback ? "fallback" : "primary",
      thinkingLevel,
      attempt: attemptsExecuted,
      maxAttempts: totalMaxAttempts,
      startedAt: requestStartedAt,
      endedAt: requestEndedAt,
      durationMs: totalDurationMs,
      httpStatus: 502,
      safeErrorCode: "OUTPUT_BLOCKED",
      usedFallback,
      primaryModel: usedFallback ? primaryModel : undefined,
      primaryFailureStatus: usedFallback ? primaryFailureStatus : undefined,
      primaryFailureCode: usedFallback ? primaryFailureCode : undefined,
      outcome: "error",
    });
    return {
      ok: false,
      httpStatus: 502,
      code: "INVALID_RESPONSE",
      error:
        "The analysis service could not generate a brief for this request due to content restrictions.",
      details: "OUTPUT_BLOCKED",
    };
  }

  if (!rawResponseText) {
    logger({
      event: "gemini.request.complete",
      requestId,
      model: modelUsed,
      modelRole: usedFallback ? "fallback" : "primary",
      thinkingLevel,
      attempt: attemptsExecuted,
      maxAttempts: totalMaxAttempts,
      startedAt: requestStartedAt,
      endedAt: requestEndedAt,
      durationMs: totalDurationMs,
      httpStatus: 502,
      safeErrorCode: "EMPTY_MODEL_OUTPUT",
      usedFallback,
      primaryModel: usedFallback ? primaryModel : undefined,
      primaryFailureStatus: usedFallback ? primaryFailureStatus : undefined,
      primaryFailureCode: usedFallback ? primaryFailureCode : undefined,
      outcome: "error",
    });
    return {
      ok: false,
      httpStatus: 502,
      code: "INVALID_RESPONSE",
      error:
        "Gemini returned an empty response. Please try analysing the request again.",
      details: "EMPTY_MODEL_OUTPUT",
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawResponseText);
  } catch {
    logger({
      event: "gemini.request.complete",
      requestId,
      model: modelUsed,
      modelRole: usedFallback ? "fallback" : "primary",
      thinkingLevel,
      attempt: attemptsExecuted,
      maxAttempts: totalMaxAttempts,
      startedAt: requestStartedAt,
      endedAt: requestEndedAt,
      durationMs: totalDurationMs,
      httpStatus: 502,
      safeErrorCode: "MALFORMED_JSON_OUTPUT",
      usedFallback,
      primaryModel: usedFallback ? primaryModel : undefined,
      primaryFailureStatus: usedFallback ? primaryFailureStatus : undefined,
      primaryFailureCode: usedFallback ? primaryFailureCode : undefined,
      outcome: "error",
    });
    return {
      ok: false,
      httpStatus: 502,
      code: "INVALID_RESPONSE",
      error:
        "Gemini returned malformed JSON that could not be parsed. Please try again.",
      details: "MALFORMED_JSON_OUTPUT",
    };
  }

  const parsedAnalysis = briefAnalysisSchema.safeParse(parsedJson);
  if (!parsedAnalysis.success) {
    const issueSummary = parsedAnalysis.error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");

    logger({
      event: "gemini.request.complete",
      requestId,
      model: modelUsed,
      modelRole: usedFallback ? "fallback" : "primary",
      thinkingLevel,
      attempt: attemptsExecuted,
      maxAttempts: totalMaxAttempts,
      startedAt: requestStartedAt,
      endedAt: requestEndedAt,
      durationMs: totalDurationMs,
      httpStatus: 502,
      safeErrorCode: "SCHEMA_VALIDATION_FAILED",
      usedFallback,
      primaryModel: usedFallback ? primaryModel : undefined,
      primaryFailureStatus: usedFallback ? primaryFailureStatus : undefined,
      primaryFailureCode: usedFallback ? primaryFailureCode : undefined,
      outcome: "error",
    });

    return {
      ok: false,
      httpStatus: 502,
      code: "INVALID_RESPONSE",
      error:
        "The generated analysis did not match the required BriefReady schema.",
      details: issueSummary || "SCHEMA_VALIDATION_FAILED",
    };
  }

  // Deterministic evidence verification (NO VALID QUOTE = NO CONFIRMED REQUIREMENT).
  const verified = verifyAnalysisEvidence(parsedAnalysis.data, originalRequest);

  // Rule-based checks for missing decisions, payment/delivery, website scope, deadline year, vague design.
  const enriched = applyRuleBasedChecks(verified.analysis, originalRequest);

  // Final defensive schema gate ensuring exact shared contract before leaving the server.
  const finalCheck = briefAnalysisSchema.safeParse(enriched);
  if (!finalCheck.success) {
    logger({
      event: "gemini.request.complete",
      requestId,
      model: modelUsed,
      modelRole: usedFallback ? "fallback" : "primary",
      thinkingLevel,
      attempt: attemptsExecuted,
      maxAttempts: totalMaxAttempts,
      startedAt: requestStartedAt,
      endedAt: requestEndedAt,
      durationMs: totalDurationMs,
      httpStatus: 500,
      safeErrorCode: "FINAL_SCHEMA_INVARIANT_FAILED",
      usedFallback,
      primaryModel: usedFallback ? primaryModel : undefined,
      primaryFailureStatus: usedFallback ? primaryFailureStatus : undefined,
      primaryFailureCode: usedFallback ? primaryFailureCode : undefined,
      outcome: "error",
    });
    return {
      ok: false,
      httpStatus: 500,
      code: "SERVER_ERROR",
      error:
        "Internal validation failed after post-processing the analysis result.",
      details: "FINAL_SCHEMA_INVARIANT_FAILED",
    };
  }

  logger({
    event: "gemini.request.complete",
    requestId,
    model: modelUsed,
    modelRole: usedFallback ? "fallback" : "primary",
    thinkingLevel,
    attempt: attemptsExecuted,
    maxAttempts: totalMaxAttempts,
    startedAt: requestStartedAt,
    endedAt: requestEndedAt,
    durationMs: totalDurationMs,
    httpStatus: 200,
    usedFallback,
    primaryModel: usedFallback ? primaryModel : undefined,
    primaryFailureStatus: usedFallback ? primaryFailureStatus : undefined,
    primaryFailureCode: usedFallback ? primaryFailureCode : undefined,
    outcome: "ok",
  });

  return {
    ok: true,
    data: finalCheck.data,
    verification: verified.summary,
    intent: intentClassification,
    modelUsed,
    usedFallback,
  };
}
