import { NextResponse, type NextRequest } from "next/server";

/**
 * BriefReady prototype opens `/workspace` directly without requiring login
 * (matching the Round 1 plan: no account system or database).
 * The Gemini API key remains strictly server-side in `/api/analyse`.
 */
export function proxy(_request: NextRequest) {
  void _request;
  return NextResponse.next();
}

export const config = {
  matcher: ["/workspace/:path*"],
};
