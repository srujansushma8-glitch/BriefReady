import { connection, NextResponse } from "next/server";
import { getRateLimitDiagnostics } from "@/lib/server/rate-limiter";

export async function GET() {
  await connection();
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const { redisConfigured, rateLimitMode } = getRateLimitDiagnostics();

  return NextResponse.json(
    {
      status: "ok",
      geminiConfigured,
      redisConfigured,
      rateLimitMode,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
