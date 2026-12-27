import { maskAadhaarNumber, maskAadhaarOrPan } from "@/lib/compliance";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  AdminAccount,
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
import { toStableUuid } from "@/lib/uuid";

export { toStableUuid };

export type SyncResult<T = unknown> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

type SyncErrorListener = (message: string) => void;
let syncErrorListener: SyncErrorListener | null = null;

export function setSupabaseSyncErrorListener(
  listener: SyncErrorListener | null
): void {
  syncErrorListener = listener;
}

function reportSyncError(context: string, err: unknown): string {
  const message =
    err instanceof Error
      ? err.message
      : typeof err === "object" &&
        err !== null &&
        "message" in err &&
        typeof (err as { message?: unknown }).message === "string"
      ? (err as { message: string }).message
      : String(err || "Unknown database error");
  const full = `${context}: ${message}`;
  console.error(`[SevaBot SupabaseSync] ${full}`);
  syncErrorListener?.(full);
  return full;
}

async function safeExec<T = unknown>(
  context: string,
  fn: () => PromiseLike<{ data?: T | null; error?: { message: string } | null } | unknown>,
  options?: { invalidateCache?: boolean; silent?: boolean }
): Promise<SyncResult<T>> {
  try {
    const res = (await fn()) as
      | { data?: T | null; error?: { message: string } | null }
      | undefined;
    if (res && typeof res === "object" && "error" in res && res.error) {
      if (options?.silent) {
        console.warn(`[SevaBot SupabaseSync] ${context}: ${res.error.message}`);
        return { ok: false, error: `${context}: ${res.error.message}` };
      }
      const errorMsg = reportSyncError(context, res.error);
      return { ok: false, error: errorMsg };
    }
    if (options?.invalidateCache !== false) {
      invalidateSupabaseSnapshotCache();
    }
    return {
      ok: true,
      data:
        res && typeof res === "object" && "data" in res
          ? (res.data ?? undefined)
          : undefined,
    };
  } catch (err) {
    if (options?.silent) {
      console.warn(`[SevaBot SupabaseSync] ${context}:`, err);
      return { ok: false, error: `${context}: ${String(err)}` };
    }
    const errorMsg = reportSyncError(context, err);
    return { ok: false, error: errorMsg };
  }
}

async function getSessionTokenAndUser(forceRefresh = false) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  let session = data.session;
  const expiresAtMs = session?.expires_at ? session.expires_at * 1000 : 0;
  const isExpiringSoon = !expiresAtMs || expiresAtMs - Date.now() < 60_000;

  if (forceRefresh || (session && isExpiringSoon)) {
    const { data: refreshed, error } = await sb.auth.refreshSession();
    if (!error && refreshed.session) {
      session = refreshed.session;
    }
  }

  if (!session?.user || !session.access_token) return null;
  return {
    sb,
    user: session.user,
    accessToken: session.access_token,
  };
}

async function adminApiRequest<T = unknown>(
  context: string,
  url: string,
  init: RequestInit
): Promise<SyncResult<T>> {
  let auth = await getSessionTokenAndUser(false);
  if (!auth) {
    auth = await getSessionTokenAndUser(true);
  }
  if (!auth) {
    const msg = reportSyncError(
      context,
      "HTTP 401 — Missing Supabase session. Please sign in to /admin again."
    );
    return { ok: false, error: msg };
  }

  const sendOnce = async (token: string) =>
    fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(init.headers ?? {}),
      },
    });

  try {
    let res = await sendOnce(auth.accessToken);
    if (res.status === 401) {
      const refreshed = await getSessionTokenAndUser(true);
      if (refreshed) {
        res = await sendOnce(refreshed.accessToken);
      }
    }
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      data?: T;
    };
    if (!res.ok || json.ok === false) {
      const reason =
        json.error || res.statusText || "Server rejected admin request";
      const msg = reportSyncError(context, `HTTP ${res.status} — ${reason}`);
      return { ok: false, error: msg };
    }
    invalidateSupabaseSnapshotCache();
    return { ok: true, data: json.data };
  } catch (err) {
    const msg = reportSyncError(context, err);
    return { ok: false, error: msg };
  }
}

export async function getAuthenticatedSupabaseUid(): Promise<string | null> {
  const auth = await getSessionTokenAndUser();
  return auth?.user.id ?? null;
}

