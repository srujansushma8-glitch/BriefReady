import {
  analyseRequestSchema,
  apiErrorResponseSchema,
  briefAnalysisSchema,
  type ApiErrorCode,
  type BriefAnalysis,
} from "@/lib/schemas/brief";

export interface AnalyseBriefSuccess {
  ok: true;
  data: BriefAnalysis;
}

export interface AnalyseBriefFailure {
  ok: false;
  code: ApiErrorCode;
  message: string;
  details?: string;
  status?: number;
}

export type AnalyseBriefResult = AnalyseBriefSuccess | AnalyseBriefFailure;

const ANALYSE_ENDPOINT = "/api/analyse";

export async function analyseBriefRequest(
  clientRequest: string,
  signal?: AbortSignal,
): Promise<AnalyseBriefResult> {
  const validatedInput = analyseRequestSchema.safeParse({ clientRequest });

  if (!validatedInput.success) {
    const firstIssue = validatedInput.error.issues[0];
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: firstIssue?.message ?? "Please provide a valid client request.",
    };
  }

  let response: Response;

  try {
    response = await fetch(ANALYSE_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(validatedInput.data),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return {
        ok: false,
        code: "NETWORK_ERROR",
        message: "The analysis request was cancelled.",
      };
    }

    return {
      ok: false,
      code: "NETWORK_ERROR",
      message:
        "Unable to reach the analysis service. Please check your connection and try again.",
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

    if (response.status === 501 || response.status === 404) {
      return {
        ok: false,
        code: "BACKEND_NOT_CONNECTED",
        message:
          "The Gemini analysis backend is not connected yet. No simulated results were generated.",
        details: `POST ${ANALYSE_ENDPOINT} returned HTTP ${response.status}.`,
        status: response.status,
      };
    }

    return {
      ok: false,
      code: "SERVER_ERROR",
      message:
        "The analysis service returned an unexpected error. Please try again once the backend is available.",
      details: `HTTP ${response.status}`,
      status: response.status,
    };
  }

  const parsedResult = briefAnalysisSchema.safeParse(rawBody);

  if (!parsedResult.success) {
    return {
      ok: false,
      code: "INVALID_RESPONSE",
      message:
        "The analysis service response did not match the expected BriefReady schema.",
      details: parsedResult.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
        .join("; "),
      status: response.status,
    };
  }

  return {
    ok: true,
    data: parsedResult.data,
  };
}
