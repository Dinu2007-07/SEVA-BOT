import {
  maskAadhaarNumber,
  maskAadhaarOrPan,
} from "@/lib/compliance";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  BuyerCategory,
  CropListing,
  EscrowStatus,
  FarmerAccount,
  FarmerLand,
  GovtOfficial,
  KmRate,
  MarketerAccount,
  MarketerOrder,
  MarketerOrderStatus,
  SevaBotState,
  SmsNotification,
  TransporterAccount,
  TransportTrip,
  TripStatus,
  UserReport,
  VerificationStatus,
} from "@/lib/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Converts arbitrary app string IDs (like "farmer-1" or "ord-173...") into
 * deterministic RFC-4122-shaped UUIDs so PostgreSQL `uuid` foreign keys never fail.
 */
export function toStableUuid(rawId: string): string {
  if (UUID_REGEX.test(rawId)) return rawId.toLowerCase();
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  for (let i = 0; i < rawId.length; i += 1) {
    const c = rawId.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
    h3 = Math.imul(h3 ^ (c * 31), 0xc2b2ae35) >>> 0;
    h4 = Math.imul(h4 ^ (c + 17), 0x27d4eb2f) >>> 0;
  }
  const hex =
    h1.toString(16).padStart(8, "0") +
    h2.toString(16).padStart(8, "0") +
    h3.toString(16).padStart(8, "0") +
    h4.toString(16).padStart(8, "0");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

async function safeExec(fn: () => PromiseLike<unknown>): Promise<void> {
  try {
    await fn();
  } catch {
    // Keep offline/localStorage experience resilient if Supabase rejects or network drops.
  }
}

export async function syncFarmerRegistrationToSupabase(farmer: FarmerAccount) {
  const sb = getSupabaseClient();
  if (!sb) return;
  const farmerUuid = toStableUuid(farmer.id);

  await safeExec(async () => {
    await sb.from("profiles").upsert({
      id: farmerUuid,
      role: "farmer",
      full_name: farmer.fullName,
      phone: farmer.phone,
      verification_status: farmer.verificationStatus,
      verified_badge: farmer.verifiedBadge,
    });
    await sb.from("farmer_kyc_patta").upsert(
      {
        farmer_id: farmerUuid,
        aadhaar_masked: maskAadhaarNumber(farmer.aadhaarNumber),
        aadhaar_ref_id: farmer.aadhaarRefId,
        pan_number: farmer.panNumber,
        bank_account_number: farmer.bankAccountNumber,
        account_holder_name: farmer.accountHolderName,
        bank_name: farmer.bankName,
        bank_branch: farmer.bankBranch,
        city: farmer.city,
        state: farmer.state,
        country: farmer.country,
        patta_details: farmer.pattaDetails,
        verification_status: farmer.verificationStatus,
        verified_badge: farmer.verifiedBadge,
        submitted_at: farmer.submittedAt,
        rejection_reason: farmer.rejectionReason ?? null,
      },
      { onConflict: "farmer_id" }
    );
  });
}

export async function syncFarmerLandToSupabase(land: FarmerLand) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await safeExec(() =>
    sb.from("farmer_lands").upsert({
      id: toStableUuid(land.id),
      farmer_id: toStableUuid(land.farmerId),
      total_acres: land.totalAcres,
      cents: land.cents,
      land_in_use: land.landInUse,
      district: land.district,
      primary_crops: land.primaryCrops,
      updated_at: new Date().toISOString(),
    })
  );
}

