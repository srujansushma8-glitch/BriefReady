import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAMES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "authjs.session-token.0",
  "__Secure-authjs.session-token.0",
] as const;

/**
 * Optimistic route protection for `/workspace`.
 * Full JWT session validation always runs server-side in `app/workspace/page.tsx`
 * inside a `<Suspense>` boundary per Next.js 16 Cache Components guidance.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/workspace")) {
    const hasSessionCookie = SESSION_COOKIE_NAMES.some((name) =>
      Boolean(request.cookies.get(name)?.value),
    );

    if (!hasSessionCookie) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/workspace/:path*"],
};
