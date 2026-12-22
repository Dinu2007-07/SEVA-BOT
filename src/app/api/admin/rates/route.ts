import { NextResponse } from "next/server";
import { requireVerifiedAdmin } from "@/lib/supabaseAdmin";
import { toStableUuid } from "@/lib/uuid";

interface RateBody {
  id?: string;
  vehicleType?: string;
  capacityLabel?: string;
  baseFare?: number;
  ratePerKm?: number;
}

export async function POST(req: Request) {
  const auth = await requireVerifiedAdmin(req);
  if (!auth.ok) return auth.response;

  let body: RateBody = {};
  try {
    body = (await req.json()) as RateBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const baseFare = Number(body.baseFare);
  const ratePerKm = Number(body.ratePerKm);
  if (!Number.isFinite(baseFare) || baseFare < 0 || !Number.isFinite(ratePerKm) || ratePerKm < 1) {
    return NextResponse.json(
      { ok: false, error: "Base fare must be >= 0 and rate per KM must be >= 1." },
      { status: 400 }
    );
  }

  const rateId = body.id ? toStableUuid(body.id) : undefined;
  const nowIso = new Date().toISOString();

  if (rateId && !body.vehicleType) {
    const { data, error } = await auth.admin
      .from("km_rates")
      .update({
        base_pickup_charge: baseFare,
        rate_per_km: ratePerKm,
        updated_at: nowIso,
      })
      .eq("id", rateId)
      .select("id, vehicle_type, capacity_label, base_pickup_charge, rate_per_km")
      .maybeSingle();

    if (error) {
      console.error("[admin/rates] update failed:", error.message);
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ ok: false, error: "Rate row not found." }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      data: {
        id: String(data.id),
        vehicleType: String(data.vehicle_type),
        capacityLabel: String(data.capacity_label),
        baseFare: Number(data.base_pickup_charge),
        ratePerKm: Number(data.rate_per_km),
      },
    });
  }

  if (!body.vehicleType?.trim()) {
    return NextResponse.json(
      { ok: false, error: "vehicleType or id is required." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.admin
    .from("km_rates")
    .upsert(
      {
        ...(rateId ? { id: rateId } : {}),
        vehicle_type: body.vehicleType.trim(),
        capacity_label: body.capacityLabel?.trim() || "Standard",
        base_pickup_charge: baseFare,
        rate_per_km: ratePerKm,
        updated_at: nowIso,
      },
      { onConflict: "vehicle_type" }
    )
    .select("id, vehicle_type, capacity_label, base_pickup_charge, rate_per_km")
    .single();

  if (error) {
    console.error("[admin/rates] upsert failed:", error.message);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    data: {
      id: String(data.id),
      vehicleType: String(data.vehicle_type),
      capacityLabel: String(data.capacity_label),
      baseFare: Number(data.base_pickup_charge),
      ratePerKm: Number(data.rate_per_km),
    },
  });
}
