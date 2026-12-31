import { NextResponse } from "next/server";
import type { ApiErrorResponse } from "@/lib/schemas/brief";

export const SECURITY_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
} as const;

const TRANSIENT_RETRY_STATUSES = new Set([429, 503, 504]);

export interface ErrorResponseOptions {
  retryAfterSeconds?: number;
  defaultTransientRetry?: boolean;
}

export function errorResponse(
  payload: ApiErrorResponse,
  status: number,
  options?: number | ErrorResponseOptions,
): NextResponse<ApiErrorResponse> {
  const retryAfterSeconds =
    typeof options === "number" ? options : options?.retryAfterSeconds;
  const defaultTransientRetry =
    typeof options === "object" && Boolean(options?.defaultTransientRetry);

  const headers: Record<string, string> = { ...SECURITY_HEADERS };
  if (typeof retryAfterSeconds === "number" && retryAfterSeconds > 0) {
    headers["Retry-After"] = String(Math.ceil(retryAfterSeconds));
  } else if (defaultTransientRetry && TRANSIENT_RETRY_STATUSES.has(status)) {
    headers["Retry-After"] = "2";
  }

  return NextResponse.json(payload, { status, headers });
}

export type BodyReadResult =
  | { ok: true; text: string }
  | { ok: false; reason: "TOO_LARGE" | "READ_ERROR" };

/**
 * Reads a request body incrementally and aborts immediately once total bytes
 * exceed `maxBytes`, preventing unbounded memory buffering when `Content-Length`
 * is missing or spoofed.
 */
export async function readRequestBodyWithLimit(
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
