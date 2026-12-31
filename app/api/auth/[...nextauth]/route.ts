import { NextResponse, type NextRequest } from "next/server";
import { getAuthConfigStatus, handlers } from "@/auth";

function unconfiguredResponse() {
  const status = getAuthConfigStatus();
  return NextResponse.json(
    {
      error: "Google authentication is not configured on this server.",
      missingVars: status.missingVars,
    },
    { status: 503 },
  );
}

export async function GET(request: NextRequest) {
  if (!getAuthConfigStatus().configured) {
    // Allow session polling to resolve cleanly as null instead of crashing.
    if (request.nextUrl.pathname.endsWith("/session")) {
      return NextResponse.json(null, { status: 200 });
    }
    return unconfiguredResponse();
  }
  return handlers.GET(request);
}

export async function POST(request: NextRequest) {
  if (!getAuthConfigStatus().configured) {
    return unconfiguredResponse();
  }
  return handlers.POST(request);
}