export async function fetchOwnSupabaseProfileRole(): Promise<{
  id: string;
  role: SupabaseSnapshotRole;
  email?: string;
} | null> {
  const auth = await getSessionTokenAndUser();
  if (!auth) return null;
  const { sb, user } = auth;
  const { data, error } = await sb
    .from("profiles")
    .select("id, role, email")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  if (error || !data) return null;
  const r = data.role;
  if (
    r !== "farmer" &&
    r !== "transporter" &&
    r !== "marketer" &&
    r !== "government" &&
    r !== "admin"
  ) {
    return null;
  }
  return {
    id: String(data.id),
    role: r,
    email: data.email ? String(data.email) : user.email ?? undefined,
  };
}

export type PinSessionCheckResult<T> =
  | { status: "valid"; data: T }
  | { status: "unauthorized" }
  | { status: "error" };

export async function verifyAdminPinSession(): Promise<
  PinSessionCheckResult<AdminAccount>
> {
  const auth = await getSessionTokenAndUser();
  if (!auth) return { status: "unauthorized" };
  try {
    const res = await fetch("/api/auth/admin", {
      method: "GET",
      headers: { Authorization: `Bearer ${auth.accessToken}` },
      credentials: "same-origin",
    });
    if (res.status === 401 || res.status === 403) {
      return { status: "unauthorized" };
    }
    if (!res.ok) return { status: "error" };
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: AdminAccount;
    };
    return json.ok && json.data
      ? { status: "valid", data: json.data }
      : { status: "error" };
  } catch {
    return { status: "error" };
  }
}

export async function verifyGovtPinSession(): Promise<
  PinSessionCheckResult<GovtOfficial>
> {
  const auth = await getSessionTokenAndUser();
  if (!auth) return { status: "unauthorized" };
  try {
    const res = await fetch("/api/auth/government", {
      method: "GET",
      headers: { Authorization: `Bearer ${auth.accessToken}` },
      credentials: "same-origin",
    });
    if (res.status === 401 || res.status === 403) {
      return { status: "unauthorized" };
    }
    if (!res.ok) return { status: "error" };
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: GovtOfficial;
    };
    return json.ok && json.data
      ? { status: "valid", data: json.data }
      : { status: "error" };
  } catch {
    return { status: "error" };
  }
}

export async function clearPinSessionCookieClient(
  role: "admin" | "government"
): Promise<void> {
  const endpoint =
    role === "admin" ? "/api/auth/admin" : "/api/auth/government";
  try {
    await fetch(endpoint, {
      method: "DELETE",
      credentials: "same-origin",
      keepalive: true,
    });
  } catch {
    // Best-effort cookie clear on logout.
  }
}

export type SupabaseSnapshotRole =
  | "farmer"
  | "transporter"
  | "marketer"
  | "government"
  | "admin";

const SNAPSHOT_STALE_MS = 15_000;
let lastSnapshotKey: string | null = null;
let lastSnapshotAt = 0;
let lastSnapshotPatch: Partial<SevaBotState> | null = null;
let inFlightSnapshotKey: string | null = null;
let inFlightSnapshotPromise: Promise<Partial<SevaBotState> | null> | null =
  null;

export function invalidateSupabaseSnapshotCache(): void {
  lastSnapshotKey = null;
  lastSnapshotAt = 0;
  lastSnapshotPatch = null;
}

const PROFILES_COLS =
  "id, auth_user_id, role, full_name, phone, email, verification_status, verified_badge";
const FARMER_KYC_COLS =
  "farmer_id, aadhaar_masked, aadhaar_ref_id, pan_number, bank_account_number, account_holder_name, bank_name, bank_branch, city, state, country, patta_details, verification_status, verified_badge, rejection_reason, submitted_at";
const FARMER_LANDS_COLS =
  "id, farmer_id, total_acres, cents, land_in_use, district, primary_crops";
const CROP_LISTINGS_COLS =
  "id, farmer_id, crop_name, available_quantity_kg, expected_price_per_kg, district, transport_available, expires_at, is_offline_sale_locked, locked_order_id, is_active";
const TRANSPORTER_COLS =
  "user_id, driving_license, vehicle_rc, vehicle_type, vehicle_capacity_kg, insurance_number, bank_or_upi, is_online, verification_status, verified_badge, created_at";
const MARKETER_COLS =
  "user_id, business_name, buyer_category, aadhaar_or_pan_masked, kyc_ref_id, delivery_address, gst_or_trade_license, verification_status, verified_badge, created_at";
