import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Signed payload carried in the OAuth `state` query parameter to defeat
 * CSRF on the GitHub callback. Format: `<base64url(json)>.<base64url(hmac)>`.
 *
 * The `nonce` is also stored in a short-lived httpOnly cookie before the
 * redirect; the callback compares the two before trusting the payload.
 */
interface StatePayload {
  nonce: string;
  next: string;
  /** Unix seconds. */
  iat: number;
}

const STATE_TTL_SECONDS = 10 * 60;

function getSecret(): string {
  const secret = process.env.AUTH_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SESSION_SECRET must be set to a string of >=32 chars. Generate one with: " +
        "node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
    );
  }
  return secret;
}

function b64urlEncode(buf: Buffer | string): string {
  const b = typeof buf === "string" ? Buffer.from(buf) : buf;
  return b.toString("base64url");
}

function b64urlDecode(s: string): Buffer {
  return Buffer.from(s, "base64url");
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("base64url");
}

export function createState(next: string): { state: string; nonce: string } {
  const nonce = randomBytes(16).toString("base64url");
  const payload: StatePayload = {
    nonce,
    next,
    iat: Math.floor(Date.now() / 1000),
  };
  const encoded = b64urlEncode(JSON.stringify(payload));
  const sig = sign(encoded);
  return { state: `${encoded}.${sig}`, nonce };
}

/**
 * Verify the state arrived intact and matches the nonce we stashed in the
 * pre-redirect cookie. Returns the payload on success, null on any failure
 * (bad signature, expired, nonce mismatch, malformed input).
 */
export function verifyState(state: string, expectedNonce: string): StatePayload | null {
  const dot = state.indexOf(".");
  if (dot <= 0 || dot === state.length - 1) return null;

  const encoded = state.slice(0, dot);
  const sig = state.slice(dot + 1);
  const expectedSig = sign(encoded);

  // timingSafeEqual requires equal-length buffers.
  const a = b64urlDecode(sig);
  const b = b64urlDecode(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  let payload: StatePayload;
  try {
    payload = JSON.parse(b64urlDecode(encoded).toString("utf8")) as StatePayload;
  } catch {
    return null;
  }

  if (typeof payload.nonce !== "string" || payload.nonce !== expectedNonce) return null;
  if (typeof payload.iat !== "number") return null;
  if (Math.floor(Date.now() / 1000) - payload.iat > STATE_TTL_SECONDS) return null;
  if (typeof payload.next !== "string" || !payload.next.startsWith("/")) return null;

  return payload;
}
