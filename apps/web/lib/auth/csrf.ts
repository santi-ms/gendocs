import { NextResponse } from "next/server";

import { getAppUrl } from "./urls";

/**
 * Lightweight CSRF guard for mutating route handlers (POST/PATCH/PUT/DELETE).
 *
 * Strategy: validate the request `Origin` header matches our app URL. Browsers
 * always send Origin on cross-site fetches and on same-origin POSTs, so a
 * mismatch (or absence on a non-GET) means the request likely didn't come
 * from our own pages. Falls back to the `Referer` header if Origin is missing
 * (some same-origin form submissions strip Origin).
 *
 * This pairs with our SameSite=Lax session cookie: Lax already blocks
 * cross-site POSTs, but a top-level navigation can still ride along, so we
 * keep this as a defense-in-depth layer for state-changing routes.
 *
 * Returns null on success, or a 403 NextResponse the caller should return.
 */
export function assertSameOrigin(req: Request): NextResponse | null {
  const appUrl = getAppUrl();
  const appHost = safeHost(appUrl);
  if (!appHost) return null; // shouldn't happen — getAppUrl throws if unset.

  const origin = req.headers.get("origin");
  if (origin) {
    const originHost = safeHost(origin);
    if (originHost !== appHost) {
      return NextResponse.json({ error: "Forbidden (origin)" }, { status: 403 });
    }
    return null;
  }

  // No Origin — fall back to Referer.
  const referer = req.headers.get("referer");
  if (referer) {
    const refererHost = safeHost(referer);
    if (refererHost !== appHost) {
      return NextResponse.json({ error: "Forbidden (referer)" }, { status: 403 });
    }
    return null;
  }

  // Neither header present on a state-changing request — refuse. Browsers
  // always include at least one for non-GET; a missing pair points at a
  // tool / script request that we don't want to accept here.
  return NextResponse.json({ error: "Forbidden (no origin)" }, { status: 403 });
}

function safeHost(input: string): string | null {
  try {
    return new URL(input).host;
  } catch {
    return null;
  }
}
