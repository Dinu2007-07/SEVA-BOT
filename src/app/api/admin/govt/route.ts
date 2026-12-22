import { NextResponse } from "next/server";
import { requireVerifiedAdmin } from "@/lib/supabaseAdmin";
import { toStableUuid } from "@/lib/uuid";

interface GovtAllowlistBody {
  id?: string;
  email?: string;
  officialName?: string;
  designation?: string;
  district?: string;
  securityPin?: string;
}

export async function POST(req: Request) {
  const auth = await requireVerifiedAdmin(req);
  if (!auth.ok) return auth.response;

  let body: GovtAllowlistBody = {};
  try {
    body = (await req.json()) as GovtAllowlistBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const cleanEmail = body.email?.trim().toLowerCase() ?? "";
  if (!/\.(gov|nic)\.in$/i.test(cleanEmail)) {
    return NextResponse.json(
      { ok: false, error: "Only official .gov.in or .nic.in emails are allowed." },
      { status: 400 }
    );
  }
  const pin = body.securityPin?.trim() ?? "";
  if (!/^\d{4}$/.test(pin)) {
    return NextResponse.json(
      { ok: false, error: "A 4-digit numeric security PIN is required." },
      { status: 400 }
    );
  }
  if (!body.officialName?.trim() || !body.designation?.trim()) {
    return NextResponse.json(
      { ok: false, error: "Official name and designation are required." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.admin
    .from("govt_allowlist")
    .upsert(
      {
        ...(body.id ? { id: toStableUuid(body.id) } : {}),
        email: cleanEmail,
        official_name: body.officialName.trim(),
        designation: body.designation.trim(),
        district: body.district?.trim() || "Tamil Nadu",
        pin_hash: pin,
        failed_attempts: 0,
        locked_until: null,
        is_active: true,
      },
      { onConflict: "email" }
    )
    .select(
      "id, email, official_name, designation, district, failed_attempts, locked_until, trusted_device_ids"
    )
    .single();

  if (error) {
    console.error("[admin/govt] upsert failed:", error.message);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    data: {
      id: String(data.id),
      email: String(data.email),
      officialName: String(data.official_name),
      designation: String(data.designation),
      district: String(data.district || "Tamil Nadu"),
      securityPin: "",
      failedAttempts: Number(data.failed_attempts ?? 0),
      lockedUntil: data.locked_until ? String(data.locked_until) : null,
      trustedDeviceIds: Array.isArray(data.trusted_device_ids)
        ? data.trusted_device_ids.map(String)
        : [],
    },
  });
}

export async function DELETE(req: Request) {
  const auth = await requireVerifiedAdmin(req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const rawId = url.searchParams.get("id")?.trim();
  if (!rawId) {
    return NextResponse.json(
      { ok: false, error: "Query parameter id is required." },
      { status: 400 }
    );
  }

  const { error } = await auth.admin
    .from("govt_allowlist")
    .delete()
    .eq("id", toStableUuid(rawId));

  if (error) {
    console.error("[admin/govt] delete failed:", error.message);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: rawId });
}
