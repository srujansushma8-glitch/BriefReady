import { ApiError, GoogleGenAI, ThinkingLevel } from "@google/genai";
import {
  analyseReplyRequestSchema,
  replyAnalysisResponseSchema,
  type ApiErrorCode,
  type EditableProjectBrief,
  type ReplyAnalysisResponse,
  type ReplyProposal,
} from "@/lib/schemas/brief";
import {
  findInferredYears,
  findQuotePosition,
  inspectSentenceScopedContext,
} from "@/lib/server/evidence-verifier";
import {
  DEFAULT_FALLBACK_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_PER_ATTEMPT_TIMEOUT_MS,
  DEFAULT_RETRY_BASE_DELAY_MS,
  DEFAULT_THINKING_LEVEL,
  DEFAULT_TIMEOUT_MS,
  MAX_OUTPUT_TOKENS,
  type GeminiClientLike,
} from "@/lib/server/gemini-service";
import {
  buildUntrustedReplyPrompt,
  REPLY_ANALYSIS_JSON_SCHEMA,
  REPLY_ANALYSIS_SYSTEM_INSTRUCTION,
} from "@/lib/server/reply-prompts";

const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504]);
const MODEL_NAME_PATTERN = /^[a-zA-Z0-9._-]{3,80}$/;

const IRRELEVANT_REPLY_PATTERN =
  /^(?:ok(?:ay)?|thanks|thank you|got it|sounds good|cool|great|yes|no|sure|hi|hello|hey|noted|will check|let me check|talk soon)[.!\s]*$/i;

export interface AnalyseReplySuccess {
  ok: true;
  data: ReplyAnalysisResponse;
  modelUsed: string;
  usedFallback: boolean;
}

export interface AnalyseReplyFailure {
  ok: false;
  httpStatus: number;
  code: ApiErrorCode;
  error: string;
  details?: string;
}

export type AnalyseReplyResult = AnalyseReplySuccess | AnalyseReplyFailure;

export interface AnalyseReplyOptions {
  apiKey?: string;
  model?: string;
  fallbackModel?: string;
  thinkingLevel?: ThinkingLevel;
  timeoutMs?: number;
  perAttemptTimeoutMs?: number;
  retryBaseDelayMs?: number;
  client?: GeminiClientLike;
  signal?: AbortSignal;
}

function resolveModel(
  override: string | undefined,
  envVal: string | undefined,
  fallback: string,
): string {
  const candidate = (override ?? envVal ?? "").trim();
  return candidate && MODEL_NAME_PATTERN.test(candidate) ? candidate : fallback;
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

function isRetryableError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return TRANSIENT_STATUSES.has(error.status);
  }
  if (isRateLimitError(error)) return true;
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return msg.includes("timeout") || msg.includes("timed out");
  }
  return false;
}

function computeBackoffWithJitter(attemptIndex: number, baseMs: number): number {
  if (baseMs <= 0) return 0;
  const exp = Math.min(8_000, baseMs * 2 ** attemptIndex);
  const jitter = Math.floor(Math.random() * Math.max(1, exp * 0.2));
  return Math.min(8_000, exp + jitter);
}

/**
 * Deterministically verifies every proposed update from client-reply analysis:
 * 1. `replyQuote` must appear verbatim inside `clientReply` (attaches `replyQuoteStart`/`replyQuoteEnd`).
 *    Fabricated/paraphrased quotes are nulled and downgrade `confirmed` → `unclear`.
 * 2. Negation, uncertainty ("maybe", "possibly"), and conditional wording in `clientReply`
 *    downgrade `confirmed` → `unclear`.
 * 3. `originalQuote` is verified strictly against `originalRequest` so reply evidence
 *    and original-request evidence stay cleanly separated.
 * 4. Contradictions always stay `unclear` (never auto-confirmed).
 * 5. Inferred calendar years not present in either `originalRequest` or `clientReply`
 *    are flagged and scrubbed from `proposedValue`.
 * 6. `currentValue` is overwritten from the authoritative `currentBrief[targetField]`.
 */
