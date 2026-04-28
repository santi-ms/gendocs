import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/auth/cookies";

/**
 * Edge-runtime gate. We only check for the *presence* of the session
 * cookie here — validating it against the DB needs `postgres-js` which
 * doesn't run in Edge. Pages and route handlers call `getCurrentUser()`
 * for the real check (defense in depth).
 *
 * Auth-bypass routes:
 *  - /api/github/webhook  → HMAC-signed by GitHub, no user session
 *  - /api/inngest         → signed by Inngest
 *  - /api/auth/*          → bootstraps the session itself
 */
export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (req.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const next = pathname + (search ?? "");
  const url = req.nextUrl.clone();
  url.pathname = "/sign-in";
  url.search = `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/onboarding",
    "/repos/:path*",
    "/activity/:path*",
    "/usage/:path*",
    "/settings/:path*",
    "/admin/:path*",
    "/api/onboarding/:path*",
    "/api/repos/:path*",
    "/api/me/:path*",
    "/api/admin/:path*",
  ],
};
