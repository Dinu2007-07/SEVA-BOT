import { NextResponse } from "next/server";
import {
  getSupabaseAdminClient,
  verifySupabaseUserFromRequest,
} from "@/lib/supabaseAdmin";
import { toStableUuid } from "@/lib/uuid";

interface CropLockSyncBody {
  listingId?: string;
  orderId?: string;
  isOfflineSaleLocked?: boolean;
  availableQuantityKg?: number;
}

export async function POST(req: Request) {
  let body: CropLockSyncBody = {};
  try {
    body = (await req.json()) as CropLockSyncBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!body.listingId || !body.orderId) {
    return NextResponse.json(
      { error: "listingId and orderId are required" },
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

  const { data: callerProfile } = await admin
    .from("profiles")
    .select("id, role")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!callerProfile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 403 });
  }

  const orderUuid = toStableUuid(body.orderId);
  const listingUuid = toStableUuid(body.listingId);

  const { data: orderRow } = await admin
    .from("marketer_orders")
    .select("id, marketer_id, farmer_id, crop_listing_id")
    .eq("id", orderUuid)
    .maybeSingle();

  const isParticipant =
    callerProfile.role === "admin" ||
    (orderRow &&
      orderRow.crop_listing_id === listingUuid &&
      (orderRow.marketer_id === callerProfile.id ||
        orderRow.farmer_id === callerProfile.id));

  if (!isParticipant) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updatePatch: Record<string, unknown> = {
    is_offline_sale_locked: Boolean(body.isOfflineSaleLocked),
    locked_order_id: body.isOfflineSaleLocked ? orderUuid : null,
    updated_at: new Date().toISOString(),
  };

  if (typeof body.availableQuantityKg === "number") {
    updatePatch.available_quantity_kg = Math.max(0, body.availableQuantityKg);
  }

  const { error } = await admin
    .from("crop_listings")
    .update(updatePatch)
    .eq("id", listingUuid);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