export function verifyReplyProposals(
  raw: ReplyAnalysisResponse,
  originalRequest: string,
  clientReply: string,
  currentBrief: EditableProjectBrief,
): ReplyAnalysisResponse {
  const combinedSource = `${originalRequest}\n${clientReply}`;

  const proposals: ReplyProposal[] = raw.proposals.map((proposal) => {
    const replyMatch = findQuotePosition(clientReply, proposal.replyQuote);
    const originalMatch = findQuotePosition(
      originalRequest,
      proposal.originalQuote,
    );

    let status = proposal.status;
    let rationale = proposal.rationale;
    let proposedValue = proposal.proposedValue;
    let conflictWarning = proposal.conflictWarning;
    const notes: string[] = [];

    if (proposal.kind === "contradiction") {
      if (status === "confirmed") {
        status = "unclear";
        notes.push(
          "Downgraded to Unclear: contradictory reply statements require manual review before updating the brief.",
        );
      }
      if (!conflictWarning || conflictWarning.trim().length === 0) {
        conflictWarning =
          "This client reply appears to conflict with the original request or current brief. Confirm which statement applies before approving.";
      }
    }

    if (!replyMatch) {
      if (status === "confirmed") {
        status = "unclear";
        notes.push(
          "Downgraded to Unclear: no exact verbatim supporting quote was found in the client reply.",
        );
      } else if (proposal.replyQuote !== null) {
        notes.push(
          "Reply quote removed: text did not match the submitted client reply verbatim.",
        );
      }
    } else if (status === "confirmed") {
      const flags = inspectSentenceScopedContext(
        clientReply,
        replyMatch.quote,
        `${proposal.title} ${proposal.targetField} ${proposal.proposedValue}`,
      );
      if (flags.hasNegation) {
        status = "unclear";
        notes.push(
          "Downgraded to Unclear: negation wording appears in or directly beside the reply quote.",
        );
      }
      if (flags.hasUncertainty) {
        status = "unclear";
        notes.push(
          "Downgraded to Unclear: uncertain or hedging language appears in or around the reply quote.",
        );
      }
      if (flags.hasConditional) {
        status = "unclear";
        notes.push(
          "Downgraded to Unclear: conditional or deferred-phase wording appears in or around the reply quote.",
        );
      }
    }

    const inferredYears = findInferredYears(combinedSource, proposedValue);
    if (inferredYears.length > 0) {
      for (const year of inferredYears) {
        const escaped = year.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        proposedValue = proposedValue.replace(
          new RegExp(`\\b${escaped}\\b`, "g"),
          "[year not specified]",
        );
      }
      if (status === "confirmed") status = "unclear";
      notes.push(
        "Removed inferred calendar year not present in the original request or client reply.",
      );
    }

    for (const note of notes) {
      if (!rationale.includes(note)) {
        rationale = `${rationale.trim()} Verification note: ${note}`;
      }
    }

    return {
      ...proposal,
      currentValue: currentBrief[proposal.targetField],
      proposedValue,
      status,
      replyQuote: replyMatch ? replyMatch.quote : null,
      replyQuoteStart: replyMatch ? replyMatch.start : null,
      replyQuoteEnd: replyMatch ? replyMatch.end : null,
      originalQuote: originalMatch ? originalMatch.quote : null,
      rationale,
      conflictWarning,
    };
  });

  const contradictionCount = proposals.filter(
    (p) => p.kind === "contradiction",
  ).length;

  return {
    ...raw,
    proposals,
    contradictionCount,
  };
}