export async function syncTransporterToSupabase(tr: TransporterAccount) {
  const sb = getSupabaseClient();
  if (!sb) return;
  const userUuid = toStableUuid(tr.id);

  await safeExec(async () => {
    await sb.from("profiles").upsert({
      id: userUuid,
      role: "transporter",
      full_name: tr.fullName,
      phone: tr.phone,
      verification_status: tr.verificationStatus,
      verified_badge: tr.verifiedBadge,
    });
    await sb.from("transporter_profiles").upsert(
      {
        user_id: userUuid,
        driving_license: tr.drivingLicense,
        vehicle_rc: tr.vehicleRc,
        vehicle_type: tr.vehicleType,
        vehicle_capacity_kg: tr.vehicleCapacityKg,
        insurance_number: tr.insuranceNumber,
        bank_or_upi: tr.bankOrUpi,
        is_online: tr.isOnline,
        verification_status: tr.verificationStatus,
        verified_badge: tr.verifiedBadge,
      },
      { onConflict: "user_id" }
    );
  });
}

export async function syncMarketerToSupabase(mk: MarketerAccount) {
  const sb = getSupabaseClient();
  if (!sb) return;
  const userUuid = toStableUuid(mk.id);

  await safeExec(async () => {
    await sb.from("profiles").upsert({
      id: userUuid,
      role: "marketer",
      full_name: mk.businessName,
      phone: mk.phone,
      verification_status: mk.verificationStatus,
      verified_badge: mk.verifiedBadge,
    });
    await sb.from("marketer_profiles").upsert(
      {
        user_id: userUuid,
        business_name: mk.businessName,
        buyer_category: mk.buyerCategory,
        aadhaar_or_pan_masked: maskAadhaarOrPan(mk.aadhaarOrPan),
        kyc_ref_id: mk.kycRefId,
        delivery_address: mk.deliveryAddress,
        gst_or_trade_license: mk.gstOrTradeLicense ?? null,
        verification_status: mk.verificationStatus,
        verified_badge: mk.verifiedBadge,
      },
      { onConflict: "user_id" }
    );
  });
}

export async function syncVerificationToSupabase(
  role: "farmer" | "transporter" | "marketer",
  id: string,
  status: VerificationStatus,
  rejectionReason?: string
) {
  const sb = getSupabaseClient();
  if (!sb) return;
  const userUuid = toStableUuid(id);
  const verifiedBadge = status === "verified";

  await safeExec(async () => {
    await sb
      .from("profiles")
      .update({
        verification_status: status,
        verified_badge: verifiedBadge,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userUuid);

    if (role === "farmer") {
      await sb
        .from("farmer_kyc_patta")
        .update({
          verification_status: status,
          verified_badge: verifiedBadge,
          rejection_reason: rejectionReason ?? null,
          verified_at: verifiedBadge ? new Date().toISOString() : null,
        })
        .eq("farmer_id", userUuid);
    } else if (role === "transporter") {
      await sb
        .from("transporter_profiles")
        .update({
          verification_status: status,
          verified_badge: verifiedBadge,
        })
        .eq("user_id", userUuid);
    } else {
      await sb
        .from("marketer_profiles")
        .update({
          verification_status: status,
          verified_badge: verifiedBadge,
        })
        .eq("user_id", userUuid);
    }
  });
}

export async function syncGovtOfficialToSupabase(gov: GovtOfficial) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await safeExec(() =>
    sb.from("govt_allowlist").upsert(
      {
        id: toStableUuid(gov.id),
        email: gov.email,
        official_name: gov.officialName,
        designation: gov.designation,
        district: gov.district,
        pin_hash: gov.securityPin,
        failed_attempts: gov.failedAttempts,
        locked_until: gov.lockedUntil,
        trusted_device_ids: gov.trustedDeviceIds,
      },
      { onConflict: "email" }
    )
  );
}

export async function deleteGovtOfficialInSupabase(id: string) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await safeExec(() =>
    sb.from("govt_allowlist").delete().eq("id", toStableUuid(id))
  );
}

export async function syncKmRateToSupabase(rate: KmRate) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await safeExec(() =>
    sb.from("km_rates").upsert(
      {
        id: toStableUuid(rate.id),
        vehicle_type: rate.vehicleType,
        capacity_label: rate.capacityLabel,
        base_pickup_charge: rate.baseFare,
        rate_per_km: rate.ratePerKm,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "vehicle_type" }
    )
  );
}

