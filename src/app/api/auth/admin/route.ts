import { NextResponse } from "next/server";
import {
  getSupabaseAdminClient,
  verifySupabaseUserFromRequest,
} from "@/lib/supabaseAdmin";

interface AdminAuthBody {
  pin?: string;
}

export async function POST(req: Request) {
  let body: AdminAuthBody = {};
  try {
    body = (await req.json()) as AdminAuthBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, errorCode: "admin_not_configured" },
      { status: 501 }
    );
  }

  const user = await verifySupabaseUserFromRequest(req);
  if (!user || !user.email) {
    return NextResponse.json(
      { ok: false, errorCode: "invalid_admin_credentials" },
      { status: 401 }
    );
  }

  const allowedEmails = (
    process.env.ADMIN_EMAILS ||
    process.env.ADMIN_EMAIL ||
    "admin@greentech.in"
  )
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const expectedPin = process.env.ADMIN_SECURITY_PIN?.trim() ?? "";
  if (!expectedPin || body.pin?.trim() !== expectedPin) {
    return NextResponse.json(
      { ok: false, errorCode: "invalid_admin_credentials" },
      { status: 403 }
    );
  }

  const cleanEmail = user.email.toLowerCase();
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id, role, full_name")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  const isAllowlisted =
    allowedEmails.includes(cleanEmail) || existingProfile?.role === "admin";
  if (!isAllowlisted) {
    return NextResponse.json(
      { ok: false, errorCode: "invalid_admin_credentials" },
      { status: 403 }
    );
  }

  await admin.from("profiles").upsert({
    id: user.id,
    auth_user_id: user.id,
    role: "admin",
    full_name: existingProfile?.full_name || "GreenTech Control Tower",
    email: cleanEmail,
    verification_status: "verified",
    verified_badge: true,
  });

  return NextResponse.json({
    ok: true,
    data: {
      id: user.id,
      adminCode: "SEVA-ADMIN-LIVE",
      email: cleanEmail,
      fullName: existingProfile?.full_name || "GreenTech Control Tower",
      password: "",
      securityPin: "",
    },
  });
}