const ORDERS_COLS =
  "id, marketer_id, farmer_id, crop_listing_id, crop_name, quantity_kg, agreed_price_per_kg, total_amount, transport_mode, status, escrow_status, transporter_quality_checked, delivery_photo_ref, buyer_delivery_verified, escrow_released_at, penalty_amount, transporter_penalty_share, admin_penalty_share, cancelled_at, created_at";
const TRIPS_COLS =
  "id, order_id, pool_id, farmer_id, transporter_id, pickup_location, drop_location, crop_name, weight_kg, km_distance, base_pickup_charge, fare, pickup_otp, quality_check_passed, delivery_photo_ref, status, sos_alert, sos_triggered_at";
const GOVT_ALLOWLIST_COLS =
  "id, email, official_name, designation, district, failed_attempts, locked_until, trusted_device_ids";
const KM_RATES_COLS =
  "id, vehicle_type, capacity_label, base_pickup_charge, rate_per_km";
const USER_REPORTS_COLS =
  "id, reporter_id, reporter_role, reporter_phone, reporter_email, title, description, status, created_at";
const SMS_COLS =
  "id, recipient_role, recipient_phone, order_id, message, sent_at";

function getSettledData<T>(
  result: PromiseSettledResult<{ data: T | null; error: unknown }> | null
): T | null {
  if (!result || result.status !== "fulfilled") return null;
  if (result.value.error) return null;
  return result.value.data;
}

/**
 * Queries authenticated user's own profile & role record ONLY after auth.uid() exists.
 */
export async function fetchAuthenticatedUserRecord(
  role: "farmer" | "transporter" | "marketer"
): Promise<
  | { kind: "farmer"; data: FarmerAccount }
  | { kind: "transporter"; data: TransporterAccount }
  | { kind: "marketer"; data: MarketerAccount }
  | null
> {
  const auth = await getSessionTokenAndUser();
  if (!auth) return null;
  const { sb, user } = auth;

  const { data: profile } = await sb
    .from("profiles")
    .select(PROFILES_COLS)
    .eq("auth_user_id", user.id)
    .eq("role", role)
    .maybeSingle();

  if (!profile) return null;

  if (role === "farmer") {
    const { data: kyc } = await sb
      .from("farmer_kyc_patta")
      .select(FARMER_KYC_COLS)
      .eq("farmer_id", profile.id)
      .maybeSingle();
    if (!kyc) return null;
    return {
      kind: "farmer",
      data: {
        id: String(profile.id),
        fullName: String(profile.full_name || kyc.account_holder_name || "Farmer"),
        phone: String(profile.phone || ""),
        email: profile.email ? String(profile.email) : user.email ?? undefined,
        aadhaarNumber: maskAadhaarNumber(String(kyc.aadhaar_masked)),
        aadhaarRefId: String(kyc.aadhaar_ref_id),
        panNumber: String(kyc.pan_number),
        bankAccountNumber: String(kyc.bank_account_number),
        accountHolderName: String(kyc.account_holder_name),
        bankName: String(kyc.bank_name),
        bankBranch: String(kyc.bank_branch),
        city: String(kyc.city),
        state: String(kyc.state),
        country: String(kyc.country || "India"),
        pattaDetails: String(kyc.patta_details),
        verificationStatus: profile.verification_status as VerificationStatus,
        verifiedBadge: Boolean(profile.verified_badge),
        rejectionReason: kyc.rejection_reason
          ? String(kyc.rejection_reason)
          : undefined,
        submittedAt: String(kyc.submitted_at),
      },
    };
  }

  if (role === "transporter") {
    const { data: tr } = await sb
      .from("transporter_profiles")
      .select(TRANSPORTER_COLS)
      .eq("user_id", profile.id)
      .maybeSingle();
    if (!tr) return null;
    return {
      kind: "transporter",
      data: {
        id: String(profile.id),
        fullName: String(profile.full_name || "Transporter"),
        phone: String(profile.phone || ""),
        email: profile.email ? String(profile.email) : user.email ?? undefined,
        drivingLicense: String(tr.driving_license),
        vehicleRc: String(tr.vehicle_rc),
        vehicleType: String(tr.vehicle_type),
        vehicleCapacityKg: Number(tr.vehicle_capacity_kg),
        insuranceNumber: String(tr.insurance_number),
        bankOrUpi: String(tr.bank_or_upi),
        isOnline: Boolean(tr.is_online),
        verificationStatus: profile.verification_status as VerificationStatus,
        verifiedBadge: Boolean(profile.verified_badge),
        submittedAt: String(tr.created_at),
      },
    };
  }

  const { data: mk } = await sb
    .from("marketer_profiles")
    .select(MARKETER_COLS)
    .eq("user_id", profile.id)
    .maybeSingle();
  if (!mk) return null;
  return {
    kind: "marketer",
    data: {
      id: String(profile.id),
      businessName: String(mk.business_name),
      buyerCategory: mk.buyer_category as BuyerCategory,
      phone: String(profile.phone || ""),
      email: profile.email ? String(profile.email) : user.email ?? undefined,
      aadhaarOrPan: maskAadhaarOrPan(String(mk.aadhaar_or_pan_masked)),
      kycRefId: String(mk.kyc_ref_id),
      deliveryAddress: String(mk.delivery_address),
      gstOrTradeLicense: mk.gst_or_trade_license
        ? String(mk.gst_or_trade_license)
        : "",
      verificationStatus: profile.verification_status as VerificationStatus,
      verifiedBadge: Boolean(profile.verified_badge),
      submittedAt: String(mk.created_at),
    },
  };
}