export async function syncCropListingToSupabase(crop: CropListing) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await safeExec(() =>
    sb.from("crop_listings").upsert({
      id: toStableUuid(crop.id),
      farmer_id: toStableUuid(crop.farmerId),
      crop_name: crop.cropName,
      available_quantity_kg: crop.availableQuantityKg,
      expected_price_per_kg: crop.expectedPricePerKg,
      district: crop.district,
      transport_available: crop.transportAvailable,
      expires_at: crop.expiresAt,
      is_offline_sale_locked: Boolean(crop.isOfflineSaleLocked),
      locked_order_id: crop.lockedOrderId
        ? toStableUuid(crop.lockedOrderId)
        : null,
      is_active: crop.isActive,
      updated_at: new Date().toISOString(),
    })
  );
}

export async function deleteCropListingInSupabase(listingId: string) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await safeExec(() =>
    sb.from("crop_listings").delete().eq("id", toStableUuid(listingId))
  );
}

export async function purgeExpiredListingsInSupabase() {
  const sb = getSupabaseClient();
  if (!sb) return;
  const cutoffIso = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  await safeExec(() =>
    sb
      .from("crop_listings")
      .delete()
      .lte("expires_at", cutoffIso)
      .eq("is_offline_sale_locked", false)
  );
}

export async function syncMarketerOrderToSupabase(order: MarketerOrder) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await safeExec(() =>
    sb.from("marketer_orders").upsert({
      id: toStableUuid(order.id),
      marketer_id: toStableUuid(order.marketerId),
      farmer_id: toStableUuid(order.farmerId),
      crop_listing_id: toStableUuid(order.cropListingId),
      crop_name: order.cropName,
      quantity_kg: order.quantityKg,
      agreed_price_per_kg: order.agreedPricePerKg,
      total_amount: order.totalAmount,
      transport_mode: order.transportMode,
      status: order.status,
      escrow_status: order.escrowStatus ?? "not_funded",
      transporter_quality_checked: Boolean(order.transporterQualityChecked),
      delivery_photo_ref: order.deliveryPhotoRef ?? null,
      buyer_delivery_verified: Boolean(order.buyerDeliveryVerified),
      escrow_released_at: order.escrowReleasedAt ?? null,
      penalty_amount: order.penaltyAmount ?? 0,
      transporter_penalty_share: order.transporterPenaltyShare ?? 0,
      admin_penalty_share: order.adminPenaltyShare ?? 0,
      cancelled_at: order.cancelledAt ?? null,
      paid_at: order.status === "paid" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
  );
}

export async function syncTransportTripToSupabase(trip: TransportTrip) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await safeExec(() =>
    sb.from("transport_trips").upsert({
      id: toStableUuid(trip.id),
      order_id: trip.orderId ? toStableUuid(trip.orderId) : null,
      pool_id: trip.poolId ?? null,
      farmer_id: toStableUuid(trip.farmerId),
      transporter_id: trip.transporterId
        ? toStableUuid(trip.transporterId)
        : null,
      pickup_location: trip.pickupLocation,
      drop_location: trip.dropLocation,
      crop_name: trip.cropName,
      weight_kg: trip.weightKg,
      km_distance: trip.kmDistance,
      base_pickup_charge: trip.basePickupCharge ?? 0,
      fare: trip.fare,
      pickup_otp: trip.pickupOtp.slice(0, 4).padEnd(4, "0"),
      quality_check_passed: Boolean(trip.qualityCheckPassed),
      delivery_photo_ref: trip.deliveryPhotoRef ?? null,
      status: trip.status,
      sos_alert: trip.sosAlert,
      sos_triggered_at: trip.sosTriggeredAt ?? null,
      updated_at: new Date().toISOString(),
    })
  );
}

