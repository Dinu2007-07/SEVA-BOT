import { NextResponse } from "next/server";
import { requireVerifiedAdmin } from "@/lib/supabaseAdmin";
import { toStableUuid } from "@/lib/uuid";

interface ReportActionBody {
  action?: "resolve_report" | "clear_sos";
  id?: string;
}

export async function POST(req: Request) {
  const auth = await requireVerifiedAdmin(req);
  if (!auth.ok) return auth.response;

  let body: ReportActionBody = {};
  try {
    body = (await req.json()) as ReportActionBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (!body.id?.trim() || !body.action) {
    return NextResponse.json(
      { ok: false, error: "id and action are required." },
      { status: 400 }
    );
  }

  const targetUuid = toStableUuid(body.id.trim());
  const nowIso = new Date().toISOString();

  if (body.action === "resolve_report") {
    const { data, error } = await auth.admin
      .from("user_reports")
      .update({
        status: "resolved",
        resolved_at: nowIso,
      })
      .eq("id", targetUuid)
      .select("id, status, resolved_at")
      .maybeSingle();

    if (error) {
      console.error("[admin/reports] resolve_report failed:", error.message);
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ ok: false, error: "Report not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, data });
  }

  if (body.action === "clear_sos") {
    const { data, error } = await auth.admin
      .from("transport_trips")
      .update({
        sos_alert: false,
        updated_at: nowIso,
      })
      .eq("id", targetUuid)
      .select("id, sos_alert")
      .maybeSingle();

    if (error) {
      console.error("[admin/reports] clear_sos failed:", error.message);
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ ok: false, error: "Trip not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, data });
  }

  return NextResponse.json({ ok: false, error: "Unsupported action." }, { status: 400 });
}
