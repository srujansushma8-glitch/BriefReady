import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());

  return NextResponse.json(
    {
      status: "ok",
      geminiConfigured,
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