function sleep(ms: number, signal: AbortSignal): Promise<boolean> {
  if (ms <= 0) return Promise.resolve(!signal.aborted);
  if (signal.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export async function analyseClientReply(
  rawInput: unknown,
  options: AnalyseReplyOptions = {},
): Promise<AnalyseReplyResult> {
  const parsed = analyseReplyRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      httpStatus: 400,
      code: "VALIDATION_ERROR",
      error:
        parsed.error.issues[0]?.message ??
        "Please provide a valid client reply payload.",
    };
  }

  const { originalRequest, currentBrief, clientReply, unresolvedQuestions } =
    parsed.data;

  // Reject trivially non-informative replies (e.g. "ok", "thanks") without wasting an AI call.
  if (
    clientReply.replace(/[^a-zA-Z0-9]+/g, "").length < 4 ||
    IRRELEVANT_REPLY_PATTERN.test(clientReply)
  ) {
    return {
      ok: false,
      httpStatus: 422,
      code: "VALIDATION_ERROR",
      error:
        "This reply does not contain enough project detail to propose brief updates. Paste the client's full answer and try again.",
      details: "INSUFFICIENT_REPLY_DETAIL",
    };
  }

  const apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
  const client: GeminiClientLike | null =
    options.client ?? (apiKey ? new GoogleGenAI({ apiKey }) : null);

  if (!client) {
    return {
      ok: false,
      httpStatus: 501,
      code: "BACKEND_NOT_CONNECTED",
      error:
        "GEMINI_API_KEY is not configured on the server. Add it to .env.local to analyse client replies.",
      details: "MISSING_GEMINI_API_KEY",
    };
  }

  const primaryModel = resolveModel(
    options.model,
    process.env.GEMINI_MODEL,
    DEFAULT_GEMINI_MODEL,
  );
  const fallbackModel = resolveModel(
    options.fallbackModel,
    process.env.GEMINI_FALLBACK_MODEL,
    DEFAULT_FALLBACK_MODEL,
  );
  const thinkingLevel = options.thinkingLevel ?? DEFAULT_THINKING_LEVEL;
  const timeoutMs = Math.max(1, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const perAttemptCap = Math.max(
    1,
    Math.min(timeoutMs, options.perAttemptTimeoutMs ?? DEFAULT_PER_ATTEMPT_TIMEOUT_MS),
  );
  const retryBaseDelayMs = Math.max(
    0,
    options.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS,
  );

  const { prompt } = buildUntrustedReplyPrompt({
    originalRequest,
    currentBrief,
    clientReply,
    unresolvedQuestions,
  });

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
        error: "Client-reply analysis was cancelled.",
      };
    }
    options.signal.addEventListener("abort", onCallerAbort, { once: true });
  }

  const deadlineAt = Date.now() + timeoutMs;
  const deadlineTimer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error("Reply analysis timed out."));
  }, timeoutMs);

  const modelQueue =
    fallbackModel !== primaryModel
      ? [primaryModel, primaryModel, fallbackModel]
      : [primaryModel, primaryModel];

  let rawText = "";
  let modelUsed = primaryModel;
  let usedFallback = false;
  let lastError: unknown = null;
  let succeeded = false;

  try {
    for (let i = 0; i < modelQueue.length; i += 1) {
      const targetModel = modelQueue[i];
      const remaining = deadlineAt - Date.now();
      if (remaining <= 0 || controller.signal.aborted) break;

      const attemptTimeout = Math.max(1, Math.min(perAttemptCap, remaining));
      const attemptController = new AbortController();
      const onParentAbort = () =>
        attemptController.abort(controller.signal.reason);
      controller.signal.addEventListener("abort", onParentAbort, { once: true });
      const attemptTimer = setTimeout(() => {
        attemptController.abort(new Error("Reply attempt timed out."));
      }, attemptTimeout);

      try {
        const response = await client.models.generateContent({
          model: targetModel,
          contents: prompt,
          config: {
            systemInstruction: REPLY_ANALYSIS_SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseJsonSchema: REPLY_ANALYSIS_JSON_SCHEMA,
            thinkingConfig: { thinkingLevel },
            temperature: 0.1,
            maxOutputTokens: MAX_OUTPUT_TOKENS,
            abortSignal: attemptController.signal,
            httpOptions: {
              timeout: attemptTimeout,
              retryOptions: { attempts: 1 },
            },
          },
        });
        rawText = typeof response.text === "string" ? response.text.trim() : "";
        modelUsed = targetModel;
        usedFallback = targetModel !== primaryModel;
        succeeded = true;
        break;
      } catch (err) {
        lastError = err;
        const safeStatus = err instanceof ApiError ? err.status : undefined;
        console.warn(
          JSON.stringify({
            event: "gemini.reply.attempt.error",
            model: targetModel,
            attempt: i + 1,
            maxAttempts: modelQueue.length,
            httpStatus: safeStatus,
            safeErrorCode: isRateLimitError(err)
              ? "UPSTREAM_RATE_LIMITED"
              : safeStatus === 503
                ? "UPSTREAM_MODEL_OVERLOADED"
                : "UPSTREAM_REQUEST_FAILED",
          }),
        );
        if (!isRetryableError(err) || callerAborted || timedOut) {
          break;
        }
        // On primary 429 rate-limit, jump straight to fallback model instead of
        // wasting another retry round-trip on the same rate-limited model.
        if (
          isRateLimitError(err) &&
          targetModel === primaryModel &&
          fallbackModel !== primaryModel &&
          modelQueue[i + 1] === primaryModel
        ) {
          i += 1;
          continue;
        }
        if (i < modelQueue.length - 1 && retryBaseDelayMs > 0) {
          const delayMs = computeBackoffWithJitter(i, retryBaseDelayMs);
          const waited = await sleep(delayMs, controller.signal);
          if (!waited) break;
        }
      } finally {
        clearTimeout(attemptTimer);
        controller.signal.removeEventListener("abort", onParentAbort);
      }
    }
  } finally {
    clearTimeout(deadlineTimer);
    options.signal?.removeEventListener("abort", onCallerAbort);
  }

  if (!succeeded) {
    if (callerAborted) {
      return {
        ok: false,
        httpStatus: 499,
        code: "NETWORK_ERROR",
        error: "Client-reply analysis was cancelled.",
      };
    }
    if (
      timedOut ||
      (lastError instanceof Error &&
        /timeout|timed out|abort/i.test(lastError.message))
    ) {
      return {
        ok: false,
        httpStatus: 504,
        code: "SERVER_ERROR",
        error:
          "Client-reply analysis timed out while waiting for Gemini. Your reply is preserved — please try again.",
        details: "UPSTREAM_TIMEOUT",
      };
    }
    if (isRateLimitError(lastError)) {
      return {
        ok: false,
        httpStatus: 429,
        code: "SERVER_ERROR",
        error:
          "The analysis service is temporarily rate-limited. Your reply is preserved — please retry shortly.",
        details: "UPSTREAM_RATE_LIMITED",
      };
    }
    if (lastError instanceof ApiError && lastError.status === 503) {
      return {
        ok: false,
        httpStatus: 503,
        code: "SERVER_ERROR",
        error:
          "Gemini is temporarily overloaded right now. Your reply is preserved — please retry shortly.",
        details: "UPSTREAM_MODEL_OVERLOADED",
      };
    }
    return {
      ok: false,
      httpStatus: 502,
      code: "SERVER_ERROR",
      error:
        "Could not analyse the client reply right now. Your reply is preserved — please try again.",
      details: "UPSTREAM_REQUEST_FAILED",
    };
  }

  if (!rawText) {
    return {
      ok: false,
      httpStatus: 502,
      code: "INVALID_RESPONSE",
      error: "Gemini returned an empty response for the client reply. Please try again.",
      details: "EMPTY_MODEL_OUTPUT",
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      httpStatus: 502,
      code: "INVALID_RESPONSE",
      error: "Gemini returned malformed JSON for the client reply. Please try again.",
      details: "MALFORMED_JSON_OUTPUT",
    };
  }

  const schemaCheck = replyAnalysisResponseSchema.safeParse(parsedJson);
  if (!schemaCheck.success) {
    return {
      ok: false,
      httpStatus: 502,
      code: "INVALID_RESPONSE",
      error: "The reply analysis did not match the expected BriefReady schema.",
      details: schemaCheck.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
        .join("; "),
    };
  }

  const verified = verifyReplyProposals(
    schemaCheck.data,
    originalRequest,
    clientReply,
    currentBrief,
  );

  const finalCheck = replyAnalysisResponseSchema.safeParse(verified);
  if (!finalCheck.success) {
    return {
      ok: false,
      httpStatus: 500,
      code: "SERVER_ERROR",
      error: "Internal validation failed after verifying reply proposals.",
      details: "FINAL_SCHEMA_INVARIANT_FAILED",
    };
  }

  return {
    ok: true,
    data: finalCheck.data,
    modelUsed,
    usedFallback,
  };
}
