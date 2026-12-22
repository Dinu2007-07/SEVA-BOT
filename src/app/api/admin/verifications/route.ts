import { NextResponse } from "next/server";
import { requireVerifiedAdmin } from "@/lib/supabaseAdmin";
import { toStableUuid } from "@/lib/uuid";

interface VerificationBody {
  role?: "farmer" | "transporter" | "marketer";
  id?: string;
  status?: "pending" | "verified" | "rejected";
  rejectionReason?: string;
}

export async function POST(req: Request) {
  const auth = await requireVerifiedAdmin(req);
  if (!auth.ok) return auth.response;

  let body: VerificationBody = {};
  try {
    body = (await req.json()) as VerificationBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const role = body.role;
  const status = body.status;
  const rawId = body.id?.trim();

  if (
    !rawId ||
    !role ||
    !["farmer", "transporter", "marketer"].includes(role) ||
    !status ||
    !["pending", "verified", "rejected"].includes(status)
  ) {
    return NextResponse.json(
      { ok: false, error: "Invalid role, id, or verification status." },
      { status: 400 }
    );
  }

  const userUuid = toStableUuid(rawId);
  const verifiedBadge = status === "verified";
  const nowIso = new Date().toISOString();
  const reason = body.rejectionReason?.trim() || null;

  const { data: profileRow, error: profileErr } = await auth.admin
    .from("profiles")
    .update({
      verification_status: status,
      verified_badge: verifiedBadge,
      updated_at: nowIso,
    })
    .eq("id", userUuid)
    .select("id, role, verification_status, verified_badge, updated_at")
    .maybeSingle();

  if (profileErr) {
    console.error("[admin/verifications] profiles update failed:", profileErr.message);
    return NextResponse.json(
      { ok: false, error: profileErr.message },
      { status: 500 }
    );
  }

  if (!profileRow) {
    return NextResponse.json(
      { ok: false, error: "Target user profile was not found in database." },
      { status: 404 }
    );
  }

  if (role === "farmer") {
    const { error: kycErr } = await auth.admin
      .from("farmer_kyc_patta")
      .update({
        verification_status: status,
        verified_badge: verifiedBadge,
        rejection_reason: status === "rejected" ? reason : null,
        verified_at: verifiedBadge ? nowIso : null,
        verified_by: verifiedBadge ? auth.profileId : null,
      })
      .eq("farmer_id", userUuid);

    if (kycErr) {
      console.error("[admin/verifications] farmer_kyc_patta update failed:", kycErr.message);
      return NextResponse.json(
        { ok: false, error: kycErr.message },
        { status: 500 }
      );
    }
  } else if (role === "transporter") {
    const { error: trErr } = await auth.admin
      .from("transporter_profiles")
      .update({
        verification_status: status,
        verified_badge: verifiedBadge,
        updated_at: nowIso,
      })
      .eq("user_id", userUuid);

    if (trErr) {
      console.error("[admin/verifications] transporter_profiles update failed:", trErr.message);
      return NextResponse.json(
        { ok: false, error: trErr.message },
        { status: 500 }
      );
    }
  } else {
    const { error: mkErr } = await auth.admin
      .from("marketer_profiles")
      .update({
        verification_status: status,
        verified_badge: verifiedBadge,
        updated_at: nowIso,
      })
      .eq("user_id", userUuid);

    if (mkErr) {
      console.error("[admin/verifications] marketer_profiles update failed:", mkErr.message);
      return NextResponse.json(
        { ok: false, error: mkErr.message },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    data: {
      id: String(profileRow.id),
      role,
      verificationStatus: String(profileRow.verification_status),
      verifiedBadge: Boolean(profileRow.verified_badge),
      rejectionReason: status === "rejected" ? reason ?? undefined : undefined,
      updatedAt: String(profileRow.updated_at),
    },
  });
}
