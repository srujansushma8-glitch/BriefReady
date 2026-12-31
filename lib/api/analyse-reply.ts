import {
  analyseReplyRequestSchema,
  apiErrorResponseSchema,
  replyAnalysisResponseSchema,
  type AnalyseReplyRequestPayload,
  type ApiErrorCode,
  type ReplyAnalysisResponse,
} from "@/lib/schemas/brief";

export type AnalyseReplyClientResult =
  | { ok: true; data: ReplyAnalysisResponse }
  | {
      ok: false;
      code: ApiErrorCode;
      message: string;
      details?: string;
      status?: number;
    };

const ANALYSE_REPLY_ENDPOINT = "/api/analyse-reply";

export async function analyseClientReplyRequest(
  payload: AnalyseReplyRequestPayload,
  signal?: AbortSignal,
): Promise<AnalyseReplyClientResult> {
  const validated = analyseReplyRequestSchema.safeParse(payload);
  if (!validated.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message:
        validated.error.issues[0]?.message ??
        "Please enter a valid client reply.",
    };
  }

  let response: Response;
  try {
    response = await fetch(ANALYSE_REPLY_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validated.data),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return {
        ok: false,
        code: "NETWORK_ERROR",
        message: "Client-reply analysis was cancelled.",
      };
    }
    return {
      ok: false,
      code: "NETWORK_ERROR",
      message:
        "Unable to reach the reply-analysis service. Please check your connection and try again.",
      details: error instanceof Error ? error.message : undefined,
    };
  }

  let rawBody: unknown = null;
  try {
    rawBody = await response.json();
  } catch {
    rawBody = null;
  }

  if (!response.ok) {
    const parsedError = apiErrorResponseSchema.safeParse(rawBody);
    if (parsedError.success) {
      return {
        ok: false,
        code: parsedError.data.code,
        message: parsedError.data.error,
        details: parsedError.data.details,
        status: response.status,
      };
    }
    return {
      ok: false,
      code: "SERVER_ERROR",
      message:
        "The reply-analysis service returned an unexpected error. Please try again.",
      details: `HTTP ${response.status}`,
      status: response.status,
    };
  }

  const parsedResult = replyAnalysisResponseSchema.safeParse(rawBody);
  if (!parsedResult.success) {
    return {
      ok: false,
      code: "INVALID_RESPONSE",
      message:
        "The reply-analysis response did not match the expected BriefReady schema.",
      details: parsedResult.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
        .join("; "),
      status: response.status,
    };
  }

  return { ok: true, data: parsedResult.data };
}