export async function syncFarmerRegistrationToSupabase(farmer: FarmerAccount) {
  const auth = await getSessionTokenAndUser();
  if (!auth) return { ok: false, error: "Not authenticated" } as SyncResult;
  const { sb, user } = auth;
  const farmerUuid = toStableUuid(farmer.id);

  return safeExec("Save farmer registration", async () => {
    const profRes = await sb.from("profiles").upsert({
      id: farmerUuid,
      auth_user_id: user.id,
      role: "farmer",
      full_name: farmer.fullName,
      phone: farmer.phone,
      email: farmer.email?.trim().toLowerCase() || user.email?.trim().toLowerCase() || null,
      verification_status: "pending",
      verified_badge: false,
    });
    if (profRes.error) return profRes;
    return sb.from("farmer_kyc_patta").upsert(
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
        verification_status: "pending",
        verified_badge: false,
        submitted_at: farmer.submittedAt,
        rejection_reason: null,
      },
      { onConflict: "farmer_id" }
    );
  });
}

export async function syncFarmerLandToSupabase(land: FarmerLand) {
  const auth = await getSessionTokenAndUser();
  if (!auth) return { ok: false, error: "Not authenticated" } as SyncResult;
  const { sb } = auth;
  return safeExec("Save farmer land", () =>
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
  const auth = await getSessionTokenAndUser();
  if (!auth) return { ok: false, error: "Not authenticated" } as SyncResult;
  const { sb, user } = auth;
  const userUuid = toStableUuid(tr.id);

  return safeExec("Save transporter registration", async () => {
    const profRes = await sb.from("profiles").upsert({
      id: userUuid,
      auth_user_id: user.id,
      role: "transporter",
      full_name: tr.fullName,
      phone: tr.phone,
      email: tr.email?.trim().toLowerCase() || user.email?.trim().toLowerCase() || null,
      verification_status: tr.verificationStatus,
      verified_badge: tr.verifiedBadge,
    });
    if (profRes.error) return profRes;
    return sb.from("transporter_profiles").upsert(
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
  const auth = await getSessionTokenAndUser();
  if (!auth) return { ok: false, error: "Not authenticated" } as SyncResult;
  const { sb, user } = auth;
  const userUuid = toStableUuid(mk.id);

  return safeExec("Save marketer registration", async () => {
    const profRes = await sb.from("profiles").upsert({
      id: userUuid,
      auth_user_id: user.id,
      role: "marketer",
      full_name: mk.businessName,
      phone: mk.phone,
      email: mk.email?.trim().toLowerCase() || user.email?.trim().toLowerCase() || null,
      verification_status: mk.verificationStatus,
      verified_badge: mk.verifiedBadge,
    });
    if (profRes.error) return profRes;
    return sb.from("marketer_profiles").upsert(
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
): Promise<
  SyncResult<{
    id: string;
    role: "farmer" | "transporter" | "marketer";
    verificationStatus: VerificationStatus;
    verifiedBadge: boolean;
    rejectionReason?: string;
  }>
> {
  return adminApiRequest("Verification update", "/api/admin/verifications", {
    method: "POST",
    body: JSON.stringify({ role, id, status, rejectionReason }),
  });
}

export async function syncGovtOfficialToSupabase(
  gov: GovtOfficial
): Promise<SyncResult<GovtOfficial>> {
  return adminApiRequest<GovtOfficial>(
    "Government allowlist save",
    "/api/admin/govt",
    {
      method: "POST",
      body: JSON.stringify({
        id: gov.id,
        email: gov.email.trim().toLowerCase(),
        officialName: gov.officialName,
        designation: gov.designation,
        district: gov.district,
        securityPin: gov.securityPin,
      }),
    }
  );
}

export async function deleteGovtOfficialInSupabase(
  id: string
): Promise<SyncResult<{ id: string }>> {
  return adminApiRequest<{ id: string }>(
    "Government allowlist delete",
    `/api/admin/govt?id=${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

export async function provisionAccountViaAdminApi(payload: {
  role: "government" | "farmer" | "transporter" | "marketer";
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  designation?: string;
  district?: string;
  securityPin?: string;
}): Promise<
  SyncResult<{
    id: string;
    role: string;
    email: string;
    fullName: string;
    phone: string;
    verificationStatus: VerificationStatus;
    verifiedBadge: boolean;
  }>
> {
  return adminApiRequest("Admin account provisioning", "/api/admin/accounts", {
    method: "POST",
    body: JSON.stringify({
      ...payload,
      email: payload.email.trim().toLowerCase(),
    }),
  });
}

export async function syncKmRateToSupabase(
  rate: KmRate
): Promise<SyncResult<KmRate>> {
  return adminApiRequest<KmRate>("KM rate update", "/api/admin/rates", {
    method: "POST",
    body: JSON.stringify({
      id: rate.id,
      vehicleType: rate.vehicleType,
      capacityLabel: rate.capacityLabel,
      baseFare: rate.baseFare,
      ratePerKm: rate.ratePerKm,
    }),
  });
}

export async function clearTripSosViaAdminApi(
  tripId: string
): Promise<SyncResult> {
  return adminApiRequest("Clear SOS alert", "/api/admin/reports", {
    method: "POST",
    body: JSON.stringify({ action: "clear_sos", id: tripId }),
  });
}

export async function syncCropListingToSupabase(crop: CropListing) {
  const auth = await getSessionTokenAndUser();
  if (!auth) return { ok: false, error: "Not authenticated" } as SyncResult;
  const { sb } = auth;
  return safeExec("Save crop listing", () =>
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

export async function syncOrderCropListingLockViaServer(payload: {
  listingId: string;
  orderId: string;
  isOfflineSaleLocked: boolean;
  availableQuantityKg?: number;
}) {
  const auth = await getSessionTokenAndUser();
  if (!auth) return { ok: false, error: "Not authenticated" } as SyncResult;
  return safeExec("Sync order listing lock", async () => {
    const res = await fetch("/api/orders/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${auth.accessToken}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      return { error: { message: json.error || `HTTP ${res.status}` } };
    }
    return { data: true, error: null };
  });
}

export async function deleteCropListingInSupabase(listingId: string) {
  const auth = await getSessionTokenAndUser();
  if (!auth) return { ok: false, error: "Not authenticated" } as SyncResult;
  const { sb } = auth;
  return safeExec("Delete crop listing", () =>
    sb.from("crop_listings").delete().eq("id", toStableUuid(listingId))
  );
}

export async function purgeExpiredListingsInSupabase(ownerUid?: string) {
  const auth = await getSessionTokenAndUser();
  if (!auth || !ownerUid) return;
  const { sb } = auth;
  const cutoffIso = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  await safeExec(
    "Purge expired listings",
    () =>
      sb
        .from("crop_listings")
        .delete()
        .eq("farmer_id", ownerUid)
        .lte("expires_at", cutoffIso)
        .eq("is_offline_sale_locked", false),
    { invalidateCache: false, silent: true }
  );
}

export async function syncMarketerOrderToSupabase(order: MarketerOrder) {
  const auth = await getSessionTokenAndUser();
  if (!auth) return { ok: false, error: "Not authenticated" } as SyncResult;
  const { sb } = auth;
  return safeExec("Save marketer order", () =>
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
  const auth = await getSessionTokenAndUser();
  if (!auth) return { ok: false, error: "Not authenticated" } as SyncResult;
  const { sb } = auth;
  return safeExec("Save transport trip", () =>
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

/**
 * Sends SMS notifications exclusively through server-side POST /api/sms
 * (using SUPABASE_SERVICE_ROLE_KEY), never writing to `sms_notifications` from the browser.
 */
export async function syncSmsNotificationToSupabase(sms: SmsNotification) {
  const auth = await getSessionTokenAndUser();
  if (!auth) return;
  await safeExec("Send SMS notification", async () => {
    const res = await fetch("/api/sms", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${auth.accessToken}`,
      },
      body: JSON.stringify(sms),
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      return { error: { message: json.error || `HTTP ${res.status}` } };
    }
    return { data: true, error: null };
  });
}

export async function syncUserReportToSupabase(rep: UserReport) {
  const auth = await getSessionTokenAndUser();
  if (!auth) return;
  const { sb, user } = auth;
  await safeExec("Submit report", () =>
    sb.from("user_reports").upsert({
      id: toStableUuid(rep.id),
      reporter_id: rep.reporterId ? toStableUuid(rep.reporterId) : user.id,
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

export async function resolveUserReportInSupabase(
  id: string
): Promise<SyncResult> {
  return adminApiRequest("Resolve report", "/api/admin/reports", {
    method: "POST",
    body: JSON.stringify({ action: "resolve_report", id }),
  });
}

function inferSessionRole(current: SevaBotState): SupabaseSnapshotRole | null {
  if (current.sessions.adminId) return "admin";
  if (current.sessions.govtEmail) return "government";
  if (current.sessions.farmerId) return "farmer";
  if (current.sessions.transporterId) return "transporter";
  if (current.sessions.marketerId) return "marketer";
  return null;
}

/**
 * Fetches live records ONLY for authenticated sessions (never as `anon`),
 * respecting production_rls.sql scoping across all 12 tables.
 * Uses parallel `Promise.allSettled`, explicit column lists, role-scoped queries,
 * non-blocking expired listing cleanup, and a short in-memory dedupe/stale window.
 */
export async function fetchLiveSupabaseSnapshot(
  current: SevaBotState,
  options?: { role?: SupabaseSnapshotRole; force?: boolean }
): Promise<Partial<SevaBotState> | null> {
  const auth = await getSessionTokenAndUser();
  if (!auth) return null;
  const { sb, user } = auth;

  const requestedRole = options?.role ?? inferSessionRole(current) ?? "unknown";
  const cacheKey = `${user.id}:${requestedRole}`;
  const now = Date.now();

  if (
    !options?.force &&
    lastSnapshotKey === cacheKey &&
    lastSnapshotPatch &&
    now - lastSnapshotAt < SNAPSHOT_STALE_MS
  ) {
    return { ...current, ...lastSnapshotPatch };
  }

  if (
    !options?.force &&
    inFlightSnapshotKey === cacheKey &&
    inFlightSnapshotPromise
  ) {
    const patch = await inFlightSnapshotPromise;
    return patch ? { ...current, ...patch } : null;
  }

  const runFetch = async (): Promise<Partial<SevaBotState> | null> => {
    try {
      let activeRole: SupabaseSnapshotRole | null =
        options?.role ?? inferSessionRole(current);

      if (!activeRole) {
        const { data: ownProfile } = await sb
          .from("profiles")
          .select("role")
          .eq("auth_user_id", user.id)
          .maybeSingle();
        const r = ownProfile?.role;
        if (
          r === "farmer" ||
          r === "transporter" ||
          r === "marketer" ||
          r === "government" ||
          r === "admin"
        ) {
          activeRole = r;
        }
      }

      if (!activeRole) {
        return null;
      }

      // Trigger expired listing purge in the background only for farmers (never blocks /admin).
      if (activeRole === "farmer") {
        void purgeExpiredListingsInSupabase(user.id);
      }

      const wantFarmerKyc = activeRole === "farmer" || activeRole === "admin";
      const wantLands =
        activeRole === "farmer" ||
        activeRole === "government" ||
        activeRole === "admin";
      const wantListings =
        activeRole === "farmer" ||
        activeRole === "marketer" ||
        activeRole === "government" ||
        activeRole === "admin";
      const wantTransporters =
        activeRole === "transporter" || activeRole === "admin";
      const wantMarketers =
        activeRole === "marketer" || activeRole === "admin";
      const wantOrders = true;
      const wantTrips =
        activeRole === "farmer" ||
        activeRole === "transporter" ||
        activeRole === "marketer" ||
        activeRole === "admin";
      const wantGovt = activeRole === "government" || activeRole === "admin";
      const wantRates =
        activeRole === "farmer" ||
        activeRole === "transporter" ||
        activeRole === "marketer" ||
        activeRole === "admin";
      const wantReports = true;
      const wantSms =
        activeRole === "farmer" ||
        activeRole === "marketer" ||
        activeRole === "admin";

      const nowIso = new Date().toISOString();

      const wantVerifiedDir =
        !wantFarmerKyc &&
        (activeRole === "marketer" ||
          activeRole === "government" ||
          activeRole === "transporter");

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
        verifiedDirRes,
      ] = await Promise.allSettled([
        sb.from("profiles").select(PROFILES_COLS),
        wantFarmerKyc
          ? sb.from("farmer_kyc_patta").select(FARMER_KYC_COLS)
          : Promise.resolve({ data: null, error: null }),
        wantLands
          ? sb.from("farmer_lands").select(FARMER_LANDS_COLS)
          : Promise.resolve({ data: null, error: null }),
        wantListings
          ? sb
              .from("crop_listings")
              .select(CROP_LISTINGS_COLS)
              .gt("expires_at", nowIso)
          : Promise.resolve({ data: null, error: null }),
        wantTransporters
          ? sb.from("transporter_profiles").select(TRANSPORTER_COLS)
          : Promise.resolve({ data: null, error: null }),
        wantMarketers
          ? sb.from("marketer_profiles").select(MARKETER_COLS)
          : Promise.resolve({ data: null, error: null }),
        wantOrders
          ? sb.from("marketer_orders").select(ORDERS_COLS)
          : Promise.resolve({ data: null, error: null }),
        wantTrips
          ? sb.from("transport_trips").select(TRIPS_COLS)
          : Promise.resolve({ data: null, error: null }),
        wantGovt
          ? sb.from("govt_allowlist").select(GOVT_ALLOWLIST_COLS)
          : Promise.resolve({ data: null, error: null }),
        wantRates
          ? sb.from("km_rates").select(KM_RATES_COLS)
          : Promise.resolve({ data: null, error: null }),
        wantReports
          ? sb.from("user_reports").select(USER_REPORTS_COLS)
          : Promise.resolve({ data: null, error: null }),
        wantSms
          ? sb.from("sms_notifications").select(SMS_COLS)
          : Promise.resolve({ data: null, error: null }),
        wantVerifiedDir
          ? sb.rpc("list_verified_farmers_directory")
          : Promise.resolve({ data: null, error: null }),
      ]);

      const patch: Partial<SevaBotState> = {};

      const profilesData = getSettledData(profilesRes);
      const profilesById = new Map<
        string,
        { full_name?: string; phone?: string; email?: string }
      >();
      if (Array.isArray(profilesData)) {
        for (const row of profilesData) {
          profilesById.set(String(row.id), row);
        }
      }

      const verifiedDirData = wantVerifiedDir
        ? getSettledData(verifiedDirRes)
        : null;
      if (Array.isArray(verifiedDirData)) {
        patch.farmers = verifiedDirData.map(
          (row: { id: string; full_name?: string; city?: string; verified_badge?: boolean }) => ({
            id: String(row.id),
            fullName: String(row.full_name || "Verified Farmer"),
            phone: "",
            aadhaarNumber: "XXXX-XXXX-0000",
            aadhaarRefId: "",
            panNumber: "",
            bankAccountNumber: "",
            accountHolderName: String(row.full_name || "Verified Farmer"),
            bankName: "",
            bankBranch: "",
            city: String(row.city || "Tamil Nadu"),
            state: "Tamil Nadu",
            country: "India",
            pattaDetails: "",
            verificationStatus: "verified" as VerificationStatus,
            verifiedBadge: Boolean(row.verified_badge ?? true),
            submittedAt: nowIso,
          })
        );
      }

      const farmerKycData = wantFarmerKyc ? getSettledData(farmerKycRes) : null;
      if (Array.isArray(farmerKycData)) {
        patch.farmers = farmerKycData.map((row) => {
          const fid = String(row.farmer_id);
          const prof = profilesById.get(fid);
          return {
            id: fid,
            fullName: String(
              prof?.full_name || row.account_holder_name || "Farmer"
            ),
            phone: String(prof?.phone || ""),
            email: prof?.email ? String(prof.email) : undefined,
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

      const landsData = wantLands ? getSettledData(landsRes) : null;
      if (Array.isArray(landsData)) {
        patch.farmerLands = landsData.map((row) => ({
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

      const listingsData = wantListings ? getSettledData(listingsRes) : null;
      if (Array.isArray(listingsData)) {
        patch.cropListings = listingsData.map((row) => ({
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

      const transportersData = wantTransporters
        ? getSettledData(transportersRes)
        : null;
      if (Array.isArray(transportersData)) {
        patch.transporters = transportersData.map((row) => {
          const uid = String(row.user_id);
          const prof = profilesById.get(uid);
          return {
            id: uid,
            fullName: String(prof?.full_name || "Transporter"),
            phone: String(prof?.phone || ""),
            email: prof?.email ? String(prof.email) : undefined,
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

      const marketersData = wantMarketers
        ? getSettledData(marketersRes)
        : null;
      if (Array.isArray(marketersData)) {
        patch.marketers = marketersData.map((row) => {
          const uid = String(row.user_id);
          const prof = profilesById.get(uid);
          return {
            id: uid,
            businessName: String(row.business_name),
            buyerCategory: row.buyer_category as BuyerCategory,
            phone: String(prof?.phone || ""),
            email: prof?.email ? String(prof.email) : undefined,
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

      const ordersData = wantOrders ? getSettledData(ordersRes) : null;
      if (Array.isArray(ordersData)) {
        patch.marketerOrders = ordersData.map((row) => ({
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

      const tripsData = wantTrips ? getSettledData(tripsRes) : null;
      if (Array.isArray(tripsData)) {
        patch.transportTrips = tripsData.map((row) => ({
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

      const govtData = wantGovt ? getSettledData(govtRes) : null;
      if (Array.isArray(govtData)) {
        patch.govtAllowlist = govtData.map((row) => ({
          id: String(row.id),
          email: String(row.email),
          officialName: String(row.official_name),
          designation: String(row.designation),
          district: String(row.district || "Tamil Nadu"),
          securityPin: "",
          failedAttempts: Number(row.failed_attempts ?? 0),
          lockedUntil: row.locked_until ? String(row.locked_until) : null,
          trustedDeviceIds: Array.isArray(row.trusted_device_ids)
            ? row.trusted_device_ids.map(String)
            : [],
        }));
      }

      const ratesData = wantRates ? getSettledData(ratesRes) : null;
      if (Array.isArray(ratesData) && ratesData.length > 0) {
        patch.kmRates = ratesData.map((row) => ({
          id: String(row.id),
          vehicleType: String(row.vehicle_type),
          capacityLabel: String(row.capacity_label),
          baseFare: Number(row.base_pickup_charge),
          ratePerKm: Number(row.rate_per_km),
        }));
      }

      const reportsData = wantReports ? getSettledData(reportsRes) : null;
      if (Array.isArray(reportsData)) {
        patch.userReports = reportsData.map((row) => ({
          id: String(row.id),
          reporterId: row.reporter_id ? String(row.reporter_id) : undefined,
          reporterRole: row.reporter_role as UserReport["reporterRole"],
          reporterName: String(
            row.reporter_email || row.reporter_role || "User"
          ),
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

      const smsData = wantSms ? getSettledData(smsRes) : null;
      if (Array.isArray(smsData)) {
        patch.smsNotifications = smsData.map((row) => ({
          id: String(row.id),
          recipientRole: row.recipient_role as SmsNotification["recipientRole"],
          recipientPhone: String(row.recipient_phone),
          recipientName: "Marketer",
          orderId: row.order_id ? String(row.order_id) : undefined,
          message: String(row.message),
          createdAt: String(row.sent_at),
        }));
      }

      if (Object.keys(patch).length > 0) {
        lastSnapshotKey = cacheKey;
        lastSnapshotAt = Date.now();
        lastSnapshotPatch = patch;
        return patch;
      }
      return null;
    } catch (err) {
      console.error("[SevaBot SupabaseSync] fetchLiveSupabaseSnapshot error:", err);
      return null;
    } finally {
      if (inFlightSnapshotKey === cacheKey) {
        inFlightSnapshotKey = null;
        inFlightSnapshotPromise = null;
      }
    }
  };

  inFlightSnapshotKey = cacheKey;
  inFlightSnapshotPromise = runFetch();
  const patch = await inFlightSnapshotPromise;
  return patch ? { ...current, ...patch } : null;
}
