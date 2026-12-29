import { NextResponse } from "next/server";
import {
  analyseRequestSchema,
  type ApiErrorResponse,
} from "@/lib/schemas/brief";

/**
 * POST /api/analyse
 *
 * Integration boundary for the upcoming Gemini (`@google/genai`) analysis pipeline.
 *
 * Next step for backend integration:
 * 1. Read `process.env.GEMINI_API_KEY` (server-side only — never expose to client).
 * 2. Call `@google/genai` with structured JSON output matching `briefAnalysisSchema`.
 * 3. Validate the parsed model output with `briefAnalysisSchema.safeParse(...)`.
 * 4. Return `NextResponse.json(validated.data, { status: 200 })`.
 */
export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    const payload: ApiErrorResponse = {
      error: "Request body must be valid JSON.",
      code: "VALIDATION_ERROR",
    };
    return NextResponse.json(payload, { status: 400 });
  }

  const parsed = analyseRequestSchema.safeParse(body);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const payload: ApiErrorResponse = {
      error: firstIssue?.message ?? "Invalid client request payload.",
      code: "VALIDATION_ERROR",
    };
    return NextResponse.json(payload, { status: 400 });
  }

  const payload: ApiErrorResponse = {
    error:
      "The Gemini analysis backend is not connected yet. Your request passed validation, and no mock analysis was generated.",
    code: "BACKEND_NOT_CONNECTED",
    details:
      "Wire @google/genai inside app/api/analyse/route.ts and validate output with briefAnalysisSchema from lib/schemas/brief.ts.",
  };

  return NextResponse.json(payload, { status: 501 });
}
