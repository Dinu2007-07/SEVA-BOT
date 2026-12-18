import { NextResponse } from "next/server";
import {
  getSupabaseAdminClient,
  verifySupabaseUserFromRequest,
} from "@/lib/supabaseAdmin";
import { toStableUuid } from "@/lib/uuid";

interface SmsPayload {
  id?: string;
  recipientRole?: "marketer" | "farmer" | "transporter";
  recipientPhone?: string;
  orderId?: string;
  message?: string;
  createdAt?: string;
}

export async function POST(req: Request) {
  let body: SmsPayload = {};
  try {
    body = (await req.json()) as SmsPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const recipientRole = body.recipientRole;
  const recipientPhone = body.recipientPhone?.trim() ?? "";
  const message = body.message?.trim() ?? "";

  if (!recipientRole || !recipientPhone || !message) {
    return NextResponse.json(
      { error: "Missing recipientRole, recipientPhone, or message" },
      { status: 400 }
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: true, mode: "local-simulated" });
  }

  const user = await verifySupabaseUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Ensure caller is a valid participant on the referenced order or an admin.
  const { data: callerProfile } = await admin
    .from("profiles")
    .select("id, role")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!callerProfile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 403 });
  }

  if (body.orderId && callerProfile.role !== "admin") {
    const orderUuid = toStableUuid(body.orderId);
    const { data: orderRow } = await admin
      .from("marketer_orders")
      .select("farmer_id, marketer_id")
      .eq("id", orderUuid)
      .maybeSingle();

    if (
      orderRow &&
      orderRow.farmer_id !== callerProfile.id &&
      orderRow.marketer_id !== callerProfile.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const smsId = toStableUuid(body.id || `sms-${Date.now()}`);
  const { error } = await admin.from("sms_notifications").upsert({
    id: smsId,
    recipient_role: recipientRole,
    recipient_phone: recipientPhone,
    order_id: body.orderId ? toStableUuid(body.orderId) : null,
    message,
    sent_at: body.createdAt || new Date().toISOString(),
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, mode: "supabase-service-role", id: smsId });
}
