import { NextResponse } from "next/server";
import { MAX_REPLY_LENGTH, MAX_REQUEST_LENGTH } from "@/lib/schemas/brief";
import {
  errorResponse,
  readRequestBodyWithLimit,
  SECURITY_HEADERS,
} from "@/lib/server/http";
import {
  getClientRateLimitKey,
  getSharedRateLimiter,
} from "@/lib/server/rate-limiter";
import { analyseClientReply } from "@/lib/server/reply-service";

export const maxDuration = 120;
const MAX_REPLY_BODY_BYTES = (MAX_REQUEST_LENGTH + MAX_REPLY_LENGTH) * 4 + 16_384;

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

  const bodyResult = await readRequestBodyWithLimit(
    request,
    MAX_REPLY_BODY_BYTES,
  );
  if (!bodyResult.ok) {
    const tooLarge = bodyResult.reason === "TOO_LARGE";
    return errorResponse(
      {
        error: tooLarge
          ? "Request payload exceeds the allowed size limit."
          : "Could not read request body.",
        code: "VALIDATION_ERROR",
        details: tooLarge ? "PAYLOAD_TOO_LARGE" : undefined,
      },
      tooLarge ? 413 : 400,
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
