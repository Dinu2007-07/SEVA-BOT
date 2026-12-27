import crypto from "crypto";
import type { User } from "@supabase/supabase-js";
import type { NextResponse } from "next/server";

export type PinSessionRole = "admin" | "government";

const COOKIE_NAMES: Record<PinSessionRole, string> = {
  admin: "seva_pin_admin",
  government: "seva_pin_govt",
};

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

interface PinSessionPayload {
  role: PinSessionRole;
  uid: string;
  email: string;
  exp: number;
}

function getSigningKey(role: PinSessionRole): Buffer | null {
  const baseSecret =
    process.env.PIN_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "";
  if (!baseSecret) return null;
  return crypto
    .createHash("sha256")
    .update(`sevabot-pin-session:${role}:${baseSecret}`)
    .digest();
}

function signPayload(payloadB64: string, key: Buffer): string {
  return crypto.createHmac("sha256", key).update(payloadB64).digest("base64url");
}

function parseCookieValue(req: Request, name: string): string | null {
  const header = req.headers.get("cookie") ?? "";
  if (!header) return null;

  let matchedRaw: string | null = null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key !== name) continue;
    if (matchedRaw !== null) {
      // Reject ambiguous duplicate cookies sharing the same auth cookie name.
      return null;
    }
    matchedRaw = part.slice(idx + 1).trim();
  }

  if (matchedRaw === null || !matchedRaw) return null;
  try {
    return decodeURIComponent(matchedRaw);
  } catch {
    return null;
  }
}

function getCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: maxAgeSeconds,
  };
}

/**
 * Sets a server-signed HttpOnly cookie certifying that the authenticated
 * Supabase user passed the second-factor PIN check for the given role.
 * Never call this outside a verified PIN success path.
 */
export function setPinSessionCookie(
  res: NextResponse,
  role: PinSessionRole,
  user: Pick<User, "id" | "email">
): void {
  const key = getSigningKey(role);
  const email = user.email?.trim().toLowerCase() ?? "";
  if (!key || !user.id || !email) return;

  const payload: PinSessionPayload = {
    role,
    uid: user.id,
    email,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(payloadB64, key);
  const token = `${payloadB64}.${sig}`;

  res.cookies.set(
    COOKIE_NAMES[role],
    token,
    getCookieOptions(Math.floor(SESSION_TTL_MS / 1000))
  );
}

/**
 * Verifies that the request carries a valid, unexpired, HMAC-signed HttpOnly
 * PIN cookie bound to both the role and the exact Supabase Auth user.
 */
export function verifyPinSessionCookie(
  req: Request,
  role: PinSessionRole,
  user: Pick<User, "id" | "email">
): boolean {
  const key = getSigningKey(role);
  const expectedEmail = user.email?.trim().toLowerCase() ?? "";
  if (!key || !user.id || !expectedEmail) return false;

  const token = parseCookieValue(req, COOKIE_NAMES[role]);
  if (!token) return false;

  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0 || dotIdx === token.length - 1) return false;
  const payloadB64 = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (providedSig.includes(".")) return false;

  const expectedSig = signPayload(payloadB64, key);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const payload = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as Partial<PinSessionPayload>;
    return (
      payload.role === role &&
      payload.uid === user.id &&
      payload.email === expectedEmail &&
      typeof payload.exp === "number" &&
      payload.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function clearPinSessionCookie(
  res: NextResponse,
  role: PinSessionRole
): void {
  res.cookies.set(COOKIE_NAMES[role], "", getCookieOptions(0));
}
