import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";

import {
  createSession as createSessionRow,
  deleteSession as deleteSessionRow,
  findSessionWithUser,
  touchUserLastSeen,
} from "@/lib/db/repository";
import type { User } from "@/lib/db/schema";

import { OAUTH_NONCE_COOKIE, SESSION_COOKIE } from "./cookies";

export { OAUTH_NONCE_COOKIE, SESSION_COOKIE };

const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

function isProd(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Mint a session row, set the cookie. Caller is responsible for redirecting.
 */
export async function startSessionForUser(userId: number): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  await createSessionRow({ id: token, userId, expiresAt });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/**
 * Look up the current user from the session cookie. Returns null when the
 * cookie is missing, the row is gone, or the session has expired. Side
 * effect: touches `users.last_seen_at` on success (best-effort, non-blocking
 * for the caller's correctness — failures are swallowed).
 */
export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const row = await findSessionWithUser(token);
  if (!row) return null;
  if (row.session.expiresAt.getTime() < Date.now()) {
    // Lazy cleanup. Best-effort.
    await deleteSessionRow(token).catch(() => undefined);
    return null;
  }

  // Best-effort last-seen update. Don't block on it.
  void touchUserLastSeen(row.user.id).catch(() => undefined);
  return row.user;
}

export async function endCurrentSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await deleteSessionRow(token).catch(() => undefined);
  }
  jar.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Set a short-lived cookie carrying the OAuth state nonce. Read back in the
 * callback to validate the signed state arrived from the same browser that
 * initiated the redirect.
 */
export async function setOAuthNonceCookie(nonce: string): Promise<void> {
  const jar = await cookies();
  jar.set(OAUTH_NONCE_COOKIE, nonce, {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60, // matches state TTL
  });
}

export async function readAndClearOAuthNonceCookie(): Promise<string | null> {
  const jar = await cookies();
  const value = jar.get(OAUTH_NONCE_COOKIE)?.value ?? null;
  jar.set(OAUTH_NONCE_COOKIE, "", {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return value;
}
