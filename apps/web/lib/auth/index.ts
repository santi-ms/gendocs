import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";

import { findInstallationByGithubId, assignInstallationOwner } from "@/lib/db/repository";
import type { Installation, User } from "@/lib/db/schema";

import { getCurrentUser } from "./session";

export { getCurrentUser } from "./session";

/**
 * Server-component helper: enforce auth or kick to /sign-in. The middleware
 * already gates protected pages, so we only land here if the cookie was
 * stale (session row deleted/expired between requests).
 */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}

/**
 * Server-component helper for /admin/*. Auth + admin flag, otherwise 404
 * via Next's notFound() so non-admins can't even confirm the URL exists.
 */
export async function requireAdminUser(): Promise<User> {
  const user = await requireUser();
  if (!user.isAdmin) notFound();
  return user;
}

/**
 * Route-handler helper: returns either `{ user }` or a 401 response that
 * the caller should return verbatim.
 */
export async function requireUserOr401(): Promise<
  { user: User; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Not authenticated" }, { status: 401 }),
    };
  }
  return { user };
}

/**
 * Route-handler variant for /api/admin/*. Returns 404 (not 403) on miss
 * so the surface stays invisible to non-admins.
 */
export async function requireAdminUserOr404(): Promise<
  { user: User; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }
  return { user };
}

export type InstallAccess =
  | { kind: "ok"; installation: Installation }
  | { kind: "not-found" }
  | { kind: "forbidden" };

/**
 * Resolve an install for the current user, with one piece of leniency:
 * if the install has no owner yet AND its `accountLogin` matches the
 * caller's GitHub login, claim it on the spot. This grandfathers in
 * pre-auth installs without a one-off migration script.
 */
export async function resolveInstallForUser(args: {
  user: User;
  githubInstallationId: number;
}): Promise<InstallAccess> {
  const inst = await findInstallationByGithubId(args.githubInstallationId);
  if (!inst) return { kind: "not-found" };

  if (inst.userId === args.user.id) return { kind: "ok", installation: inst };

  if (inst.userId === null && inst.accountLogin === args.user.login) {
    await assignInstallationOwner({ installationId: inst.id, userId: args.user.id });
    return {
      kind: "ok",
      installation: { ...inst, userId: args.user.id },
    };
  }

  return { kind: "forbidden" };
}
