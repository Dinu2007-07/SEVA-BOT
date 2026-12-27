import { NextResponse } from "next/server";
import {
  clearPinSessionCookie,
  setPinSessionCookie,
  verifyPinSessionCookie,
} from "@/lib/pinSessionCookie";
import {
  getSupabaseAdminClient,
  verifySupabaseUserFromRequest,
} from "@/lib/supabaseAdmin";

interface GovtAuthBody {
  action?: "check_email" | "verify_pin";
  email?: string;
  pin?: string;
  deviceId?: string;
}

export async function GET(req: Request) {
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
      { ok: false, errorCode: "pin_session_required" },
      { status: 401 }
    );
  }

  if (!verifyPinSessionCookie(req, "government", user)) {
    return NextResponse.json(
      { ok: false, errorCode: "pin_session_required" },
      { status: 401 }
    );
  }

  const cleanEmail = user.email.trim().toLowerCase();
  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("role")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (profileErr || profile?.role !== "government") {
    return NextResponse.json(
      { ok: false, errorCode: "govt_email_not_allowlisted" },
      { status: 403 }
    );
  }

  const { data: official } = await admin
    .from("govt_allowlist")
    .select(
      "id, email, official_name, designation, district, failed_attempts, locked_until, trusted_device_ids, is_active"
    )
    .ilike("email", cleanEmail)
    .eq("is_active", true)
    .maybeSingle();

  if (!official) {
    return NextResponse.json(
      { ok: false, errorCode: "govt_email_not_allowlisted" },
      { status: 403 }
    );
  }

  return NextResponse.json({
    ok: true,
    data: {
      id: String(official.id),
      email: String(official.email),
      officialName: String(official.official_name),
      designation: String(official.designation),
      district: String(official.district || "Tamil Nadu"),
      securityPin: "",
      failedAttempts: Number(official.failed_attempts ?? 0),
      lockedUntil: official.locked_until ? String(official.locked_until) : null,
      trustedDeviceIds: Array.isArray(official.trusted_device_ids)
        ? official.trusted_device_ids.map(String)
        : [],
    },
  });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  clearPinSessionCookie(res, "government");
  return res;
}

export async function POST(req: Request) {
  let body: GovtAuthBody = {};
  try {
    body = (await req.json()) as GovtAuthBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const cleanEmail = body.email?.trim().toLowerCase() ?? "";
  if (!/\.(gov|nic)\.in$/i.test(cleanEmail)) {
    return NextResponse.json(
      { ok: false, errorCode: "invalid_govt_domain" },
      { status: 400 }
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, errorCode: "admin_not_configured" },
      { status: 501 }
    );
  }

  if (body.action === "check_email") {
    const { data: official } = await admin
      .from("govt_allowlist")
      .select(
        "id, email, official_name, designation, district, trusted_device_ids, is_active"
      )
      .ilike("email", cleanEmail)
      .eq("is_active", true)
      .maybeSingle();

    if (!official) {
      return NextResponse.json(
        { ok: false, errorCode: "govt_email_not_allowlisted" },
        { status: 403 }
      );
    }

    const trustedDevices = Array.isArray(official.trusted_device_ids)
      ? official.trusted_device_ids.map(String)
      : [];
    const deviceId = body.deviceId?.trim() ?? "";

    return NextResponse.json({
      ok: true,
      data: {
        official: {
          id: String(official.id),
          email: String(official.email),
          officialName: String(official.official_name),
          designation: String(official.designation),
          district: String(official.district || "Tamil Nadu"),
          trustedDeviceIds: trustedDevices,
        },
        needsEmailOtp: !deviceId || !trustedDevices.includes(deviceId),
      },
    });
  }

  if (body.action === "verify_pin") {
    const user = await verifySupabaseUserFromRequest(req);
    if (!user || user.email?.toLowerCase() !== cleanEmail) {
      return NextResponse.json(
        { ok: false, errorCode: "govt_email_not_allowlisted" },
        { status: 401 }
      );
    }

    const { data: official } = await admin
      .from("govt_allowlist")
      .select("*")
      .ilike("email", cleanEmail)
      .eq("is_active", true)
      .maybeSingle();

    if (!official) {
      return NextResponse.json(
        { ok: false, errorCode: "govt_email_not_allowlisted" },
        { status: 403 }
      );
    }

    const nowMs = Date.now();
    if (official.locked_until) {
      const lockedMs = Date.parse(String(official.locked_until));
      if (lockedMs > nowMs) {
        return NextResponse.json(
          {
            ok: false,
            errorCode: "pin_locked",
            meta: { minutesLeft: Math.max(1, Math.ceil((lockedMs - nowMs) / 60000)) },
          },
          { status: 429 }
        );
      }
    }

    const enteredPin = body.pin?.trim() ?? "";
    if (enteredPin !== String(official.pin_hash)) {
      const nextAttempts = Number(official.failed_attempts ?? 0) + 1;
      const shouldLock = nextAttempts >= 3;
      const lockedUntil = shouldLock
        ? new Date(nowMs + 5 * 60 * 1000).toISOString()
        : null;

      await admin
        .from("govt_allowlist")
        .update({
          failed_attempts: shouldLock ? 0 : nextAttempts,
          locked_until: lockedUntil,
        })
        .eq("id", official.id);

      return NextResponse.json(
        shouldLock
          ? { ok: false, errorCode: "pin_locked", meta: { minutesLeft: 5 } }
          : {
              ok: false,
              errorCode: "invalid_pin",
              meta: { attemptsLeft: 3 - nextAttempts },
            },
        { status: 403 }
      );
    }

    const trustedDevices = Array.isArray(official.trusted_device_ids)
      ? official.trusted_device_ids.map(String)
      : [];
    const deviceId = body.deviceId?.trim();
    const nextTrusted =
      deviceId && !trustedDevices.includes(deviceId)
        ? [...trustedDevices, deviceId]
        : trustedDevices;

    await admin
      .from("govt_allowlist")
      .update({
        failed_attempts: 0,
        locked_until: null,
        trusted_device_ids: nextTrusted,
      })
      .eq("id", official.id);

    // Ensure profile row exists linked to auth.uid() with government role.
    const { error: profileErr } = await admin.from("profiles").upsert({
      id: user.id,
      auth_user_id: user.id,
      role: "government",
      full_name: String(official.official_name),
      email: String(official.email),
      verification_status: "verified",
      verified_badge: true,
    });

    if (profileErr) {
      console.error("[auth/government] profiles upsert failed:", profileErr.message);
      return NextResponse.json(
        { ok: false, errorCode: "govt_profile_sync_failed" },
        { status: 500 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      data: {
        id: String(official.id),
        email: String(official.email),
        officialName: String(official.official_name),
        designation: String(official.designation),
        district: String(official.district || "Tamil Nadu"),
        securityPin: "",
        failedAttempts: 0,
        lockedUntil: null,
        trustedDeviceIds: nextTrusted,
      },
    });
    setPinSessionCookie(res, "government", user);
    return res;
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
