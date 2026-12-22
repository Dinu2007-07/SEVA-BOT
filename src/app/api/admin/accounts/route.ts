import { NextResponse } from "next/server";
import { requireVerifiedAdmin } from "@/lib/supabaseAdmin";

type ProvisionRole = "government" | "farmer" | "transporter" | "marketer";

interface ProvisionAccountBody {
  role?: ProvisionRole;
  email?: string;
  password?: string;
  fullName?: string;
  phone?: string;
  designation?: string;
  district?: string;
  securityPin?: string;
}

export async function POST(req: Request) {
  const auth = await requireVerifiedAdmin(req);
  if (!auth.ok) return auth.response;

  let body: ProvisionAccountBody = {};
  try {
    body = (await req.json()) as ProvisionAccountBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const role = body.role;
  const cleanEmail = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  const fullName = body.fullName?.trim() ?? "";
  const cleanPhone = body.phone ? body.phone.replace(/\D/g, "").slice(-10) : "";

  if (!role || !["government", "farmer", "transporter", "marketer"].includes(role)) {
    return NextResponse.json(
      { ok: false, error: "Valid role (government, farmer, transporter, marketer) is required." },
      { status: 400 }
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return NextResponse.json(
      { ok: false, error: "A valid email address is required." },
      { status: 400 }
    );
  }
  if (role === "government" && !/\.(gov|nic)\.in$/i.test(cleanEmail)) {
    return NextResponse.json(
      { ok: false, error: "Government accounts require an official .gov.in or .nic.in email." },
      { status: 400 }
    );
  }
  if (password.length < 6) {
    return NextResponse.json(
      { ok: false, error: "Password must be at least 6 characters." },
      { status: 400 }
    );
  }
  if (!fullName) {
    return NextResponse.json(
      { ok: false, error: "Full name is required." },
      { status: 400 }
    );
  }
  if (role === "government" && body.securityPin && !/^\d{4}$/.test(body.securityPin.trim())) {
    return NextResponse.json(
      { ok: false, error: "Government security PIN must be 4 digits." },
      { status: 400 }
    );
  }

  // 1. Create Supabase Auth user with email_confirm: true so they can sign in immediately.
  const { data: created, error: authErr } = await auth.admin.auth.admin.createUser({
    email: cleanEmail,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      role,
    },
  });

  if (authErr || !created.user) {
    console.error("[admin/accounts] createUser failed:", authErr?.message);
    return NextResponse.json(
      { ok: false, error: authErr?.message || "Failed to create Auth user." },
      { status: 400 }
    );
  }

  const newUserId = created.user.id;
  const nowIso = new Date().toISOString();

  // 2. Insert linked profiles row. Roll back auth user if this fails.
  const { error: profileErr } = await auth.admin.from("profiles").upsert({
    id: newUserId,
    auth_user_id: newUserId,
    role,
    full_name: fullName,
    phone: cleanPhone || null,
    email: cleanEmail,
    verification_status: "verified",
    verified_badge: true,
    updated_at: nowIso,
  });

  if (profileErr) {
    console.error("[admin/accounts] profile insert failed; rolling back auth user:", profileErr.message);
    await auth.admin.auth.admin.deleteUser(newUserId);
    return NextResponse.json(
      { ok: false, error: `Profile creation failed (rolled back): ${profileErr.message}` },
      { status: 500 }
    );
  }

  // 3. Provision role-specific row for government allowlist if requested.
  if (role === "government") {
    const pin = body.securityPin?.trim() || "1234";
    const { error: govtErr } = await auth.admin.from("govt_allowlist").upsert(
      {
        email: cleanEmail,
        official_name: fullName,
        designation: body.designation?.trim() || "Agricultural Officer",
        district: body.district?.trim() || "Tamil Nadu",
        pin_hash: pin,
        failed_attempts: 0,
        locked_until: null,
        is_active: true,
      },
      { onConflict: "email" }
    );

    if (govtErr) {
      console.error("[admin/accounts] govt_allowlist insert failed; rolling back:", govtErr.message);
      await auth.admin.from("profiles").delete().eq("id", newUserId);
      await auth.admin.auth.admin.deleteUser(newUserId);
      return NextResponse.json(
        { ok: false, error: `Government allowlist failed (rolled back): ${govtErr.message}` },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    data: {
      id: newUserId,
      role,
      email: cleanEmail,
      fullName,
      phone: cleanPhone,
      verificationStatus: "verified",
      verifiedBadge: true,
    },
  });
}
