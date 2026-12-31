import { NextResponse } from "next/server";
import {
  MAX_REPLY_LENGTH,
  MAX_REQUEST_LENGTH,
  type ApiErrorResponse,
} from "@/lib/schemas/brief";
import {
  getClientRateLimitKey,
  getSharedRateLimiter,
} from "@/lib/server/rate-limiter";
import { analyseClientReply } from "@/lib/server/reply-service";

export const maxDuration = 120;
const MAX_REPLY_BODY_BYTES = (MAX_REQUEST_LENGTH + MAX_REPLY_LENGTH) * 4 + 16_384;

const SECURITY_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
} as const;

function errorResponse(
  payload: ApiErrorResponse,
  status: number,
  retryAfterSeconds?: number,
): NextResponse<ApiErrorResponse> {
  const headers: Record<string, string> = { ...SECURITY_HEADERS };
  if (typeof retryAfterSeconds === "number" && retryAfterSeconds > 0) {
    headers["Retry-After"] = String(Math.ceil(retryAfterSeconds));
  }
  return NextResponse.json(payload, { status, headers });
}

async function readBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; tooLarge: boolean }> {
  if (!request.body) {
    const text = await request.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      return { ok: false, tooLarge: true };
    }
    return { ok: true, text };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, tooLarge: true };
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => {});
    return { ok: false, tooLarge: false };
  }

  return { ok: true, text: Buffer.concat(chunks, total).toString("utf8") };
}

/**
 * POST /api/analyse-reply
 *
 * Analyses an untrusted client reply against the original request and current
 * project brief, returning quote-verified proposals for explicit user approval.
 * Keeps `POST /api/analyse` completely untouched.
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

  const bodyResult = await readBodyWithLimit(request, MAX_REPLY_BODY_BYTES);
  if (!bodyResult.ok) {
    return errorResponse(
      {
        error: bodyResult.tooLarge
          ? "Request payload exceeds the allowed size limit."
          : "Could not read request body.",
        code: "VALIDATION_ERROR",
        details: bodyResult.tooLarge ? "PAYLOAD_TOO_LARGE" : undefined,
      },
      bodyResult.tooLarge ? 413 : 400,
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(bodyResult.text);
  } catch {
    return errorResponse(
      {
        error: "Request body must be valid JSON.",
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
    const result = await analyseClientReply(body, { signal: request.signal });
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
