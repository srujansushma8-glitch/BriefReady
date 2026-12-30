import { NextResponse } from "next/server";
import {
  analyseRequestSchema,
  MAX_REQUEST_LENGTH,
  type ApiErrorResponse,
} from "@/lib/schemas/brief";
import { analyseClientRequest } from "@/lib/server/gemini-service";
import {
  getClientRateLimitKey,
  getSharedRateLimiter,
} from "@/lib/server/rate-limiter";

/**
 * Maximum route execution time in seconds.
 * Compatible with Vercel Fluid Compute (Hobby: 300s max; Pro/Enterprise: 800s max).
 * On non-Fluid or custom hosting environments with tighter caps, set
 * `ANALYSE_TIMEOUT_MS` below the host limit so the service returns a structured
 * 504 before the platform terminates the invocation.
 */
export const maxDuration = 120;

/**
 * Maximum raw JSON request body size accepted by the endpoint (bytes).
 * Generous headroom above MAX_REQUEST_LENGTH chars to account for UTF-8
 * multibyte characters and JSON escaping while still rejecting oversized payloads.
 */
export const MAX_BODY_BYTES = MAX_REQUEST_LENGTH * 4 + 4_096;

const SECURITY_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
} as const;

const TRANSIENT_RETRY_STATUSES = new Set([429, 503, 504]);

function errorResponse(
  payload: ApiErrorResponse,
  status: number,
  retryAfterSeconds?: number,
): NextResponse<ApiErrorResponse> {
  const headers: Record<string, string> = { ...SECURITY_HEADERS };
  if (typeof retryAfterSeconds === "number" && retryAfterSeconds > 0) {
    headers["Retry-After"] = String(Math.ceil(retryAfterSeconds));
  } else if (TRANSIENT_RETRY_STATUSES.has(status)) {
    headers["Retry-After"] = "2";
  }
  return NextResponse.json(payload, {
    status,
    headers,
  });
}

type BodyReadResult =
  | { ok: true; text: string }
  | { ok: false; reason: "TOO_LARGE" | "READ_ERROR" };

/**
 * Reads a request body incrementally and aborts immediately once total bytes
 * exceed `maxBytes`, preventing unbounded memory buffering when `Content-Length`
 * is missing or spoofed.
 */
async function readRequestBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<BodyReadResult> {
  if (!request.body) {
    try {
      const text = await request.text();
      if (Buffer.byteLength(text, "utf8") > maxBytes) {
        return { ok: false, reason: "TOO_LARGE" };
      }
      return { ok: true, text };
    } catch {
      return { ok: false, reason: "READ_ERROR" };
    }
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, reason: "TOO_LARGE" };
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => {});
    return { ok: false, reason: "READ_ERROR" };
  }

  return {
    ok: true,
    text: Buffer.concat(chunks, totalBytes).toString("utf8"),
  };
}

/**
 * POST /api/analyse
 *
 * Accepts `{ clientRequest: string }`, enforces rate limits, concurrency limits,
 * streaming body-size caps, Stage 0/1 intent screening, Stage 2 Gemini extraction,
 * deterministic evidence verification, and rule-based gap checks. Returns a
 * response strictly conforming to `briefAnalysisSchema`.
 *
 * Security:
 * - Reads `GEMINI_API_KEY` solely on the server via `process.env`.
 * - Does not log client request contents or persist requests.
 * - Rejects oversized (including chunked/streamed) and malformed payloads before invoking Gemini.
 */
export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return errorResponse(
      {
        error: "Content-Type must be application/json.",
        code: "VALIDATION_ERROR",
      },
      415,
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return errorResponse(
        {
          error: `Client request must be ${MAX_REQUEST_LENGTH.toLocaleString()} characters or fewer.`,
          code: "VALIDATION_ERROR",
          details: "PAYLOAD_TOO_LARGE",
        },
        413,
      );
    }
  }

  const bodyRead = await readRequestBodyWithLimit(request, MAX_BODY_BYTES);
  if (!bodyRead.ok) {
    if (bodyRead.reason === "TOO_LARGE") {
      return errorResponse(
        {
          error: `Client request must be ${MAX_REQUEST_LENGTH.toLocaleString()} characters or fewer.`,
          code: "VALIDATION_ERROR",
          details: "PAYLOAD_TOO_LARGE",
        },
        413,
      );
    }
    return errorResponse(
      {
        error: "Could not read request body.",
        code: "VALIDATION_ERROR",
      },
      400,
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(bodyRead.text);
  } catch {
    return errorResponse(
      {
        error: "Request body must be valid JSON.",
        code: "VALIDATION_ERROR",
      },
      400,
    );
  }

  const parsedInput = analyseRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    const firstIssue = parsedInput.error.issues[0];
    return errorResponse(
      {
        error: firstIssue?.message ?? "Invalid client request payload.",
        code: "VALIDATION_ERROR",
      },
      400,
    );
  }

  const limiter = getSharedRateLimiter();
  const limitResult = await limiter.acquire(getClientRateLimitKey(request));
  if (!limitResult.allowed) {
    return errorResponse(
      {
        error: limitResult.error,
        code: "SERVER_ERROR",
        details: limitResult.details,
      },
      limitResult.httpStatus,
      limitResult.retryAfterSeconds,
    );
  }

  try {
    const result = await analyseClientRequest(parsedInput.data.clientRequest, {
      signal: request.signal,
    });

    if (!result.ok) {
      return errorResponse(
        {
          error: result.error,
          code: result.code,
          details: result.details,
        },
        result.httpStatus,
      );
    }

    return NextResponse.json(result.data, {
      status: 200,
      headers: SECURITY_HEADERS,
    });
  } finally {
    limitResult.release();
  }
}