export async function syncSmsNotificationToSupabase(sms: SmsNotification) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await safeExec(() =>
    sb.from("sms_notifications").upsert({
      id: toStableUuid(sms.id),
      recipient_role: sms.recipientRole,
      recipient_phone: sms.recipientPhone,
      order_id: sms.orderId ? toStableUuid(sms.orderId) : null,
      message: sms.message,
      sent_at: sms.createdAt,
    })
  );
}

export async function syncUserReportToSupabase(rep: UserReport) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await safeExec(() =>
    sb.from("user_reports").upsert({
      id: toStableUuid(rep.id),
      reporter_role: rep.reporterRole,
      reporter_phone: rep.reporterPhone,
      reporter_email: rep.reporterEmail,
      title: rep.title,
      description: rep.description,
      status: rep.status,
      created_at: rep.createdAt,
    })
  );
}

export async function resolveUserReportInSupabase(id: string) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await safeExec(() =>
    sb
      .from("user_reports")
      .update({
        status: "resolved",
        resolved_at: new Date().toISOString(),
      })
      .eq("id", toStableUuid(id))
  );
}

/**
 * Fetches live records from Supabase tables and overlays any populated tables
 * onto the current state snapshot while keeping local seed fallback for empty tables.
 */
export async function fetchLiveSupabaseSnapshot(
  current: SevaBotState
): Promise<Partial<SevaBotState> | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  try {
    await purgeExpiredListingsInSupabase();

    const [
      profilesRes,
      farmerKycRes,
      landsRes,
      listingsRes,
      transportersRes,
      marketersRes,
      ordersRes,
      tripsRes,
      govtRes,
      ratesRes,
      reportsRes,
      smsRes,
    ] = await Promise.all([
      sb.from("profiles").select("*"),
      sb.from("farmer_kyc_patta").select("*"),
      sb.from("farmer_lands").select("*"),
      sb.from("crop_listings").select("*"),
      sb.from("transporter_profiles").select("*"),
      sb.from("marketer_profiles").select("*"),
      sb.from("marketer_orders").select("*"),
      sb.from("transport_trips").select("*"),
      sb.from("govt_allowlist").select("*"),
      sb.from("km_rates").select("*"),
      sb.from("user_reports").select("*"),
      sb.from("sms_notifications").select("*"),
    ]);

    const patch: Partial<SevaBotState> = {};

    const profilesById = new Map<
      string,
      { full_name?: string; phone?: string }
    >();
    if (Array.isArray(profilesRes.data)) {
      for (const row of profilesRes.data) {
        profilesById.set(String(row.id), row);
      }
    }

    if (Array.isArray(farmerKycRes.data) && farmerKycRes.data.length > 0) {
      patch.farmers = farmerKycRes.data.map((row) => {
        const fid = String(row.farmer_id);
        const prof = profilesById.get(fid);
        return {
          id: fid,
          fullName:
            String(prof?.full_name || row.account_holder_name || "Farmer"),
          phone: String(prof?.phone || ""),
          aadhaarNumber: maskAadhaarNumber(String(row.aadhaar_masked)),
          aadhaarRefId: String(row.aadhaar_ref_id),
          panNumber: String(row.pan_number),
          bankAccountNumber: String(row.bank_account_number),
          accountHolderName: String(row.account_holder_name),
          bankName: String(row.bank_name),
          bankBranch: String(row.bank_branch),
          city: String(row.city),
          state: String(row.state),
          country: String(row.country || "India"),
          pattaDetails: String(row.patta_details),
          verificationStatus: row.verification_status as VerificationStatus,
          verifiedBadge: Boolean(row.verified_badge),
          rejectionReason: row.rejection_reason
            ? String(row.rejection_reason)
            : undefined,
          submittedAt: String(row.submitted_at),
        };
      });
    }

    if (Array.isArray(landsRes.data) && landsRes.data.length > 0) {
      patch.farmerLands = landsRes.data.map((row) => ({
        id: String(row.id),
        farmerId: String(row.farmer_id),
        totalAcres: Number(row.total_acres),
        cents: Number(row.cents),
        landInUse: Number(row.land_in_use),
        district: String(row.district),
        primaryCrops: Array.isArray(row.primary_crops)
          ? row.primary_crops.map(String)
          : [],
      }));
    }

    if (Array.isArray(listingsRes.data) && listingsRes.data.length > 0) {
      patch.cropListings = listingsRes.data.map((row) => ({
        id: String(row.id),
        farmerId: String(row.farmer_id),
        cropName: String(row.crop_name),
        availableQuantityKg: Number(row.available_quantity_kg),
        expectedPricePerKg: Number(row.expected_price_per_kg),
        district: String(row.district),
        transportAvailable: Boolean(row.transport_available),
        expiresAt: String(row.expires_at),
        isOfflineSaleLocked: Boolean(row.is_offline_sale_locked),
        lockedOrderId: row.locked_order_id
          ? String(row.locked_order_id)
          : undefined,
        isActive: Boolean(row.is_active),
      }));
    }

    if (
      Array.isArray(transportersRes.data) &&
      transportersRes.data.length > 0
    ) {
      patch.transporters = transportersRes.data.map((row) => {
        const uid = String(row.user_id);
        const prof = profilesById.get(uid);
        return {
          id: uid,
          fullName: String(prof?.full_name || "Transporter"),
          phone: String(prof?.phone || ""),
          drivingLicense: String(row.driving_license),
          vehicleRc: String(row.vehicle_rc),
          vehicleType: String(row.vehicle_type),
          vehicleCapacityKg: Number(row.vehicle_capacity_kg),
          insuranceNumber: String(row.insurance_number),
          bankOrUpi: String(row.bank_or_upi),
          isOnline: Boolean(row.is_online),
          verificationStatus: row.verification_status as VerificationStatus,
          verifiedBadge: Boolean(row.verified_badge),
          submittedAt: String(row.created_at),
        };
      });
    }

    if (Array.isArray(marketersRes.data) && marketersRes.data.length > 0) {
      patch.marketers = marketersRes.data.map((row) => {
        const uid = String(row.user_id);
        const prof = profilesById.get(uid);
        return {
          id: uid,
          businessName: String(row.business_name),
          buyerCategory: row.buyer_category as BuyerCategory,
          phone: String(prof?.phone || ""),
          aadhaarOrPan: maskAadhaarOrPan(String(row.aadhaar_or_pan_masked)),
          kycRefId: String(row.kyc_ref_id),
          deliveryAddress: String(row.delivery_address),
          gstOrTradeLicense: row.gst_or_trade_license
            ? String(row.gst_or_trade_license)
            : "",
          verificationStatus: row.verification_status as VerificationStatus,
          verifiedBadge: Boolean(row.verified_badge),
          submittedAt: String(row.created_at),
        };
      });
    }

    if (Array.isArray(ordersRes.data) && ordersRes.data.length > 0) {
      patch.marketerOrders = ordersRes.data.map((row) => ({
        id: String(row.id),
        marketerId: String(row.marketer_id),
        farmerId: String(row.farmer_id),
        cropListingId: String(row.crop_listing_id),
        cropName: String(row.crop_name),
        quantityKg: Number(row.quantity_kg),
        agreedPricePerKg: Number(row.agreed_price_per_kg),
        totalAmount: Number(row.total_amount),
        transportMode: row.transport_mode as MarketerOrder["transportMode"],
        status: row.status as MarketerOrderStatus,
        escrowStatus: (row.escrow_status ?? "not_funded") as EscrowStatus,
        transporterQualityChecked: Boolean(row.transporter_quality_checked),
        deliveryPhotoRef: row.delivery_photo_ref
          ? String(row.delivery_photo_ref)
          : undefined,
        buyerDeliveryVerified: Boolean(row.buyer_delivery_verified),
        escrowReleasedAt: row.escrow_released_at
          ? String(row.escrow_released_at)
          : undefined,
        penaltyAmount: Number(row.penalty_amount ?? 0),
        transporterPenaltyShare: Number(row.transporter_penalty_share ?? 0),
        adminPenaltyShare: Number(row.admin_penalty_share ?? 0),
        cancelledAt: row.cancelled_at ? String(row.cancelled_at) : undefined,
        createdAt: String(row.created_at),
      }));
    }

    if (Array.isArray(tripsRes.data) && tripsRes.data.length > 0) {
      patch.transportTrips = tripsRes.data.map((row) => ({
        id: String(row.id),
        orderId: row.order_id ? String(row.order_id) : undefined,
        poolId: row.pool_id ? String(row.pool_id) : undefined,
        farmerId: String(row.farmer_id),
        transporterId: row.transporter_id
          ? String(row.transporter_id)
          : undefined,
        pickupLocation: String(row.pickup_location),
        dropLocation: String(row.drop_location),
        cropName: String(row.crop_name),
        weightKg: Number(row.weight_kg),
        kmDistance: Number(row.km_distance),
        basePickupCharge: Number(row.base_pickup_charge ?? 0),
        fare: Number(row.fare),
        pickupOtp: String(row.pickup_otp),
        qualityCheckPassed: Boolean(row.quality_check_passed),
        deliveryPhotoRef: row.delivery_photo_ref
          ? String(row.delivery_photo_ref)
          : undefined,
        status: row.status as TripStatus,
        sosAlert: Boolean(row.sos_alert),
        sosTriggeredAt: row.sos_triggered_at
          ? String(row.sos_triggered_at)
          : undefined,
      }));
    }

    if (Array.isArray(govtRes.data) && govtRes.data.length > 0) {
      patch.govtAllowlist = govtRes.data.map((row) => ({
        id: String(row.id),
        email: String(row.email),
        officialName: String(row.official_name),
        designation: String(row.designation),
        district: String(row.district || "Tamil Nadu"),
        securityPin: String(row.pin_hash),
        failedAttempts: Number(row.failed_attempts ?? 0),
        lockedUntil: row.locked_until ? String(row.locked_until) : null,
        trustedDeviceIds: Array.isArray(row.trusted_device_ids)
          ? row.trusted_device_ids.map(String)
          : [],
      }));
    }

    if (Array.isArray(ratesRes.data) && ratesRes.data.length > 0) {
      patch.kmRates = ratesRes.data.map((row) => ({
        id: String(row.id),
        vehicleType: String(row.vehicle_type),
        capacityLabel: String(row.capacity_label),
        baseFare: Number(row.base_pickup_charge),
        ratePerKm: Number(row.rate_per_km),
      }));
    }

    if (Array.isArray(reportsRes.data) && reportsRes.data.length > 0) {
      patch.userReports = reportsRes.data.map((row) => ({
        id: String(row.id),
        reporterRole: row.reporter_role as UserReport["reporterRole"],
        reporterName: String(row.reporter_email || row.reporter_role || "User"),
        reporterPhone: String(row.reporter_phone || ""),
        reporterEmail: String(row.reporter_email || ""),
        title: String(row.title),
        description: String(row.description),
        status: (row.status === "resolved" ? "resolved" : "open") as
          | "open"
          | "resolved",
        createdAt: String(row.created_at),
      }));
    }

    if (Array.isArray(smsRes.data) && smsRes.data.length > 0) {
      patch.smsNotifications = smsRes.data.map((row) => ({
        id: String(row.id),
        recipientRole: row.recipient_role as SmsNotification["recipientRole"],
        recipientPhone: String(row.recipient_phone),
        recipientName: "Marketer",
        orderId: row.order_id ? String(row.order_id) : undefined,
        message: String(row.message),
        createdAt: String(row.sent_at),
      }));
    }

    return Object.keys(patch).length > 0 ? { ...current, ...patch } : null;
  } catch {
    return null;
  }
}
