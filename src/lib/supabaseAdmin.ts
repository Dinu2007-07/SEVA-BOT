import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
  process.env.SUPABASE_URL?.trim() ||
  "";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

export const isSupabaseAdminConfigured = Boolean(
  supabaseUrl &&
    serviceRoleKey &&
    !supabaseUrl.includes("your-project-id") &&
    !serviceRoleKey.includes("your-service-role-key")
);

let adminClient: SupabaseClient | null = null;

/**
 * Server-only Supabase client authenticated with SUPABASE_SERVICE_ROLE_KEY.
 * NEVER import this file into any `"use client"` component.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (typeof window !== "undefined") {
    throw new Error("supabaseAdmin must only run on the server.");
  }
  if (!isSupabaseAdminConfigured) return null;
  if (!adminClient) {
    adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return adminClient;
}

export async function verifySupabaseUserFromRequest(
  req: Request
): Promise<User | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

export function getAllowedAdminEmails(): string[] {
  return (
    process.env.ADMIN_EMAILS ||
    process.env.ADMIN_EMAIL ||
    "admin@greentech.in"
  )
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Verifies the caller has a valid Supabase Auth Bearer token AND is an Admin
 * (either in ADMIN_EMAILS/ADMIN_EMAIL env allowlist or `profiles.role = 'admin'`).
 */
export async function requireVerifiedAdmin(
  req: Request
): Promise<
  | { ok: true; admin: SupabaseClient; user: User; profileId: string }
  | { ok: false; response: NextResponse }
> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Supabase service role is not configured on the server." },
        { status: 501 }
      ),
    };
  }

  const user = await verifySupabaseUserFromRequest(req);
  if (!user || !user.email) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Admin authentication required. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  const cleanEmail = user.email.trim().toLowerCase();
  const allowedEmails = getAllowedAdminEmails();

  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("id, role")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (profileErr) {
    console.error("[requireVerifiedAdmin] profile lookup error:", profileErr.message);
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Failed to verify admin permissions." },
        { status: 500 }
      ),
    };
  }

  const isAllowed =
    profile?.role === "admin" || allowedEmails.includes(cleanEmail);
  if (!isAllowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Forbidden: Admin privileges required." },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    admin,
    user,
    profileId: profile?.id ? String(profile.id) : user.id,
  };
}
