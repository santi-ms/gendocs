import { NextResponse } from "next/server";

import { requireAdminUserOr404 } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { createRedemptionCode } from "@/lib/db/repository";
import { planTiers, type PlanTier } from "@/lib/db/schema";

/**
 * POST /api/admin/codes
 *
 * Create a redemption code that grants the given plan. The code string is
 * either supplied (uppercased) or generated as a short random token. Used
 * from the admin panel; non-admins get a 404 from `requireAdminUserOr404`.
 */
export async function POST(req: Request) {
  const csrf = assertSameOrigin(req);
  if (csrf) return csrf;
  const auth = await requireAdminUserOr404();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = parseBody(body);
  if (typeof parsed === "string") {
    return NextResponse.json({ error: parsed }, { status: 400 });
  }

  const code = parsed.code ?? randomCode(parsed.grantsPlan);
  const created = await createRedemptionCode({
    code,
    grantsPlan: parsed.grantsPlan,
    maxUses: parsed.maxUses,
    expiresAt: parsed.expiresAt,
    createdByUserId: auth.user.id,
  });

  return NextResponse.json({ ok: true, code: created });
}

interface ParsedBody {
  code: string | null;
  grantsPlan: PlanTier;
  maxUses: number;
  expiresAt: Date | null;
}

function parseBody(input: unknown): ParsedBody | string {
  if (!input || typeof input !== "object") return "Body must be an object";
  const o = input as Record<string, unknown>;

  const grantsPlan = o.grantsPlan;
  if (typeof grantsPlan !== "string" || !(planTiers as readonly string[]).includes(grantsPlan)) {
    return `grantsPlan must be one of: ${planTiers.join(", ")}`;
  }
  if (grantsPlan === "free") {
    return "Codes for the free plan don't make sense";
  }

  const maxUsesRaw = o.maxUses ?? 1;
  if (typeof maxUsesRaw !== "number" || !Number.isInteger(maxUsesRaw) || maxUsesRaw < 1) {
    return "maxUses must be a positive integer";
  }

  let code: string | null = null;
  if (typeof o.code === "string" && o.code.trim().length > 0) {
    const trimmed = o.code.trim().toUpperCase();
    if (!/^[A-Z0-9-]{3,64}$/.test(trimmed)) {
      return "code must be 3-64 chars, A-Z 0-9 and dashes only";
    }
    code = trimmed;
  }

  let expiresAt: Date | null = null;
  if (typeof o.expiresAt === "string" && o.expiresAt.length > 0) {
    const d = new Date(o.expiresAt);
    if (Number.isNaN(d.getTime())) return "expiresAt must be a valid ISO date";
    expiresAt = d;
  }

  return { code, grantsPlan: grantsPlan as PlanTier, maxUses: maxUsesRaw, expiresAt };
}

function randomCode(plan: PlanTier): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 8; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${plan.toUpperCase()}-${suffix}`;
}
