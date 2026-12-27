"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  createVerificationRefId,
  maskAadhaarNumber,
  maskAadhaarOrPan,
} from "@/lib/compliance";
import {
  DEMO_OTP,
  EMPTY_PRODUCTION_STATE,
  SEED_STATE,
} from "@/lib/seedData";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  clearPinSessionCookieClient,
  clearTripSosViaAdminApi,
  deleteCropListingInSupabase,
  deleteGovtOfficialInSupabase,
  fetchAuthenticatedUserRecord,
  fetchLiveSupabaseSnapshot,
  fetchOwnSupabaseProfileRole,
  getAuthenticatedSupabaseUid,
  invalidateSupabaseSnapshotCache,
  provisionAccountViaAdminApi,
  resolveUserReportInSupabase,
  setSupabaseSyncErrorListener,
  syncCropListingToSupabase,
  syncFarmerLandToSupabase,
  syncFarmerRegistrationToSupabase,
  syncGovtOfficialToSupabase,
  syncKmRateToSupabase,
  syncMarketerOrderToSupabase,
  syncMarketerToSupabase,
  syncOrderCropListingLockViaServer,
  syncSmsNotificationToSupabase,
  syncTransporterToSupabase,
  syncTransportTripToSupabase,
  syncUserReportToSupabase,
  syncVerificationToSupabase,
  verifyAdminPinSession,
  verifyGovtPinSession,
  type SupabaseSnapshotRole,
} from "@/lib/supabaseSync";
import type {
  AdminAccount,
  BuyerCategory,
  CropListing,
  FarmerAccount,
  FarmerAiSubscription,
  FarmerLand,
  GovtOfficial,
  MarketerAccount,
  MarketerOrder,
  OnlinePaymentLog,
  SevaBotState,
  SmsNotification,
  TransporterAccount,
  TransportTrip,
  UserReport,
  VerificationStatus,
} from "@/lib/types";

const STORAGE_KEY = "sevabot_store_v4";
const DEVICE_KEY = "sevabot_device_id";
const STORE_EVENT = "sevabot-store-change";

const BASE_STATE: SevaBotState = isSupabaseConfigured
  ? EMPTY_PRODUCTION_STATE
  : SEED_STATE;

let cachedRaw: string | null = null;
let cachedState: SevaBotState = BASE_STATE;

function getDeviceId(): string {
  if (typeof window === "undefined") return "ssr-device";
  try {
    let id = window.localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = `dev-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return "browser-device";
  }
}

function readSnapshot(): SevaBotState {
  if (typeof window === "undefined") return BASE_STATE;
  if (isSupabaseConfigured) {
    return cachedState;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return BASE_STATE;
    }
    if (raw === cachedRaw) {
      return cachedState;
    }
    const parsed = JSON.parse(raw) as Partial<SevaBotState>;
    cachedRaw = raw;
    cachedState = {
      ...BASE_STATE,
      ...parsed,
      sessions: {
        ...BASE_STATE.sessions,
        ...(parsed.sessions ?? {}),
      },
    };
    return cachedState;
  } catch {
    return BASE_STATE;
  }
}

function writeState(next: SevaBotState) {
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedState = next;
  if (typeof window !== "undefined") {
    try {
      if (!isSupabaseConfigured) {
        window.localStorage.setItem(STORAGE_KEY, serialized);
      }
      window.dispatchEvent(new Event(STORE_EVENT));
    } catch {
      // Ignore storage quota errors.
    }
  }
}

function subscribeStore(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(STORE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORE_EVENT, callback);
  };
}

function getServerSnapshot(): SevaBotState {
  return BASE_STATE;
}

export interface FarmerSignUpInput {
  idOverride?: string;
  fullName: string;
  phone: string;
  email?: string;
  aadhaarNumber: string;
  panNumber: string;
  bankAccountNumber: string;
  accountHolderName: string;
  bankName: string;
  bankBranch: string;
  city: string;
  state: string;
  country: string;
  pattaDetails: string;
}

export interface TransporterSignUpInput {
  idOverride?: string;
  fullName: string;
  phone: string;
  email?: string;
  drivingLicense: string;
  vehicleRc: string;
  vehicleType: string;
  vehicleCapacityKg: number;
  insuranceNumber: string;
  bankOrUpi: string;
}

export interface MarketerSignUpInput {
  idOverride?: string;
  businessName: string;
  buyerCategory: BuyerCategory;
  phone: string;
  email?: string;
  aadhaarOrPan: string;
  deliveryAddress: string;
  gstOrTradeLicense?: string;
}

export interface AddGovtOfficialInput {
  email: string;
  officialName: string;
  designation: string;
  district: string;
  securityPin: string;
}

export type AuthResult<T = unknown> =
  | { ok: true; data: T }
  | {
      ok: false;
      errorCode: string;
      meta?: { minutesLeft?: number; attemptsLeft?: number; rawMessage?: string };
    };

interface StoreContextValue {
  state: SevaBotState;
  syncError: string | null;
  clearSyncError: () => void;
  refreshLiveData: (role?: SupabaseSnapshotRole) => Promise<void>;
  activeFarmer: FarmerAccount | null;
  activeGovt: GovtOfficial | null;
  activeTransporter: TransporterAccount | null;
  activeMarketer: MarketerAccount | null;
  activeAdmin: AdminAccount | null;
  isCurrentGovtDeviceTrusted: (email: string) => boolean;
  verifyOtpCode: (otp: string) => boolean;
  sendPhoneOtp: (phone: string) => Promise<AuthResult<{ demo: boolean }>>;
  verifyPhoneOtp: (
    phone: string,
    token: string
  ) => Promise<AuthResult<{ uid: string | null }>>;
  signUpWithEmailPassword: (
    email: string,
    password: string,
    redirectPath?: string
  ) => Promise<AuthResult<{ uid: string | null }>>;
  resendVerificationEmail: (
    email: string,
    redirectPath?: string
  ) => Promise<AuthResult<boolean>>;
  provisionAccountViaAdmin: (input: {
    role: "government" | "farmer" | "transporter" | "marketer";
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    designation?: string;
    district?: string;
    securityPin?: string;
  }) => Promise<AuthResult<{ id: string; email: string; role: string }>>;
  loginWithEmailPassword: (
    role: "farmer" | "transporter" | "marketer",
    email: string,
    password: string
  ) => Promise<AuthResult<unknown>>;
  loginRoleFromSupabase: (
    role: "farmer" | "transporter" | "marketer"
  ) => Promise<AuthResult<unknown>>;
  eventDemoLogin: (
    role: "farmer" | "marketer" | "transporter" | "government" | "admin",
    email: string,
    password: string
  ) => Promise<AuthResult<unknown>>;
  registerFarmer: (input: FarmerSignUpInput) => AuthResult<FarmerAccount>;
  loginFarmerByPhone: (phone: string) => AuthResult<FarmerAccount>;
  checkGovtEmail: (
    email: string
  ) => AuthResult<{ official: GovtOfficial; needsEmailOtp: boolean }>;
  checkGovtEmailAsync: (
    email: string
  ) => Promise<AuthResult<{ official: GovtOfficial; needsEmailOtp: boolean }>>;
  sendGovtEmailOtp: (email: string) => Promise<AuthResult<{ demo: boolean }>>;
  verifyGovtEmailOtp: (
    email: string,
    token: string
  ) => Promise<AuthResult<boolean>>;
  trustGovtDevice: (email: string) => void;
  verifyGovtPin: (email: string, pin: string) => AuthResult<GovtOfficial>;
  verifyGovtPinAsync: (
    email: string,
    pin: string
  ) => Promise<AuthResult<GovtOfficial>>;
  unlockGovtDemoLock: (email: string) => void;
  addGovtOfficial: (input: AddGovtOfficialInput) => AuthResult<GovtOfficial>;
  removeGovtOfficial: (id: string) => void;
  registerTransporter: (
    input: TransporterSignUpInput
  ) => AuthResult<TransporterAccount>;
  loginTransporterByPhone: (phone: string) => AuthResult<TransporterAccount>;
  registerMarketer: (input: MarketerSignUpInput) => AuthResult<MarketerAccount>;
  loginMarketerByPhone: (phone: string) => AuthResult<MarketerAccount>;
  loginAdmin: (
    identifier: string,
    password: string,
    pin: string
  ) => AuthResult<AdminAccount>;
  loginAdminAsync: (
    identifier: string,
    password: string,
    pin: string
  ) => Promise<AuthResult<AdminAccount>>;
  setVerificationStatus: (
    role: "farmer" | "transporter" | "marketer",
    id: string,
    status: VerificationStatus,
    rejectionReason?: string
  ) => void;
  updateKmRate: (id: string, baseFare: number, ratePerKm: number) => void;
  resolveUserReport: (id: string) => void;
  resolveTripSos: (tripId: string) => void;
  acknowledgeOverproduction: (alertId: string) => void;
  updateFarmerLand: (
    farmerId: string,
    input: {
      totalAcres: number;
      cents: number;
      landInUse: number;
      district: string;
      primaryCrops: string[];
    }
  ) => void;
  toggleFarmerNotifications: (farmerId: string) => void;
  addCropListing: (input: {
    farmerId: string;
    cropName: string;
    availableQuantityKg: number;
    expectedPricePerKg: number;
    district: string;
    transportAvailable: boolean;
    expiresAt: string;
  }) => CropListing;
  renewCropListing: (listingId: string, hours?: number) => void;
  deleteCropListing: (listingId: string) => void;
  acceptMarketerTransportRequest: (
    orderId: string,
    updatedPricePerKg: number
  ) => void;
  cancelMarketerOrderByFarmer: (orderId: string) => {
    penaltyAmount: number;
    transporterShare: number;
    adminShare: number;
    smsMessage: string;
  } | null;
  subscribeFarmerAiPlan: (
    farmerId: string,
    planName: string,
    amountInr: number,
    paymentMethod: "UPI" | "Card" | "NetBanking"
  ) => void;
  bookFarmerTransport: (input: {
    farmerId: string;
    pickupLocation: string;
    dropLocation: string;
    cropName: string;
    weightKg: number;
    vehicleType: string;
    kmDistance: number;
    basePickupCharge: number;
    fare: number;
    paymentMethod: "UPI" | "Card" | "NetBanking";
  }) => TransportTrip;
  submitUserReport: (input: {
    reporterRole: "farmer" | "transporter" | "marketer" | "government";
    reporterName: string;
    reporterPhone: string;
    reporterEmail?: string;
    title: string;
    description: string;
  }) => UserReport;
  toggleTransporterOnline: (transporterId: string) => void;
  acceptTripRequest: (
    tripId: string,
    transporterId: string,
    fareOverride?: number,
    basePickupCharge?: number
  ) => void;
  acceptPooledTrips: (
    tripIds: string[],
    transporterId: string,
    summary: { basePickupCharge: number; totalFare: number }
  ) => void;
  declineTripRequest: (tripId: string, transporterId: string) => void;
  advanceTripWithOtp: (
    tripId: string,
    enteredOtp: string
  ) => AuthResult<TransportTrip>;
  markTripDelivered: (
    tripId: string,
    qualityProof?: { passed: boolean; photoRef: string }
  ) => void;
  triggerTripSos: (tripId: string) => void;
  createMarketerOrder: (input: {
    marketerId: string;
    listingId: string;
    quantityKg: number;
    transportMode:
      | "farmer_provided"
      | "sevabot_transporter"
      | "farmer_requested";
    vehicleType?: string;
    kmDistance?: number;
    transportFare?: number;
    deliveryAddress?: string;
  }) => AuthResult<MarketerOrder>;
  payMarketerOrder: (
    orderId: string,
    paymentMethod: "UPI" | "Card" | "NetBanking"
  ) => AuthResult<MarketerOrder>;
  verifyMarketerDeliveryAndReleaseEscrow: (orderId: string) => void;
  logoutRole: (
    role: "farmer" | "government" | "transporters" | "marketers" | "admin"
  ) => void;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const state = useSyncExternalStore(
    subscribeStore,
    readSnapshot,
    getServerSnapshot
  );

  const [syncError, setSyncError] = useState<string | null>(null);
  const clearSyncError = useCallback(() => setSyncError(null), []);
  const authGenRef = useRef(0);
  const logoutGenRef = useRef(0);
  const govtLoginAttemptRef = useRef(0);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    setSupabaseSyncErrorListener((msg) => setSyncError(msg));
    let active = true;
    const getActiveRoleFromSessions = (
      sessions: SevaBotState["sessions"]
    ): SupabaseSnapshotRole | null => {
      if (sessions.adminId) return "admin";
      if (sessions.govtEmail) return "government";
      if (sessions.farmerId) return "farmer";
      if (sessions.transporterId) return "transporter";
      if (sessions.marketerId) return "marketer";
      return null;
    };

    const createCleanSupabaseState = (): SevaBotState => ({
      ...EMPTY_PRODUCTION_STATE,
      kmRates: BASE_STATE.kmRates,
      sessions: { ...EMPTY_PRODUCTION_STATE.sessions },
    });

    const clearPrivilegedSession = (role: "admin" | "government") => {
      authGenRef.current += 1;
      logoutGenRef.current += 1;
      invalidateSupabaseSnapshotCache();
      void clearPinSessionCookieClient(role);
      writeState(createCleanSupabaseState());
    };

    const hydrate = async (force = false, revalidatePrivileged = false) => {
      const gen = authGenRef.current;
      const current = readSnapshot();
      const existingRole = getActiveRoleFromSessions(current.sessions);

      if (existingRole) {
        if (
          revalidatePrivileged &&
          (existingRole === "admin" || existingRole === "government")
        ) {
          const check =
            existingRole === "admin"
              ? await verifyAdminPinSession()
              : await verifyGovtPinSession();
          if (!active || gen !== authGenRef.current) return;
          if (check.status === "unauthorized") {
            clearPrivilegedSession(existingRole);
            return;
          }
        }

        const liveState = await fetchLiveSupabaseSnapshot(current, {
          role: existingRole,
          force,
        });
        if (!active || gen !== authGenRef.current || !liveState) return;
        const latest = readSnapshot();
        writeState({
          ...latest,
          ...liveState,
          sessions: latest.sessions,
        });
        return;
      }

      const ownProfile = await fetchOwnSupabaseProfileRole();
      if (!active || gen !== authGenRef.current || !ownProfile) return;

      if (ownProfile.role === "admin") {
        const adminCheck = await verifyAdminPinSession();
        if (!active || gen !== authGenRef.current) return;
        if (adminCheck.status !== "valid") return;
        const verifiedAdmin = adminCheck.data;
        const liveState = await fetchLiveSupabaseSnapshot(readSnapshot(), {
          role: "admin",
          force,
        });
        if (!active || gen !== authGenRef.current) return;
        const latest = readSnapshot();
        const base = liveState ? { ...latest, ...liveState } : latest;
        writeState({
          ...base,
          admins: [
            verifiedAdmin,
            ...base.admins.filter((a) => a.id !== verifiedAdmin.id),
          ],
          sessions: { ...latest.sessions, adminId: verifiedAdmin.id },
        });
        return;
      }

      if (ownProfile.role === "government") {
        const govtCheck = await verifyGovtPinSession();
        if (!active || gen !== authGenRef.current) return;
        if (govtCheck.status !== "valid") return;
        const verifiedGovt = govtCheck.data;
        const liveState = await fetchLiveSupabaseSnapshot(readSnapshot(), {
          role: "government",
          force,
        });
        if (!active || gen !== authGenRef.current) return;
        const latest = readSnapshot();
        const base = liveState ? { ...latest, ...liveState } : latest;
        const govtEmailLower = verifiedGovt.email.toLowerCase();
        writeState({
          ...base,
          govtAllowlist: [
            verifiedGovt,
            ...base.govtAllowlist.filter(
              (g) => g.email.toLowerCase() !== govtEmailLower
            ),
          ],
          sessions: { ...latest.sessions, govtEmail: verifiedGovt.email },
        });
        return;
      }

      const liveState = await fetchLiveSupabaseSnapshot(readSnapshot(), {
        role: ownProfile.role,
        force,
      });
      if (!active || gen !== authGenRef.current || !liveState) return;
      const latest = readSnapshot();
      const base = { ...latest, ...liveState };
      const nextSessions = { ...latest.sessions };

      if (
        ownProfile.role === "farmer" &&
        base.farmers.some((f) => f.id === ownProfile.id)
      ) {
        nextSessions.farmerId = ownProfile.id;
      } else if (
        ownProfile.role === "transporter" &&
        base.transporters.some((tr) => tr.id === ownProfile.id)
      ) {
        nextSessions.transporterId = ownProfile.id;
      } else if (
        ownProfile.role === "marketer" &&
        base.marketers.some((m) => m.id === ownProfile.id)
      ) {
        nextSessions.marketerId = ownProfile.id;
      }

      writeState({
        ...base,
        sessions: nextSessions,
      });
    };
    void hydrate(false, false);

    const onFocus = () => {
      if (document.visibilityState === "visible") {
        void hydrate(false, true);
      }
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);

    const sb = getSupabaseClient();
    const { data: sub } = sb
      ? sb.auth.onAuthStateChange((event) => {
          if (event === "SIGNED_IN") {
            invalidateSupabaseSnapshotCache();
            void hydrate(true, false);
          } else if (event === "SIGNED_OUT") {
            authGenRef.current += 1;
            invalidateSupabaseSnapshotCache();
            writeState(createCleanSupabaseState());
          }
        })
      : { data: { subscription: null } };

    // Cross-device Realtime sync for core tables
    const realtimeChannel = sb
      ? sb
          .channel("sevabot-live-sync")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "profiles" },
            () => {
              invalidateSupabaseSnapshotCache();
              void hydrate(true);
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "crop_listings" },
            () => {
              invalidateSupabaseSnapshotCache();
              void hydrate(true);
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "marketer_orders" },
            () => {
              invalidateSupabaseSnapshotCache();
              void hydrate(true);
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "transport_trips" },
            () => {
              invalidateSupabaseSnapshotCache();
              void hydrate(true);
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "km_rates" },
            () => {
              invalidateSupabaseSnapshotCache();
              void hydrate(true);
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "user_reports" },
            () => {
              invalidateSupabaseSnapshotCache();
              void hydrate(true);
            }
          )
          .subscribe()
      : null;

    return () => {
      active = false;
      setSupabaseSyncErrorListener(null);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      sub?.subscription?.unsubscribe();
      if (sb && realtimeChannel) {
        void sb.removeChannel(realtimeChannel);
      }
    };
  }, []);

  const refreshLiveData = useCallback(async (role?: SupabaseSnapshotRole) => {
    if (!isSupabaseConfigured) return;
    invalidateSupabaseSnapshotCache();
    const liveState = await fetchLiveSupabaseSnapshot(readSnapshot(), {
      role,
      force: true,
    });
    if (liveState) {
      writeState({
        ...readSnapshot(),
        ...liveState,
      });
    }
  }, []);

  const normalizePhone = (phone: string) => phone.replace(/\D/g, "").slice(-10);

  const verifyOtpCode = (otp: string) =>
    !isSupabaseConfigured && otp.trim() === DEMO_OTP;

  const sendPhoneOtp = async (
    phone: string
  ): Promise<AuthResult<{ demo: boolean }>> => {
    const cleanPhone = normalizePhone(phone);
    if (cleanPhone.length !== 10) {
      return { ok: false, errorCode: "invalid_phone" };
    }
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: true, data: { demo: true } };
    }
    const { error } = await sb.auth.signInWithOtp({
      phone: `+91${cleanPhone}`,
    });
    if (error) {
      return { ok: false, errorCode: "otp_send_failed" };
    }
    return { ok: true, data: { demo: false } };
  };

  const verifyPhoneOtp = async (
    phone: string,
    token: string
  ): Promise<AuthResult<{ uid: string | null }>> => {
    const cleanPhone = normalizePhone(phone);
    if (cleanPhone.length !== 10) {
      return { ok: false, errorCode: "invalid_phone" };
    }
    const sb = getSupabaseClient();
    if (!sb) {
      if (token.trim() !== DEMO_OTP) {
        return { ok: false, errorCode: "invalid_otp" };
      }
      return { ok: true, data: { uid: null } };
    }
    const { data, error } = await sb.auth.verifyOtp({
      phone: `+91${cleanPhone}`,
      token: token.trim(),
      type: "sms",
    });
    if (error || !data.user) {
      return { ok: false, errorCode: "invalid_otp" };
    }
    return { ok: true, data: { uid: data.user.id } };
  };

  const signUpWithEmailPassword = async (
    email: string,
    password: string,
    redirectPath?: string
  ): Promise<AuthResult<{ uid: string | null }>> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, errorCode: "invalid_email" };
    }
    if (password.length < 6) {
      return { ok: false, errorCode: "weak_password" };
    }
    const sb = getSupabaseClient();
    if (!sb) {
      const duplicateLocal =
        state.farmers.some((f) => f.email?.toLowerCase() === cleanEmail) ||
        state.transporters.some((t) => t.email?.toLowerCase() === cleanEmail) ||
        state.marketers.some((m) => m.email?.toLowerCase() === cleanEmail);
      if (duplicateLocal) {
        return { ok: false, errorCode: "email_already_registered" };
      }
      return { ok: true, data: { uid: null } };
    }
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://seva-bot.vercel.app";
    const emailRedirectTo = `${origin}${redirectPath || ""}`;
    const { data, error } = await sb.auth.signUp({
      email: cleanEmail,
      password,
      options: { emailRedirectTo },
    });
    if (error) {
      const msg = error.message.toLowerCase();
      console.error("[signUpWithEmailPassword]", error.status, error.message);
      if (msg.includes("already registered") || msg.includes("already exists")) {
        return { ok: false, errorCode: "email_already_registered" };
      }
      if (
        error.status === 429 ||
        msg.includes("rate limit") ||
        msg.includes("too many requests") ||
        msg.includes("after ")
      ) {
        return {
          ok: false,
          errorCode: "email_rate_limited",
          meta: { rawMessage: error.message },
        };
      }
      if (
        msg.includes("smtp") ||
        msg.includes("email") ||
        msg.includes("sending") ||
        msg.includes("mailer")
      ) {
        return {
          ok: false,
          errorCode: "email_delivery_failed",
          meta: { rawMessage: error.message },
        };
      }
      return {
        ok: false,
        errorCode: "email_signup_failed",
        meta: { rawMessage: error.message },
      };
    }
    if (!data.session || !data.user) {
      return { ok: false, errorCode: "email_confirm_required" };
    }
    return { ok: true, data: { uid: data.user.id } };
  };

  const resendVerificationEmail = async (
    email: string,
    redirectPath?: string
  ): Promise<AuthResult<boolean>> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, errorCode: "invalid_email" };
    }
    const sb = getSupabaseClient();
    if (!sb) return { ok: true, data: true };
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://seva-bot.vercel.app";
    const { error } = await sb.auth.resend({
      type: "signup",
      email: cleanEmail,
      options: {
        emailRedirectTo: `${origin}${redirectPath || ""}`,
      },
    });
    if (error) {
      const msg = error.message.toLowerCase();
      console.error("[resendVerificationEmail]", error.status, error.message);
      if (
        error.status === 429 ||
        msg.includes("rate limit") ||
        msg.includes("too many requests") ||
        msg.includes("after ")
      ) {
        return {
          ok: false,
          errorCode: "email_rate_limited",
          meta: { rawMessage: error.message },
        };
      }
      return {
        ok: false,
        errorCode: "email_delivery_failed",
        meta: { rawMessage: error.message },
      };
    }
    return { ok: true, data: true };
  };

  const provisionAccountViaAdmin = async (input: {
    role: "government" | "farmer" | "transporter" | "marketer";
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    designation?: string;
    district?: string;
    securityPin?: string;
  }): Promise<AuthResult<{ id: string; email: string; role: string }>> => {
    const res = await provisionAccountViaAdminApi(input);
    if (!res.ok || !res.data) {
      return {
        ok: false,
        errorCode: "email_signup_failed",
        meta: { rawMessage: res.ok ? "Empty server response" : res.error },
      };
    }
    await refreshLiveData("admin");
    return {
      ok: true,
      data: {
        id: res.data.id,
        email: res.data.email,
        role: res.data.role,
      },
    };
  };

  const eventDemoLogin = async (
    role: "farmer" | "marketer" | "transporter" | "government" | "admin",
    email: string,
    password: string
  ): Promise<AuthResult<unknown>> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, errorCode: "invalid_email" };
    }
    if (!password) {
      return {
        ok: false,
        errorCode: "invalid_email_credentials",
        meta: { rawMessage: "Password is required." },
      };
    }
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, email: cleanEmail, password }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        session?: { access_token: string; refresh_token: string } | null;
        account?: Record<string, unknown>;
      };
      if (!res.ok || !json.ok || !json.account) {
        return {
          ok: false,
          errorCode:
            role === "admin"
              ? "invalid_admin_credentials"
              : "invalid_email_credentials",
          meta: {
            rawMessage: json.error || `HTTP ${res.status}`,
          },
        };
      }

      const sb = getSupabaseClient();
      if (sb && json.session?.access_token && json.session?.refresh_token) {
        await sb.auth.setSession({
          access_token: json.session.access_token,
          refresh_token: json.session.refresh_token,
        });
      }

      const live = isSupabaseConfigured
        ? await fetchLiveSupabaseSnapshot(readSnapshot(), {
            role,
            force: true,
          })
        : null;
      const base = live ? { ...readSnapshot(), ...live } : readSnapshot();
      authGenRef.current += 1;

      if (role === "farmer") {
        const acc = json.account as unknown as FarmerAccount;
        writeState({
          ...base,
          farmers: [acc, ...base.farmers.filter((f) => f.id !== acc.id)],
          sessions: { ...base.sessions, farmerId: acc.id },
        });
        return { ok: true, data: acc };
      }
      if (role === "marketer") {
        const acc = json.account as unknown as MarketerAccount;
        writeState({
          ...base,
          marketers: [acc, ...base.marketers.filter((m) => m.id !== acc.id)],
          sessions: { ...base.sessions, marketerId: acc.id },
        });
        return { ok: true, data: acc };
      }
      if (role === "transporter") {
        const acc = json.account as unknown as TransporterAccount;
        writeState({
          ...base,
          transporters: [
            acc,
            ...base.transporters.filter((t) => t.id !== acc.id),
          ],
          sessions: { ...base.sessions, transporterId: acc.id },
        });
        return { ok: true, data: acc };
      }
      if (role === "government") {
        const acc = json.account as unknown as GovtOfficial;
        writeState({
          ...base,
          govtAllowlist: [
            acc,
            ...base.govtAllowlist.filter((g) => g.email !== acc.email),
          ],
          sessions: { ...base.sessions, govtEmail: acc.email },
        });
        return { ok: true, data: acc };
      }
      const acc = json.account as unknown as AdminAccount;
      writeState({
        ...base,
        admins: [acc, ...base.admins.filter((a) => a.id !== acc.id)],
        sessions: { ...base.sessions, adminId: acc.id },
      });
      return { ok: true, data: acc };
    } catch (err) {
      return {
        ok: false,
        errorCode:
          role === "admin"
            ? "invalid_admin_credentials"
            : "invalid_email_credentials",
        meta: {
          rawMessage: err instanceof Error ? err.message : "Network error",
        },
      };
    }
  };

  const loginWithEmailPassword = async (
    role: "farmer" | "transporter" | "marketer",
    email: string,
    password: string
  ): Promise<AuthResult<unknown>> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, errorCode: "invalid_email" };
    }
    if (password.length < 6) {
      return { ok: false, errorCode: "invalid_email_credentials" };
    }
    const sb = getSupabaseClient();
    if (!sb) {
      if (role === "farmer") {
        const match = state.farmers.find(
          (f) => f.email?.toLowerCase() === cleanEmail
        );
        if (!match) return { ok: false, errorCode: "account_not_found" };
        writeState({
          ...state,
          sessions: { ...state.sessions, farmerId: match.id },
        });
        return { ok: true, data: match };
      }
      if (role === "transporter") {
        const match = state.transporters.find(
          (t) => t.email?.toLowerCase() === cleanEmail
        );
        if (!match) return { ok: false, errorCode: "account_not_found" };
        writeState({
          ...state,
          sessions: { ...state.sessions, transporterId: match.id },
        });
        return { ok: true, data: match };
      }
      const match = state.marketers.find(
        (m) => m.email?.toLowerCase() === cleanEmail
      );
      if (!match) return { ok: false, errorCode: "account_not_found" };
      writeState({
        ...state,
        sessions: { ...state.sessions, marketerId: match.id },
      });
      return { ok: true, data: match };
    }
    const { data, error } = await sb.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error || !data.session) {
      const msg = error?.message.toLowerCase() ?? "";
      // Try server-side Event Demo Login if enabled (never exposes creds to client).
      const demoRes = await eventDemoLogin(role, cleanEmail, password);
      if (demoRes.ok) return demoRes;
      if (msg.includes("email not confirmed")) {
        return { ok: false, errorCode: "email_confirm_required" };
      }
      return {
        ok: false,
        errorCode: "invalid_email_credentials",
        meta: error?.message ? { rawMessage: error.message } : undefined,
      };
    }
    const roleRes = await loginRoleFromSupabase(role);
    if (!roleRes.ok) {
      // Allow single Event Demo account to switch across roles cleanly during the event.
      const demoRes = await eventDemoLogin(role, cleanEmail, password);
      if (demoRes.ok) return demoRes;
    }
    return roleRes;
  };

  const loginRoleFromSupabase = async (
    role: "farmer" | "transporter" | "marketer"
  ): Promise<AuthResult<unknown>> => {
    const startLogoutGen = logoutGenRef.current;
    const record = await fetchAuthenticatedUserRecord(role);
    if (logoutGenRef.current !== startLogoutGen) {
      return { ok: false, errorCode: "supabase_session_required" };
    }
    if (!record) {
      return { ok: false, errorCode: "account_not_found" };
    }
    const live = await fetchLiveSupabaseSnapshot(readSnapshot(), { role });
    if (logoutGenRef.current !== startLogoutGen) {
      return { ok: false, errorCode: "supabase_session_required" };
    }
    const base = live ? { ...readSnapshot(), ...live } : readSnapshot();
    authGenRef.current += 1;

    if (record.kind === "farmer") {
      const farmers = [
        record.data,
        ...base.farmers.filter((f) => f.id !== record.data.id),
      ];
      writeState({
        ...base,
        farmers,
        sessions: { ...base.sessions, farmerId: record.data.id },
      });
      return { ok: true, data: record.data };
    }

    if (record.kind === "transporter") {
      const transporters = [
        record.data,
        ...base.transporters.filter((tr) => tr.id !== record.data.id),
      ];
      writeState({
        ...base,
        transporters,
        sessions: { ...base.sessions, transporterId: record.data.id },
      });
      return { ok: true, data: record.data };
    }

    const marketers = [
      record.data,
      ...base.marketers.filter((m) => m.id !== record.data.id),
    ];
    writeState({
      ...base,
      marketers,
      sessions: { ...base.sessions, marketerId: record.data.id },
    });
    return { ok: true, data: record.data };
  };

  const isCurrentGovtDeviceTrusted = (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const official = state.govtAllowlist.find(
      (g) => g.email.toLowerCase() === cleanEmail
    );
    if (!official) return false;
    const deviceId = getDeviceId();
    return official.trustedDeviceIds.includes(deviceId);
  };

  const registerFarmer = (
    input: FarmerSignUpInput
  ): AuthResult<FarmerAccount> => {
    const cleanPhone = normalizePhone(input.phone);
    if (cleanPhone.length !== 10) {
      return { ok: false, errorCode: "invalid_phone" };
    }
    const duplicate = state.farmers.find(
      (f) => normalizePhone(f.phone) === cleanPhone
    );
    if (duplicate) {
      return { ok: false, errorCode: "phone_already_registered" };
    }

    const cleanEmail = input.email?.trim().toLowerCase();
    const newFarmer: FarmerAccount = {
      id: input.idOverride || `farmer-${Date.now()}`,
      fullName: input.fullName.trim() || input.accountHolderName.trim(),
      phone: cleanPhone,
      email: cleanEmail || undefined,
      aadhaarNumber: maskAadhaarNumber(input.aadhaarNumber),
      aadhaarRefId: createVerificationRefId(),
      panNumber: input.panNumber.trim().toUpperCase(),
      bankAccountNumber: input.bankAccountNumber.trim(),
      accountHolderName: input.accountHolderName.trim(),
      bankName: input.bankName.trim(),
      bankBranch: input.bankBranch.trim(),
      city: input.city.trim(),
      state: input.state.trim(),
      country: input.country.trim() || "India",
      pattaDetails: input.pattaDetails.trim(),
      verificationStatus: "pending",
      verifiedBadge: false,
      submittedAt: new Date().toISOString(),
    };

    writeState({
      ...state,
      farmers: [newFarmer, ...state.farmers],
      sessions: {
        ...state.sessions,
        farmerId: newFarmer.id,
      },
    });
    if (isSupabaseConfigured && !input.idOverride) {
      void getAuthenticatedSupabaseUid().then((uid) => {
        if (uid) {
          const boundFarmer = { ...newFarmer, id: uid };
          writeState({
            ...readSnapshot(),
            farmers: [
              boundFarmer,
              ...readSnapshot().farmers.filter((f) => f.id !== newFarmer.id),
            ],
            sessions: { ...readSnapshot().sessions, farmerId: uid },
          });
          void syncFarmerRegistrationToSupabase(boundFarmer);
        }
      });
    } else {
      void syncFarmerRegistrationToSupabase(newFarmer);
    }
    return { ok: true, data: newFarmer };
  };

  const loginFarmerByPhone = (phone: string): AuthResult<FarmerAccount> => {
    const cleanPhone = normalizePhone(phone);
    const existing = state.farmers.find(
      (f) => normalizePhone(f.phone) === cleanPhone
    );
    if (!existing) {
      return { ok: false, errorCode: "account_not_found" };
    }
    writeState({
      ...state,
      sessions: {
        ...state.sessions,
        farmerId: existing.id,
      },
    });
    return { ok: true, data: existing };
  };

  const checkGovtEmail = (
    email: string
  ): AuthResult<{ official: GovtOfficial; needsEmailOtp: boolean }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/\.(gov|nic)\.in$/i.test(cleanEmail)) {
      return { ok: false, errorCode: "invalid_govt_domain" };
    }
    const official = state.govtAllowlist.find(
      (g) => g.email.toLowerCase() === cleanEmail
    );
    if (!official) {
      return { ok: false, errorCode: "govt_email_not_allowlisted" };
    }
    const deviceId = getDeviceId();
    const needsEmailOtp = !official.trustedDeviceIds.includes(deviceId);
    return { ok: true, data: { official, needsEmailOtp } };
  };

  const checkGovtEmailAsync = async (
    email: string
  ): Promise<AuthResult<{ official: GovtOfficial; needsEmailOtp: boolean }>> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/\.(gov|nic)\.in$/i.test(cleanEmail)) {
      return { ok: false, errorCode: "invalid_govt_domain" };
    }
    if (!isSupabaseConfigured) {
      return checkGovtEmail(cleanEmail);
    }
    try {
      const res = await fetch("/api/auth/government", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "check_email",
          email: cleanEmail,
          deviceId: getDeviceId(),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        errorCode?: string;
        data?: { official: GovtOfficial; needsEmailOtp: boolean };
      };
      if (!res.ok || !json.ok || !json.data) {
        return {
          ok: false,
          errorCode: json.errorCode || "govt_email_not_allowlisted",
        };
      }
      return { ok: true, data: json.data };
    } catch {
      return { ok: false, errorCode: "govt_email_not_allowlisted" };
    }
  };

  const sendGovtEmailOtp = async (
    email: string
  ): Promise<AuthResult<{ demo: boolean }>> => {
    const sb = getSupabaseClient();
    if (!sb) return { ok: true, data: { demo: true } };
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true },
    });
    if (error) {
      return { ok: false, errorCode: "otp_send_failed" };
    }
    return { ok: true, data: { demo: false } };
  };

  const verifyGovtEmailOtp = async (
    email: string,
    token: string
  ): Promise<AuthResult<boolean>> => {
    const sb = getSupabaseClient();
    if (!sb) {
      return verifyOtpCode(token)
        ? { ok: true, data: true }
        : { ok: false, errorCode: "invalid_otp" };
    }
    const { error } = await sb.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: token.trim(),
      type: "email",
    });
    if (error) {
      return { ok: false, errorCode: "invalid_otp" };
    }
    return { ok: true, data: true };
  };

  const trustGovtDevice = (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const deviceId = getDeviceId();
    const updated = state.govtAllowlist.map((g) => {
      if (g.email.toLowerCase() !== cleanEmail) return g;
      if (g.trustedDeviceIds.includes(deviceId)) return g;
      return {
        ...g,
        trustedDeviceIds: [...g.trustedDeviceIds, deviceId],
      };
    });
    writeState({ ...state, govtAllowlist: updated });
  };

  const verifyGovtPin = (
    email: string,
    pin: string
  ): AuthResult<GovtOfficial> => {
    const cleanEmail = email.trim().toLowerCase();
    const official = state.govtAllowlist.find(
      (g) => g.email.toLowerCase() === cleanEmail
    );
    if (!official) {
      return { ok: false, errorCode: "govt_email_not_allowlisted" };
    }

    const nowMs = Date.now();
    if (official.lockedUntil) {
      const lockedUntilMs = Date.parse(official.lockedUntil);
      if (lockedUntilMs > nowMs) {
        const minutesLeft = Math.max(
          1,
          Math.ceil((lockedUntilMs - nowMs) / 60000)
        );
        return {
          ok: false,
          errorCode: "pin_locked",
          meta: { minutesLeft },
        };
      }
    }

    if (pin.trim() !== official.securityPin) {
      const nextAttempts = official.failedAttempts + 1;
      const shouldLock = nextAttempts >= 3;
      const lockedUntil = shouldLock
        ? new Date(nowMs + 5 * 60 * 1000).toISOString()
        : null;

      writeState({
        ...state,
        govtAllowlist: state.govtAllowlist.map((g) =>
          g.id === official.id
            ? {
                ...g,
                failedAttempts: shouldLock ? 0 : nextAttempts,
                lockedUntil,
              }
            : g
        ),
      });

      if (shouldLock) {
        return {
          ok: false,
          errorCode: "pin_locked",
          meta: { minutesLeft: 5 },
        };
      }
      return {
        ok: false,
        errorCode: "invalid_pin",
        meta: { attemptsLeft: 3 - nextAttempts },
      };
    }

    const updatedOfficial: GovtOfficial = {
      ...official,
      failedAttempts: 0,
      lockedUntil: null,
    };

    writeState({
      ...state,
      govtAllowlist: state.govtAllowlist.map((g) =>
        g.id === official.id ? updatedOfficial : g
      ),
      sessions: {
        ...state.sessions,
        govtEmail: official.email,
      },
    });
    return { ok: true, data: updatedOfficial };
  };

  const verifyGovtPinAsync = async (
    email: string,
    pin: string
  ): Promise<AuthResult<GovtOfficial>> => {
    const attemptId = ++govtLoginAttemptRef.current;
    const cleanEmail = email.trim().toLowerCase();
    if (!isSupabaseConfigured) {
      return verifyGovtPin(cleanEmail, pin);
    }
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, errorCode: "govt_email_not_allowlisted" };
    }
    const { data: sessData } = await sb.auth.getSession();
    if (!sessData.session?.access_token) {
      return { ok: false, errorCode: "supabase_session_required" };
    }
    const startedUserId = sessData.session.user?.id ?? null;
    const startGen = authGenRef.current;

    const cleanupStaleGovtLogin = async () => {
      const cleanupGen = authGenRef.current;
      const canStillCleanup = () => {
        if (authGenRef.current !== cleanupGen) return false;
        if (govtLoginAttemptRef.current !== attemptId) return false;
        const curSessions = readSnapshot().sessions;
        return !(
          curSessions.farmerId ||
          curSessions.transporterId ||
          curSessions.marketerId ||
          curSessions.adminId ||
          curSessions.govtEmail
        );
      };

      try {
        if (!canStillCleanup()) return;
        const { data: cur } = await sb.auth.getSession();
        const curUserId = cur.session?.user?.id ?? null;
        if (curUserId && startedUserId && curUserId !== startedUserId) {
          return;
        }
        if (!canStillCleanup()) return;
        await clearPinSessionCookieClient("government");
        if (
          curUserId &&
          startedUserId &&
          curUserId === startedUserId &&
          canStillCleanup()
        ) {
          await sb.auth.signOut().catch(() => {});
        }
      } catch {
        // Best-effort cleanup only.
      }
    };

    try {
      const res = await fetch("/api/auth/government", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sessData.session.access_token}`,
        },
        body: JSON.stringify({
          action: "verify_pin",
          email: cleanEmail,
          pin,
          deviceId: getDeviceId(),
        }),
      });
      const json = (await res.json()) as AuthResult<GovtOfficial>;
      if (!res.ok || !json.ok) {
        return json.ok === false
          ? json
          : { ok: false, errorCode: "invalid_pin" };
      }
      if (authGenRef.current !== startGen) {
        await cleanupStaleGovtLogin();
        return { ok: false, errorCode: "supabase_session_required" };
      }
      const official = json.data;
      const live = await fetchLiveSupabaseSnapshot(readSnapshot(), {
        role: "government",
        force: true,
      });
      if (authGenRef.current !== startGen) {
        await cleanupStaleGovtLogin();
        return { ok: false, errorCode: "supabase_session_required" };
      }
      const base = live ? { ...readSnapshot(), ...live } : readSnapshot();
      authGenRef.current += 1;
      writeState({
        ...base,
        govtAllowlist: [
          official,
          ...base.govtAllowlist.filter(
            (g) => g.email.toLowerCase() !== official.email.toLowerCase()
          ),
        ],
        sessions: { ...base.sessions, govtEmail: official.email },
      });
      return { ok: true, data: official };
    } catch {
      return { ok: false, errorCode: "invalid_pin" };
    }
  };

  const unlockGovtDemoLock = (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    writeState({
      ...state,
      govtAllowlist: state.govtAllowlist.map((g) =>
        g.email.toLowerCase() === cleanEmail
          ? { ...g, failedAttempts: 0, lockedUntil: null }
          : g
      ),
    });
  };

  const addGovtOfficial = (
    input: AddGovtOfficialInput
  ): AuthResult<GovtOfficial> => {
    const cleanEmail = input.email.trim().toLowerCase();
    if (!/\.(gov|nic)\.in$/i.test(cleanEmail)) {
      return { ok: false, errorCode: "invalid_govt_domain" };
    }
    if (
      !input.officialName.trim() ||
      !input.designation.trim() ||
      !input.district.trim() ||
      input.securityPin.replace(/\D/g, "").length !== 4
    ) {
      return { ok: false, errorCode: "required_fields" };
    }
    if (state.govtAllowlist.some((g) => g.email.toLowerCase() === cleanEmail)) {
      return { ok: false, errorCode: "govt_email_duplicate" };
    }
    const nextOfficial: GovtOfficial = {
      id: `gov-${Date.now()}`,
      email: cleanEmail,
      officialName: input.officialName.trim(),
      designation: input.designation.trim(),
      district: input.district.trim(),
      securityPin: input.securityPin.replace(/\D/g, ""),
      failedAttempts: 0,
      lockedUntil: null,
      trustedDeviceIds: [],
    };
    writeState({
      ...state,
      govtAllowlist: [nextOfficial, ...state.govtAllowlist],
    });
    void syncGovtOfficialToSupabase(nextOfficial);
    return { ok: true, data: nextOfficial };
  };

  const removeGovtOfficial = (id: string) => {
    const target = state.govtAllowlist.find((g) => g.id === id);
    const nextAllowlist = state.govtAllowlist.filter((g) => g.id !== id);
    const nextGovtSession =
      target && state.sessions.govtEmail === target.email
        ? null
        : state.sessions.govtEmail;
    writeState({
      ...state,
      govtAllowlist: nextAllowlist,
      sessions: {
        ...state.sessions,
        govtEmail: nextGovtSession,
      },
    });
    void deleteGovtOfficialInSupabase(id);
  };

  const registerTransporter = (
    input: TransporterSignUpInput
  ): AuthResult<TransporterAccount> => {
    const cleanPhone = normalizePhone(input.phone);
    if (cleanPhone.length !== 10) {
      return { ok: false, errorCode: "invalid_phone" };
    }
    if (state.transporters.some((t) => normalizePhone(t.phone) === cleanPhone)) {
      return { ok: false, errorCode: "phone_already_registered" };
    }
    const cleanEmail = input.email?.trim().toLowerCase();
    const newTransporter: TransporterAccount = {
      id: input.idOverride || `trans-${Date.now()}`,
      fullName: input.fullName.trim(),
      phone: cleanPhone,
      email: cleanEmail || undefined,
      drivingLicense: input.drivingLicense.trim().toUpperCase(),
      vehicleRc: input.vehicleRc.trim().toUpperCase(),
      vehicleType: input.vehicleType.trim(),
      vehicleCapacityKg: Number(input.vehicleCapacityKg) || 1000,
      insuranceNumber: input.insuranceNumber.trim().toUpperCase(),
      bankOrUpi: input.bankOrUpi.trim(),
      isOnline: false,
      verificationStatus: "pending",
      verifiedBadge: false,
      submittedAt: new Date().toISOString(),
    };
    writeState({
      ...state,
      transporters: [newTransporter, ...state.transporters],
      sessions: {
        ...state.sessions,
        transporterId: newTransporter.id,
      },
    });
    if (isSupabaseConfigured && !input.idOverride) {
      void getAuthenticatedSupabaseUid().then((uid) => {
        if (uid) {
          const bound = { ...newTransporter, id: uid };
          writeState({
            ...readSnapshot(),
            transporters: [
              bound,
              ...readSnapshot().transporters.filter((t) => t.id !== newTransporter.id),
            ],
            sessions: { ...readSnapshot().sessions, transporterId: uid },
          });
          void syncTransporterToSupabase(bound);
        }
      });
    } else {
      void syncTransporterToSupabase(newTransporter);
    }
    return { ok: true, data: newTransporter };
  };

  const loginTransporterByPhone = (
    phone: string
  ): AuthResult<TransporterAccount> => {
    const cleanPhone = normalizePhone(phone);
    const existing = state.transporters.find(
      (t) => normalizePhone(t.phone) === cleanPhone
    );
    if (!existing) {
      return { ok: false, errorCode: "account_not_found" };
    }
    writeState({
      ...state,
      sessions: {
        ...state.sessions,
        transporterId: existing.id,
      },
    });
    return { ok: true, data: existing };
  };

  const registerMarketer = (
    input: MarketerSignUpInput
  ): AuthResult<MarketerAccount> => {
    const cleanPhone = normalizePhone(input.phone);
    if (cleanPhone.length !== 10) {
      return { ok: false, errorCode: "invalid_phone" };
    }
    if (state.marketers.some((m) => normalizePhone(m.phone) === cleanPhone)) {
      return { ok: false, errorCode: "phone_already_registered" };
    }
    const cleanEmail = input.email?.trim().toLowerCase();
    const newMarketer: MarketerAccount = {
      id: input.idOverride || `mkt-${Date.now()}`,
      businessName: input.businessName.trim(),
      buyerCategory: input.buyerCategory,
      phone: cleanPhone,
      email: cleanEmail || undefined,
      aadhaarOrPan: maskAadhaarOrPan(input.aadhaarOrPan),
      kycRefId: createVerificationRefId(),
      deliveryAddress: input.deliveryAddress.trim(),
      gstOrTradeLicense: input.gstOrTradeLicense?.trim() || "",
      verificationStatus: "pending",
      verifiedBadge: false,
      submittedAt: new Date().toISOString(),
    };
    writeState({
      ...state,
      marketers: [newMarketer, ...state.marketers],
      sessions: {
        ...state.sessions,
        marketerId: newMarketer.id,
      },
    });
    if (isSupabaseConfigured && !input.idOverride) {
      void getAuthenticatedSupabaseUid().then((uid) => {
        if (uid) {
          const bound = { ...newMarketer, id: uid };
          writeState({
            ...readSnapshot(),
            marketers: [
              bound,
              ...readSnapshot().marketers.filter((m) => m.id !== newMarketer.id),
            ],
            sessions: { ...readSnapshot().sessions, marketerId: uid },
          });
          void syncMarketerToSupabase(bound);
        }
      });
    } else {
      void syncMarketerToSupabase(newMarketer);
    }
    return { ok: true, data: newMarketer };
  };

  const loginMarketerByPhone = (
    phone: string
  ): AuthResult<MarketerAccount> => {
    const cleanPhone = normalizePhone(phone);
    const existing = state.marketers.find(
      (m) => normalizePhone(m.phone) === cleanPhone
    );
    if (!existing) {
      return { ok: false, errorCode: "account_not_found" };
    }
    writeState({
      ...state,
      sessions: {
        ...state.sessions,
        marketerId: existing.id,
      },
    });
    return { ok: true, data: existing };
  };

  const loginAdmin = (
    identifier: string,
    password: string,
    pin: string
  ): AuthResult<AdminAccount> => {
    const cleanId = identifier.trim().toLowerCase();
    const admin = state.admins.find(
      (a) =>
        a.email.toLowerCase() === cleanId ||
        a.adminCode.toLowerCase() === cleanId
    );
    if (
      !admin ||
      admin.password !== password ||
      admin.securityPin !== pin.trim()
    ) {
      return { ok: false, errorCode: "invalid_admin_credentials" };
    }
    writeState({
      ...state,
      sessions: {
        ...state.sessions,
        adminId: admin.id,
      },
    });
    return { ok: true, data: admin };
  };

  const loginAdminAsync = async (
    identifier: string,
    password: string,
    pin: string
  ): Promise<AuthResult<AdminAccount>> => {
    if (!isSupabaseConfigured) {
      return loginAdmin(identifier, password, pin);
    }
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, errorCode: "invalid_admin_credentials" };
    }
    const startLogoutGen = logoutGenRef.current;
    const { data: authData, error: authErr } =
      await sb.auth.signInWithPassword({
        email: identifier.trim().toLowerCase(),
        password,
      });
    if (authErr || !authData.session?.access_token) {
      const demoRes = await eventDemoLogin("admin", identifier, password);
      if (demoRes.ok) {
        return { ok: true, data: demoRes.data as AdminAccount };
      }
      return {
        ok: false,
        errorCode: "invalid_admin_credentials",
        meta: authErr?.message ? { rawMessage: authErr.message } : undefined,
      };
    }
    if (logoutGenRef.current !== startLogoutGen) {
      await sb.auth.signOut().catch(() => {});
      return { ok: false, errorCode: "invalid_admin_credentials" };
    }
    try {
      const res = await fetch("/api/auth/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authData.session.access_token}`,
        },
        body: JSON.stringify({ pin }),
      });
      const json = (await res.json()) as AuthResult<AdminAccount>;
      if (!res.ok || !json.ok) {
        const demoRes = await eventDemoLogin("admin", identifier, password);
        if (demoRes.ok) {
          return { ok: true, data: demoRes.data as AdminAccount };
        }
        await sb.auth.signOut();
        return {
          ok: false,
          errorCode: "invalid_admin_credentials",
          meta: { rawMessage: `HTTP ${res.status}` },
        };
      }
      if (logoutGenRef.current !== startLogoutGen) {
        await clearPinSessionCookieClient("admin");
        await sb.auth.signOut().catch(() => {});
        return { ok: false, errorCode: "invalid_admin_credentials" };
      }
      const live = await fetchLiveSupabaseSnapshot(readSnapshot(), {
        role: "admin",
        force: true,
      });
      if (logoutGenRef.current !== startLogoutGen) {
        await clearPinSessionCookieClient("admin");
        await sb.auth.signOut().catch(() => {});
        return { ok: false, errorCode: "invalid_admin_credentials" };
      }
      const base = live ? { ...readSnapshot(), ...live } : readSnapshot();
      authGenRef.current += 1;
      writeState({
        ...base,
        admins: [
          json.data,
          ...base.admins.filter((a) => a.id !== json.data.id),
        ],
        sessions: { ...base.sessions, adminId: json.data.id },
      });
      return { ok: true, data: json.data };
    } catch {
      await sb.auth.signOut().catch(() => {});
      return { ok: false, errorCode: "invalid_admin_credentials" };
    }
  };

  const setVerificationStatus = (
    role: "farmer" | "transporter" | "marketer",
    id: string,
    status: VerificationStatus,
    rejectionReason?: string
  ) => {
    const verifiedBadge = status === "verified";
    const reason =
      status === "rejected"
        ? rejectionReason?.trim() || "KYC mismatch"
        : undefined;

    const prevSnapshot = readSnapshot();
    if (role === "farmer") {
      writeState({
        ...prevSnapshot,
        farmers: prevSnapshot.farmers.map((f) =>
          f.id === id
            ? {
                ...f,
                verificationStatus: status,
                verifiedBadge,
                rejectionReason: reason,
              }
            : f
        ),
      });
    } else if (role === "transporter") {
      writeState({
        ...prevSnapshot,
        transporters: prevSnapshot.transporters.map((t) =>
          t.id === id
            ? {
                ...t,
                verificationStatus: status,
                verifiedBadge,
                rejectionReason: reason,
              }
            : t
        ),
      });
    } else {
      writeState({
        ...prevSnapshot,
        marketers: prevSnapshot.marketers.map((m) =>
          m.id === id
            ? {
                ...m,
                verificationStatus: status,
                verifiedBadge,
                rejectionReason: reason,
              }
            : m
        ),
      });
    }
    if (isSupabaseConfigured) {
      void syncVerificationToSupabase(role, id, status, reason).then((res) => {
        if (!res.ok) {
          // Revert optimistic change so UI strictly matches server DB truth.
          writeState(prevSnapshot);
        } else {
          void refreshLiveData("admin");
        }
      });
    }
  };

  const updateKmRate = (id: string, baseFare: number, ratePerKm: number) => {
    const prevSnapshot = readSnapshot();
    const nextRates = prevSnapshot.kmRates.map((rate) =>
      rate.id === id
        ? {
            ...rate,
            baseFare: Math.max(0, Number(baseFare) || 0),
            ratePerKm: Math.max(1, Number(ratePerKm) || 1),
          }
        : rate
    );
    writeState({
      ...prevSnapshot,
      kmRates: nextRates,
    });
    const updatedRate = nextRates.find((r) => r.id === id);
    if (updatedRate && isSupabaseConfigured) {
      void syncKmRateToSupabase(updatedRate).then((res) => {
        if (!res.ok) {
          writeState(prevSnapshot);
        } else {
          void refreshLiveData("admin");
        }
      });
    }
  };

  const resolveUserReport = (id: string) => {
    const prevSnapshot = readSnapshot();
    writeState({
      ...prevSnapshot,
      userReports: prevSnapshot.userReports.map((rep) =>
        rep.id === id ? { ...rep, status: "resolved" } : rep
      ),
    });
    if (isSupabaseConfigured) {
      void resolveUserReportInSupabase(id).then((res) => {
        if (!res.ok) {
          writeState(prevSnapshot);
        } else {
          void refreshLiveData("admin");
        }
      });
    }
  };

  const resolveTripSos = (tripId: string) => {
    const prevSnapshot = readSnapshot();
    const nextTrips = prevSnapshot.transportTrips.map((trip) =>
      trip.id === tripId ? { ...trip, sosAlert: false } : trip
    );
    writeState({
      ...prevSnapshot,
      transportTrips: nextTrips,
    });
    if (isSupabaseConfigured) {
      void clearTripSosViaAdminApi(tripId).then((res) => {
        if (!res.ok) {
          writeState(prevSnapshot);
        } else {
          void refreshLiveData("admin");
        }
      });
    }
  };

  const acknowledgeOverproduction = (alertId: string) => {
    writeState({
      ...state,
      overproductionAlerts: state.overproductionAlerts.map((alert) =>
        alert.id === alertId ? { ...alert, acknowledged: true } : alert
      ),
    });
  };

  const updateFarmerLand = (
    farmerId: string,
    input: {
      totalAcres: number;
      cents: number;
      landInUse: number;
      district: string;
      primaryCrops: string[];
    }
  ) => {
    const exists = state.farmerLands.some((l) => l.farmerId === farmerId);
    const cleanTotal = Math.max(0, Number(input.totalAcres) || 0);
    const cleanCents = Math.min(99, Math.max(0, Number(input.cents) || 0));
    const cleanInUse = Math.max(0, Number(input.landInUse) || 0);

    const nextLands: FarmerLand[] = exists
      ? state.farmerLands.map((l) =>
          l.farmerId === farmerId
            ? {
                ...l,
                totalAcres: cleanTotal,
                cents: cleanCents,
                landInUse: cleanInUse,
                district: input.district.trim() || l.district,
                primaryCrops:
                  input.primaryCrops.length > 0
                    ? input.primaryCrops
                    : l.primaryCrops,
              }
            : l
        )
      : [
          {
            id: `land-${Date.now()}`,
            farmerId,
            totalAcres: cleanTotal,
            cents: cleanCents,
            landInUse: cleanInUse,
            district: input.district.trim() || "Thanjavur",
            primaryCrops:
              input.primaryCrops.length > 0 ? input.primaryCrops : ["Paddy"],
          },
          ...state.farmerLands,
        ];

    writeState({ ...state, farmerLands: nextLands });
    const updatedLand = nextLands.find((l) => l.farmerId === farmerId);
    if (updatedLand) void syncFarmerLandToSupabase(updatedLand);
  };

  const toggleFarmerNotifications = (farmerId: string) => {
    writeState({
      ...state,
      farmers: state.farmers.map((f) =>
        f.id === farmerId
          ? { ...f, notificationsEnabled: !(f.notificationsEnabled ?? true) }
          : f
      ),
    });
  };

  const addCropListing = (input: {
    farmerId: string;
    cropName: string;
    availableQuantityKg: number;
    expectedPricePerKg: number;
    district: string;
    transportAvailable: boolean;
    expiresAt: string;
  }): CropListing => {
    const newListing: CropListing = {
      id: `crop-${Date.now()}`,
      farmerId: input.farmerId,
      cropName: input.cropName.trim(),
      availableQuantityKg: Math.max(1, Number(input.availableQuantityKg) || 1),
      expectedPricePerKg: Math.max(1, Number(input.expectedPricePerKg) || 1),
      district: input.district.trim() || "Thanjavur",
      transportAvailable: input.transportAvailable,
      expiresAt:
        input.expiresAt ||
        new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
      isOfflineSaleLocked: false,
      isActive: true,
    };
    writeState({
      ...state,
      cropListings: [newListing, ...state.cropListings],
    });
    void syncCropListingToSupabase(newListing);
    return newListing;
  };

  const renewCropListing = (listingId: string, hours = 72) => {
    const nextExpiry = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    const nextListings = state.cropListings.map((crop) =>
      crop.id === listingId
        ? { ...crop, expiresAt: nextExpiry, isActive: true }
        : crop
    );
    writeState({
      ...state,
      cropListings: nextListings,
    });
    const renewed = nextListings.find((c) => c.id === listingId);
    if (renewed) void syncCropListingToSupabase(renewed);
  };

  const deleteCropListing = (listingId: string) => {
    const target = state.cropListings.find((c) => c.id === listingId);
    if (!target || target.isOfflineSaleLocked) return;
    writeState({
      ...state,
      cropListings: state.cropListings.filter((c) => c.id !== listingId),
    });
    void deleteCropListingInSupabase(listingId);
  };

  const acceptMarketerTransportRequest = (
    orderId: string,
    updatedPricePerKg: number
  ) => {
    const cleanPrice = Math.max(1, Number(updatedPricePerKg) || 1);
    const nextOrders = state.marketerOrders.map((ord) =>
      ord.id === orderId
        ? {
            ...ord,
            agreedPricePerKg: cleanPrice,
            totalAmount: ord.quantityKg * cleanPrice,
            status: "ready_for_payment" as const,
          }
        : ord
    );
    writeState({
      ...state,
      marketerOrders: nextOrders,
    });
    const updatedOrder = nextOrders.find((o) => o.id === orderId);
    if (updatedOrder) void syncMarketerOrderToSupabase(updatedOrder);
  };

  const cancelMarketerOrderByFarmer = (orderId: string) => {
    const order = state.marketerOrders.find((o) => o.id === orderId);
    if (
      !order ||
      order.status === "delivered" ||
      order.status === "cancelled_by_farmer"
    ) {
      return null;
    }

    const farmer = state.farmers.find((f) => f.id === order.farmerId);
    const marketer = state.marketers.find((m) => m.id === order.marketerId);
    const linkedTrip = state.transportTrips.find((tr) => tr.orderId === order.id);
    const linkedTransporter = linkedTrip?.transporterId
      ? state.transporters.find((tr) => tr.id === linkedTrip.transporterId)
      : state.transporters.find((tr) => tr.verifiedBadge);

    const penaltyAmount = Math.max(1, Math.round(order.totalAmount * 0.1));
    const transporterShare = Math.round(penaltyAmount / 2);
    const adminShare = penaltyAmount - transporterShare;
    const nowIso = new Date().toISOString();

    const smsMessage = `AUTO-SMS to ${marketer?.businessName ?? "Buyer"} (+91 ${marketer?.phone ?? ""}): Farmer ${farmer?.fullName ?? ""} cancelled Order #${order.id.slice(-4)} (${order.cropName}, ${order.quantityKg} kg). 10% penalty (₹${penaltyAmount}) applied: ₹${transporterShare} to Transporter & ₹${adminShare} to Admin.`;

    const smsNotification: SmsNotification = {
      id: `sms-${Date.now()}`,
      recipientRole: "marketer",
      recipientPhone: marketer?.phone ?? "",
      recipientName: marketer?.businessName ?? "Marketer",
      orderId: order.id,
      message: smsMessage,
      createdAt: nowIso,
    };

    const penaltyLogs: OnlinePaymentLog[] = [
      {
        id: `pay-pen-tr-${Date.now()}`,
        referenceId: `pen_Tr${String(Date.now()).slice(-6)}`,
        orderId: order.id,
        payerName: farmer?.fullName ?? "Farmer",
        payerRole: "farmer",
        purpose: `5% Cancellation Penalty Share · Order #${order.id.slice(-4)} (${order.cropName})`,
        amountInr: transporterShare,
        method: "UPI",
        payoutTo: `${linkedTransporter?.fullName ?? "Assigned Transporter"} (5% Split)`,
        status: "penalty_split",
        createdAt: nowIso,
      },
      {
        id: `pay-pen-ad-${Date.now() + 1}`,
        referenceId: `pen_Ad${String(Date.now()).slice(-6)}`,
        orderId: order.id,
        payerName: farmer?.fullName ?? "Farmer",
        payerRole: "farmer",
        purpose: `5% Cancellation Penalty Share · Order #${order.id.slice(-4)} (${order.cropName})`,
        amountInr: adminShare,
        method: "UPI",
        payoutTo: "GreenTech Control Tower (5% Admin Split)",
        status: "penalty_split",
        createdAt: nowIso,
      },
    ];

    const nextOrders = state.marketerOrders.map((ord) =>
      ord.id === orderId
        ? {
            ...ord,
            status: "cancelled_by_farmer" as const,
            escrowStatus: (ord.escrowStatus === "escrow_hold"
              ? "refunded_with_penalty"
              : "not_funded") as MarketerOrder["escrowStatus"],
            penaltyAmount,
            transporterPenaltyShare: transporterShare,
            adminPenaltyShare: adminShare,
            cancelledAt: nowIso,
          }
        : ord
    );
    const nextListings = state.cropListings.map((crop) =>
      crop.id === order.cropListingId
        ? { ...crop, isOfflineSaleLocked: false, lockedOrderId: undefined }
        : crop
    );
    const nextTrips = state.transportTrips.map((tr) =>
      tr.orderId === order.id && tr.status !== "delivered"
        ? { ...tr, status: "cancelled" as const }
        : tr
    );

    writeState({
      ...state,
      marketerOrders: nextOrders,
      cropListings: nextListings,
      transportTrips: nextTrips,
      paymentLogs: [...penaltyLogs, ...state.paymentLogs],
      smsNotifications: [smsNotification, ...state.smsNotifications],
    });

    const cancelledOrd = nextOrders.find((o) => o.id === orderId);
    const unlockedCrop = nextListings.find((c) => c.id === order.cropListingId);
    const cancelledTrip = nextTrips.find((tr) => tr.orderId === order.id);
    if (cancelledOrd) void syncMarketerOrderToSupabase(cancelledOrd);
    if (unlockedCrop) {
      void syncOrderCropListingLockViaServer({
        listingId: unlockedCrop.id,
        orderId: order.id,
        isOfflineSaleLocked: false,
      });
    }
    if (cancelledTrip) void syncTransportTripToSupabase(cancelledTrip);
    void syncSmsNotificationToSupabase(smsNotification);

    return {
      penaltyAmount,
      transporterShare,
      adminShare,
      smsMessage,
    };
  };

  const subscribeFarmerAiPlan = (
    farmerId: string,
    planName: string,
    amountInr: number,
    paymentMethod: "UPI" | "Card" | "NetBanking"
  ) => {
    const farmer = state.farmers.find((f) => f.id === farmerId);
    const sub: FarmerAiSubscription = {
      id: `sub-${Date.now()}`,
      farmerId,
      farmerName: farmer?.fullName ?? "Farmer",
      phone: farmer?.phone ?? "",
      planName,
      amountInr,
      paymentMethod,
      status: "active",
      subscribedAt: new Date().toISOString(),
    };
    const log: OnlinePaymentLog = {
      id: `pay-${Date.now()}`,
      referenceId: `pay_Rzp${String(Date.now()).slice(-6)}`,
      payerName: farmer?.fullName ?? "Farmer",
      payerRole: "farmer",
      purpose: `AI ${planName} Plan`,
      amountInr,
      method: paymentMethod,
      payoutTo: "GreenTech Innovations",
      status: "captured",
      createdAt: new Date().toISOString(),
    };
    writeState({
      ...state,
      aiSubscriptions: [sub, ...state.aiSubscriptions],
      paymentLogs: [log, ...state.paymentLogs],
    });
  };

  const bookFarmerTransport = (input: {
    farmerId: string;
    pickupLocation: string;
    dropLocation: string;
    cropName: string;
    weightKg: number;
    vehicleType: string;
    kmDistance: number;
    basePickupCharge: number;
    fare: number;
    paymentMethod: "UPI" | "Card" | "NetBanking";
  }): TransportTrip => {
    const farmer = state.farmers.find((f) => f.id === input.farmerId);
    const otp = String(Math.floor(1000 + Math.random() * 9000));
    const newTrip: TransportTrip = {
      id: `trip-${Date.now()}`,
      farmerId: input.farmerId,
      transporterId: state.transporters.find((tr) => tr.verifiedBadge)?.id,
      vehicleType: input.vehicleType,
      pickupLocation: input.pickupLocation.trim(),
      dropLocation: input.dropLocation.trim(),
      cropName: input.cropName.trim(),
      weightKg: Math.max(1, Number(input.weightKg) || 100),
      kmDistance: Math.max(1, Number(input.kmDistance) || 10),
      basePickupCharge: Math.max(0, Number(input.basePickupCharge) || 0),
      fare: Math.max(1, Number(input.fare) || 200),
      pickupOtp: otp,
      status: "arriving",
      sosAlert: false,
    };
    const log: OnlinePaymentLog = {
      id: `pay-${Date.now()}`,
      referenceId: `pay_Rzp${String(Date.now()).slice(-6)}`,
      payerName: farmer?.fullName ?? "Farmer",
      payerRole: "farmer",
      purpose: `Farm Transport (${input.kmDistance} km + ₹${input.basePickupCharge} Base Pickup · ${input.vehicleType})`,
      amountInr: newTrip.fare,
      method: input.paymentMethod,
      payoutTo: "Seva Bot Verified Transporter",
      status: "captured",
      createdAt: new Date().toISOString(),
    };
    writeState({
      ...state,
      transportTrips: [newTrip, ...state.transportTrips],
      paymentLogs: [log, ...state.paymentLogs],
    });
    void syncTransportTripToSupabase(newTrip);
    return newTrip;
  };

  const submitUserReport = (input: {
    reporterRole: "farmer" | "transporter" | "marketer" | "government";
    reporterName: string;
    reporterPhone: string;
    reporterEmail?: string;
    title: string;
    description: string;
  }): UserReport => {
    const newReport: UserReport = {
      id: `rep-${Date.now()}`,
      reporterRole: input.reporterRole,
      reporterName: input.reporterName,
      reporterPhone: input.reporterPhone,
      reporterEmail: input.reporterEmail || "support@sevabot.in",
      title: input.title.trim(),
      description: input.description.trim(),
      status: "open",
      createdAt: new Date().toISOString(),
    };
    writeState({
      ...state,
      userReports: [newReport, ...state.userReports],
    });
    void syncUserReportToSupabase(newReport);
    return newReport;
  };

  const toggleTransporterOnline = (transporterId: string) => {
    const nextTransporters = state.transporters.map((tr) =>
      tr.id === transporterId ? { ...tr, isOnline: !tr.isOnline } : tr
    );
    writeState({
      ...state,
      transporters: nextTransporters,
    });
    const updated = nextTransporters.find((tr) => tr.id === transporterId);
    if (updated) void syncTransporterToSupabase(updated);
  };

  const acceptTripRequest = (
    tripId: string,
    transporterId: string,
    fareOverride?: number,
    basePickupCharge?: number
  ) => {
    const transporter = state.transporters.find((tr) => tr.id === transporterId);
    const nextTrips = state.transportTrips.map((trip) =>
      trip.id === tripId
        ? {
            ...trip,
            transporterId,
            vehicleType: transporter?.vehicleType ?? trip.vehicleType,
            basePickupCharge: basePickupCharge ?? trip.basePickupCharge,
            fare: fareOverride ?? trip.fare,
            status: "arriving" as const,
          }
        : trip
    );
    writeState({
      ...state,
      transportTrips: nextTrips,
    });
    const updated = nextTrips.find((tr) => tr.id === tripId);
    if (updated) void syncTransportTripToSupabase(updated);
  };

  const acceptPooledTrips = (
    tripIds: string[],
    transporterId: string,
    summary: { basePickupCharge: number; totalFare: number }
  ) => {
    if (tripIds.length < 2 || tripIds.length > 3) return;
    const transporter = state.transporters.find((tr) => tr.id === transporterId);
    const poolId = `POOL-${String(Date.now()).slice(-4)}`;
    const targetTrips = state.transportTrips.filter((tr) =>
      tripIds.includes(tr.id)
    );
    const totalKm = Math.max(
      1,
      targetTrips.reduce((sum, tr) => sum + tr.kmDistance, 0)
    );

    let allocated = 0;
    const fareById = new Map<string, number>();
    targetTrips.forEach((tr, idx) => {
      if (idx === targetTrips.length - 1) {
        fareById.set(tr.id, Math.max(1, summary.totalFare - allocated));
      } else {
        const share = Math.round((summary.totalFare * tr.kmDistance) / totalKm);
        allocated += share;
        fareById.set(tr.id, share);
      }
    });

    const nextTrips = state.transportTrips.map((trip) =>
      tripIds.includes(trip.id)
        ? {
            ...trip,
            poolId,
            transporterId,
            vehicleType: transporter?.vehicleType ?? trip.vehicleType,
            basePickupCharge: summary.basePickupCharge,
            fare: fareById.get(trip.id) ?? trip.fare,
            status: "arriving" as const,
          }
        : trip
    );

    writeState({
      ...state,
      transportTrips: nextTrips,
    });
    nextTrips
      .filter((tr) => tripIds.includes(tr.id))
      .forEach((tr) => void syncTransportTripToSupabase(tr));
  };

  const declineTripRequest = (tripId: string, transporterId: string) => {
    writeState({
      ...state,
      transportTrips: state.transportTrips.map((trip) =>
        trip.id === tripId
          ? {
              ...trip,
              declinedByIds: [...(trip.declinedByIds ?? []), transporterId],
            }
          : trip
      ),
    });
  };

  const advanceTripWithOtp = (
    tripId: string,
    enteredOtp: string
  ): AuthResult<TransportTrip> => {
    const target = state.transportTrips.find((tr) => tr.id === tripId);
    if (!target) {
      return { ok: false, errorCode: "required_fields" };
    }
    if (enteredOtp.trim() !== target.pickupOtp) {
      return { ok: false, errorCode: "invalid_pickup_otp" };
    }
    const updatedTrip: TransportTrip = {
      ...target,
      status: "in_transit",
    };
    const nextOrders = target.orderId
      ? state.marketerOrders.map((ord) =>
          ord.id === target.orderId
            ? { ...ord, status: "in_transit" as const }
            : ord
        )
      : state.marketerOrders;

    writeState({
      ...state,
      transportTrips: state.transportTrips.map((tr) =>
        tr.id === tripId ? updatedTrip : tr
      ),
      marketerOrders: nextOrders,
    });
    void syncTransportTripToSupabase(updatedTrip);
    if (target.orderId) {
      const updatedOrd = nextOrders.find((o) => o.id === target.orderId);
      if (updatedOrd) void syncMarketerOrderToSupabase(updatedOrd);
    }
    return { ok: true, data: updatedTrip };
  };

  const markTripDelivered = (
    tripId: string,
    qualityProof?: { passed: boolean; photoRef: string }
  ) => {
    const target = state.transportTrips.find((tr) => tr.id === tripId);
    const passed = qualityProof?.passed ?? true;
    const photoRef =
      qualityProof?.photoRef?.trim() || `PROOF-DEL-${tripId.slice(-4)}.jpg`;

    const nextTrips = state.transportTrips.map((tr) =>
      tr.id === tripId
        ? {
            ...tr,
            status: "delivered" as const,
            qualityCheckPassed: passed,
            deliveryPhotoRef: photoRef,
          }
        : tr
    );
    const nextOrders = target?.orderId
      ? state.marketerOrders.map((ord) =>
          ord.id === target.orderId
            ? {
                ...ord,
                status: "delivered" as const,
                transporterQualityChecked: passed,
                deliveryPhotoRef: photoRef,
              }
            : ord
        )
      : state.marketerOrders;

    writeState({
      ...state,
      transportTrips: nextTrips,
      marketerOrders: nextOrders,
    });
    const deliveredTrip = nextTrips.find((tr) => tr.id === tripId);
    if (deliveredTrip) void syncTransportTripToSupabase(deliveredTrip);
    if (target?.orderId) {
      const updatedOrd = nextOrders.find((o) => o.id === target.orderId);
      if (updatedOrd) void syncMarketerOrderToSupabase(updatedOrd);
    }
  };

  const triggerTripSos = (tripId: string) => {
    const nextTrips = state.transportTrips.map((tr) =>
      tr.id === tripId
        ? { ...tr, sosAlert: true, sosTriggeredAt: new Date().toISOString() }
        : tr
    );
    writeState({
      ...state,
      transportTrips: nextTrips,
    });
    const sosTrip = nextTrips.find((tr) => tr.id === tripId);
    if (sosTrip) void syncTransportTripToSupabase(sosTrip);
  };

  const createMarketerOrder = (input: {
    marketerId: string;
    listingId: string;
    quantityKg: number;
    transportMode:
      | "farmer_provided"
      | "sevabot_transporter"
      | "farmer_requested";
    vehicleType?: string;
    kmDistance?: number;
    transportFare?: number;
    deliveryAddress?: string;
  }): AuthResult<MarketerOrder> => {
    const listing = state.cropListings.find((c) => c.id === input.listingId);
    if (!listing) {
      return { ok: false, errorCode: "required_fields" };
    }
    const qty = Math.min(
      listing.availableQuantityKg,
      Math.max(1, Number(input.quantityKg) || 1)
    );
    const cropTotal = qty * listing.expectedPricePerKg;
    const status =
      input.transportMode === "farmer_requested"
        ? "pending_farmer_price"
        : "ready_for_payment";

    const newOrder: MarketerOrder = {
      id: `ord-${Date.now()}`,
      marketerId: input.marketerId,
      farmerId: listing.farmerId,
      cropListingId: listing.id,
      cropName: listing.cropName,
      quantityKg: qty,
      agreedPricePerKg: listing.expectedPricePerKg,
      totalAmount: cropTotal,
      transportMode: input.transportMode,
      vehicleType: input.vehicleType,
      kmDistance: input.kmDistance,
      transportFare: input.transportFare,
      deliveryAddress: input.deliveryAddress,
      status,
      escrowStatus: "not_funded",
      createdAt: new Date().toISOString(),
    };

    const nextListings = state.cropListings.map((c) =>
      c.id === listing.id
        ? { ...c, isOfflineSaleLocked: true, lockedOrderId: newOrder.id }
        : c
    );
    writeState({
      ...state,
      marketerOrders: [newOrder, ...state.marketerOrders],
      cropListings: nextListings,
    });
    void syncMarketerOrderToSupabase(newOrder);
    const lockedCrop = nextListings.find((c) => c.id === listing.id);
    if (lockedCrop) {
      void syncOrderCropListingLockViaServer({
        listingId: lockedCrop.id,
        orderId: newOrder.id,
        isOfflineSaleLocked: true,
      });
    }
    return { ok: true, data: newOrder };
  };

  const payMarketerOrder = (
    orderId: string,
    paymentMethod: "UPI" | "Card" | "NetBanking"
  ): AuthResult<MarketerOrder> => {
    const order = state.marketerOrders.find((o) => o.id === orderId);
    if (!order || order.status !== "ready_for_payment") {
      return { ok: false, errorCode: "required_fields" };
    }
    const marketer = state.marketers.find((m) => m.id === order.marketerId);
    const farmer = state.farmers.find((f) => f.id === order.farmerId);
    const rate =
      state.kmRates.find((r) => r.vehicleType === order.vehicleType) ??
      state.kmRates[0];
    const transportFare = order.transportFare ?? 0;
    const grandTotal = order.totalAmount + transportFare;

    const updatedOrder: MarketerOrder = {
      ...order,
      status: "paid",
      escrowStatus: "escrow_hold",
      paymentMethod,
    };

    const paymentLog: OnlinePaymentLog = {
      id: `pay-${Date.now()}`,
      referenceId: `pay_Rzp${String(Date.now()).slice(-6)}`,
      orderId: order.id,
      payerName: marketer?.businessName ?? "Marketer",
      payerRole: "marketer",
      purpose: `Order #${order.id.slice(-4)} · ${order.cropName} (${order.quantityKg} kg)`,
      amountInr: grandTotal,
      method: paymentMethod,
      payoutTo: `${farmer?.fullName ?? "Farmer"} (${farmer?.bankName ?? "Bank"}) [Escrow Hold]`,
      status: "escrow_hold",
      createdAt: new Date().toISOString(),
    };

    const nextTrips = [...state.transportTrips];
    let createdTrip: TransportTrip | null = null;
    if (
      order.transportMode === "sevabot_transporter" ||
      order.transportMode === "farmer_requested"
    ) {
      const otp = String(Math.floor(1000 + Math.random() * 9000));
      createdTrip = {
        id: `trip-${Date.now()}`,
        orderId: order.id,
        farmerId: order.farmerId,
        vehicleType: order.vehicleType ?? "Mini Truck",
        pickupLocation: `${farmer?.city ?? "Farm Gate"}, ${farmer?.state ?? "Tamil Nadu"}`,
        dropLocation:
          order.deliveryAddress || marketer?.deliveryAddress || "Buyer Store",
        cropName: order.cropName,
        weightKg: order.quantityKg,
        kmDistance: order.kmDistance ?? 20,
        basePickupCharge: rate?.baseFare ?? 200,
        fare: transportFare || (rate ? rate.baseFare + 20 * rate.ratePerKm : 680),
        pickupOtp: otp,
        status: "requested",
        sosAlert: false,
      };
      nextTrips.unshift(createdTrip);
    }

    const nextListings = state.cropListings.map((c) =>
      c.id === order.cropListingId
        ? {
            ...c,
            availableQuantityKg: Math.max(
              0,
              c.availableQuantityKg - order.quantityKg
            ),
            isOfflineSaleLocked: true,
            lockedOrderId: order.id,
          }
        : c
    );

    writeState({
      ...state,
      marketerOrders: state.marketerOrders.map((o) =>
        o.id === orderId ? updatedOrder : o
      ),
      cropListings: nextListings,
      paymentLogs: [paymentLog, ...state.paymentLogs],
      transportTrips: nextTrips,
    });

    void syncMarketerOrderToSupabase(updatedOrder);
    const updatedCrop = nextListings.find((c) => c.id === order.cropListingId);
    if (updatedCrop) {
      void syncOrderCropListingLockViaServer({
        listingId: updatedCrop.id,
        orderId: order.id,
        isOfflineSaleLocked: true,
        availableQuantityKg: updatedCrop.availableQuantityKg,
      });
    }
    if (createdTrip) void syncTransportTripToSupabase(createdTrip);

    return { ok: true, data: updatedOrder };
  };

  const verifyMarketerDeliveryAndReleaseEscrow = (orderId: string) => {
    const order = state.marketerOrders.find((o) => o.id === orderId);
    if (!order || order.escrowStatus !== "escrow_hold") return;
    const nowIso = new Date().toISOString();
    const farmer = state.farmers.find((f) => f.id === order.farmerId);

    const nextOrders = state.marketerOrders.map((ord) =>
      ord.id === orderId
        ? {
            ...ord,
            status: "delivered" as const,
            buyerDeliveryVerified: true,
            escrowStatus: "released" as const,
            escrowReleasedAt: nowIso,
          }
        : ord
    );
    const nextListings = state.cropListings.map((c) =>
      c.id === order.cropListingId
        ? { ...c, isOfflineSaleLocked: false, lockedOrderId: undefined }
        : c
    );

    writeState({
      ...state,
      marketerOrders: nextOrders,
      cropListings: nextListings,
      paymentLogs: state.paymentLogs.map((log) =>
        log.orderId === orderId && log.status === "escrow_hold"
          ? {
              ...log,
              status: "settled",
              payoutTo: `${farmer?.fullName ?? "Farmer"} (${farmer?.bankName ?? "Bank"}) [Escrow Released]`,
            }
          : log
      ),
    });

    const releasedOrder = nextOrders.find((o) => o.id === orderId);
    const unlockedCrop = nextListings.find((c) => c.id === order.cropListingId);
    if (releasedOrder) void syncMarketerOrderToSupabase(releasedOrder);
    if (unlockedCrop) {
      void syncOrderCropListingLockViaServer({
        listingId: unlockedCrop.id,
        orderId: order.id,
        isOfflineSaleLocked: false,
      });
    }
  };

  const logoutRole = (
    role: "farmer" | "government" | "transporters" | "marketers" | "admin"
  ) => {
    authGenRef.current += 1;
    logoutGenRef.current += 1;
    invalidateSupabaseSnapshotCache();
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient();
      writeState({
        ...EMPTY_PRODUCTION_STATE,
        kmRates: BASE_STATE.kmRates,
        sessions: { ...EMPTY_PRODUCTION_STATE.sessions },
      });
      const tasks: Array<Promise<unknown>> = [];
      if (role === "admin" || role === "government") {
        tasks.push(clearPinSessionCookieClient(role));
      }
      if (sb) {
        tasks.push(sb.auth.signOut().catch(() => {}));
      }
      void Promise.allSettled(tasks);
      return;
    }
    const latest = readSnapshot();
    const nextSessions = { ...latest.sessions };
    if (role === "farmer") nextSessions.farmerId = null;
    if (role === "government") nextSessions.govtEmail = null;
    if (role === "transporters") nextSessions.transporterId = null;
    if (role === "marketers") nextSessions.marketerId = null;
    if (role === "admin") nextSessions.adminId = null;
    writeState({ ...latest, sessions: nextSessions });
  };

  const resetDemoData = () => {
    if (isSupabaseConfigured) return;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors.
      }
    }
    writeState(SEED_STATE);
  };

  const activeFarmer = useMemo(
    () => state.farmers.find((f) => f.id === state.sessions.farmerId) ?? null,
    [state.farmers, state.sessions.farmerId]
  );
  const activeGovt = useMemo(
    () =>
      state.govtAllowlist.find(
        (g) =>
          g.email.toLowerCase() === state.sessions.govtEmail?.toLowerCase()
      ) ?? null,
    [state.govtAllowlist, state.sessions.govtEmail]
  );
  const activeTransporter = useMemo(
    () =>
      state.transporters.find((t) => t.id === state.sessions.transporterId) ??
      null,
    [state.transporters, state.sessions.transporterId]
  );
  const activeMarketer = useMemo(
    () =>
      state.marketers.find((m) => m.id === state.sessions.marketerId) ?? null,
    [state.marketers, state.sessions.marketerId]
  );
  const activeAdmin = useMemo(
    () => state.admins.find((a) => a.id === state.sessions.adminId) ?? null,
    [state.admins, state.sessions.adminId]
  );

  const actionsMap = {
    isCurrentGovtDeviceTrusted,
    verifyOtpCode,
    sendPhoneOtp,
    verifyPhoneOtp,
    signUpWithEmailPassword,
    resendVerificationEmail,
    provisionAccountViaAdmin,
    loginWithEmailPassword,
    loginRoleFromSupabase,
    eventDemoLogin,
    registerFarmer,
    loginFarmerByPhone,
    checkGovtEmail,
    checkGovtEmailAsync,
    sendGovtEmailOtp,
    verifyGovtEmailOtp,
    trustGovtDevice,
    verifyGovtPin,
    verifyGovtPinAsync,
    unlockGovtDemoLock,
    addGovtOfficial,
    removeGovtOfficial,
    registerTransporter,
    loginTransporterByPhone,
    registerMarketer,
    loginMarketerByPhone,
    loginAdmin,
    loginAdminAsync,
    setVerificationStatus,
    updateKmRate,
    resolveUserReport,
    resolveTripSos,
    acknowledgeOverproduction,
    updateFarmerLand,
    toggleFarmerNotifications,
    addCropListing,
    renewCropListing,
    deleteCropListing,
    acceptMarketerTransportRequest,
    cancelMarketerOrderByFarmer,
    subscribeFarmerAiPlan,
    bookFarmerTransport,
    submitUserReport,
    toggleTransporterOnline,
    acceptTripRequest,
    acceptPooledTrips,
    declineTripRequest,
    advanceTripWithOtp,
    markTripDelivered,
    triggerTripSos,
    createMarketerOrder,
    payMarketerOrder,
    verifyMarketerDeliveryAndReleaseEscrow,
    logoutRole,
    resetDemoData,
  };

  const actionsRef = useRef(actionsMap);
  useLayoutEffect(() => {
    actionsRef.current = actionsMap;
  });

  const stableLogoutRole = useCallback(
    (role: "farmer" | "government" | "transporters" | "marketers" | "admin") =>
      actionsRef.current.logoutRole(role),
    []
  );

  const stableActions = useMemo(
    () => ({
      isCurrentGovtDeviceTrusted: (email: string) =>
        actionsRef.current.isCurrentGovtDeviceTrusted(email),
      verifyOtpCode: (otp: string) => actionsRef.current.verifyOtpCode(otp),
      sendPhoneOtp: (phone: string) => actionsRef.current.sendPhoneOtp(phone),
      verifyPhoneOtp: (phone: string, token: string) =>
        actionsRef.current.verifyPhoneOtp(phone, token),
      signUpWithEmailPassword: (
        email: string,
        password: string,
        redirectPath?: string
      ) =>
        actionsRef.current.signUpWithEmailPassword(
          email,
          password,
          redirectPath
        ),
      resendVerificationEmail: (email: string, redirectPath?: string) =>
        actionsRef.current.resendVerificationEmail(email, redirectPath),
      provisionAccountViaAdmin: (input: {
        role: "government" | "farmer" | "transporter" | "marketer";
        email: string;
        password: string;
        fullName: string;
        phone?: string;
        designation?: string;
        district?: string;
        securityPin?: string;
      }) => actionsRef.current.provisionAccountViaAdmin(input),
      loginWithEmailPassword: (
        role: "farmer" | "transporter" | "marketer",
        email: string,
        password: string
      ) => actionsRef.current.loginWithEmailPassword(role, email, password),
      loginRoleFromSupabase: (role: "farmer" | "transporter" | "marketer") =>
        actionsRef.current.loginRoleFromSupabase(role),
      eventDemoLogin: (
        role: "farmer" | "marketer" | "transporter" | "government" | "admin",
        email: string,
        password: string
      ) => actionsRef.current.eventDemoLogin(role, email, password),
      registerFarmer: (input: FarmerSignUpInput) =>
        actionsRef.current.registerFarmer(input),
      loginFarmerByPhone: (phone: string) =>
        actionsRef.current.loginFarmerByPhone(phone),
      checkGovtEmail: (email: string) =>
        actionsRef.current.checkGovtEmail(email),
      checkGovtEmailAsync: (email: string) =>
        actionsRef.current.checkGovtEmailAsync(email),
      sendGovtEmailOtp: (email: string) =>
        actionsRef.current.sendGovtEmailOtp(email),
      verifyGovtEmailOtp: (email: string, token: string) =>
        actionsRef.current.verifyGovtEmailOtp(email, token),
      trustGovtDevice: (email: string) =>
        actionsRef.current.trustGovtDevice(email),
      verifyGovtPin: (email: string, pin: string) =>
        actionsRef.current.verifyGovtPin(email, pin),
      verifyGovtPinAsync: (email: string, pin: string) =>
        actionsRef.current.verifyGovtPinAsync(email, pin),
      unlockGovtDemoLock: (email: string) =>
        actionsRef.current.unlockGovtDemoLock(email),
      addGovtOfficial: (input: AddGovtOfficialInput) =>
        actionsRef.current.addGovtOfficial(input),
      removeGovtOfficial: (id: string) =>
        actionsRef.current.removeGovtOfficial(id),
      registerTransporter: (input: TransporterSignUpInput) =>
        actionsRef.current.registerTransporter(input),
      loginTransporterByPhone: (phone: string) =>
        actionsRef.current.loginTransporterByPhone(phone),
      registerMarketer: (input: MarketerSignUpInput) =>
        actionsRef.current.registerMarketer(input),
      loginMarketerByPhone: (phone: string) =>
        actionsRef.current.loginMarketerByPhone(phone),
      loginAdmin: (identifier: string, password: string, pin: string) =>
        actionsRef.current.loginAdmin(identifier, password, pin),
      loginAdminAsync: (identifier: string, password: string, pin: string) =>
        actionsRef.current.loginAdminAsync(identifier, password, pin),
      setVerificationStatus: (
        role: "farmer" | "transporter" | "marketer",
        id: string,
        status: VerificationStatus,
        rejectionReason?: string
      ) =>
        actionsRef.current.setVerificationStatus(
          role,
          id,
          status,
          rejectionReason
        ),
      updateKmRate: (id: string, baseFare: number, ratePerKm: number) =>
        actionsRef.current.updateKmRate(id, baseFare, ratePerKm),
      resolveUserReport: (id: string) =>
        actionsRef.current.resolveUserReport(id),
      resolveTripSos: (tripId: string) =>
        actionsRef.current.resolveTripSos(tripId),
      acknowledgeOverproduction: (alertId: string) =>
        actionsRef.current.acknowledgeOverproduction(alertId),
      updateFarmerLand: (
        farmerId: string,
        input: {
          totalAcres: number;
          cents: number;
          landInUse: number;
          district: string;
          primaryCrops: string[];
        }
      ) => actionsRef.current.updateFarmerLand(farmerId, input),
      toggleFarmerNotifications: (farmerId: string) =>
        actionsRef.current.toggleFarmerNotifications(farmerId),
      addCropListing: (input: {
        farmerId: string;
        cropName: string;
        availableQuantityKg: number;
        expectedPricePerKg: number;
        district: string;
        transportAvailable: boolean;
        expiresAt: string;
      }) => actionsRef.current.addCropListing(input),
      renewCropListing: (listingId: string, hours?: number) =>
        actionsRef.current.renewCropListing(listingId, hours),
      deleteCropListing: (listingId: string) =>
        actionsRef.current.deleteCropListing(listingId),
      acceptMarketerTransportRequest: (
        orderId: string,
        updatedPricePerKg: number
      ) =>
        actionsRef.current.acceptMarketerTransportRequest(
          orderId,
          updatedPricePerKg
        ),
      cancelMarketerOrderByFarmer: (orderId: string) =>
        actionsRef.current.cancelMarketerOrderByFarmer(orderId),
      subscribeFarmerAiPlan: (
        farmerId: string,
        planName: string,
        amountInr: number,
        paymentMethod: "UPI" | "Card" | "NetBanking"
      ) =>
        actionsRef.current.subscribeFarmerAiPlan(
          farmerId,
          planName,
          amountInr,
          paymentMethod
        ),
      bookFarmerTransport: (input: {
        farmerId: string;
        pickupLocation: string;
        dropLocation: string;
        cropName: string;
        weightKg: number;
        vehicleType: string;
        kmDistance: number;
        basePickupCharge: number;
        fare: number;
        paymentMethod: "UPI" | "Card" | "NetBanking";
      }) => actionsRef.current.bookFarmerTransport(input),
      submitUserReport: (input: {
        reporterRole: "farmer" | "transporter" | "marketer" | "government";
        reporterName: string;
        reporterPhone: string;
        reporterEmail?: string;
        title: string;
        description: string;
      }) => actionsRef.current.submitUserReport(input),
      toggleTransporterOnline: (transporterId: string) =>
        actionsRef.current.toggleTransporterOnline(transporterId),
      acceptTripRequest: (
        tripId: string,
        transporterId: string,
        fareOverride?: number,
        basePickupCharge?: number
      ) =>
        actionsRef.current.acceptTripRequest(
          tripId,
          transporterId,
          fareOverride,
          basePickupCharge
        ),
      acceptPooledTrips: (
        tripIds: string[],
        transporterId: string,
        summary: { basePickupCharge: number; totalFare: number }
      ) => actionsRef.current.acceptPooledTrips(tripIds, transporterId, summary),
      declineTripRequest: (tripId: string, transporterId: string) =>
        actionsRef.current.declineTripRequest(tripId, transporterId),
      advanceTripWithOtp: (tripId: string, enteredOtp: string) =>
        actionsRef.current.advanceTripWithOtp(tripId, enteredOtp),
      markTripDelivered: (
        tripId: string,
        qualityProof?: { passed: boolean; photoRef: string }
      ) => actionsRef.current.markTripDelivered(tripId, qualityProof),
      triggerTripSos: (tripId: string) =>
        actionsRef.current.triggerTripSos(tripId),
      createMarketerOrder: (input: {
        marketerId: string;
        listingId: string;
        quantityKg: number;
        transportMode:
          | "farmer_provided"
          | "sevabot_transporter"
          | "farmer_requested";
        vehicleType?: string;
        kmDistance?: number;
        transportFare?: number;
        deliveryAddress?: string;
      }) => actionsRef.current.createMarketerOrder(input),
      payMarketerOrder: (
        orderId: string,
        paymentMethod: "UPI" | "Card" | "NetBanking"
      ) => actionsRef.current.payMarketerOrder(orderId, paymentMethod),
      verifyMarketerDeliveryAndReleaseEscrow: (orderId: string) =>
        actionsRef.current.verifyMarketerDeliveryAndReleaseEscrow(orderId),
      logoutRole: stableLogoutRole,
      resetDemoData: () => actionsRef.current.resetDemoData(),
    }),
    [stableLogoutRole]
  );

  const contextValue = useMemo<StoreContextValue>(
    () => ({
      state,
      syncError,
      clearSyncError,
      refreshLiveData,
      activeFarmer,
      activeGovt,
      activeTransporter,
      activeMarketer,
      activeAdmin,
      ...stableActions,
    }),
    [
      state,
      syncError,
      clearSyncError,
      refreshLiveData,
      activeFarmer,
      activeGovt,
      activeTransporter,
      activeMarketer,
      activeAdmin,
      stableActions,
    ]
  );

  return (
    <StoreContext.Provider value={contextValue}>
      {children}
      {syncError && (
        <div
          role="alert"
          className="fixed bottom-4 right-4 z-50 flex max-w-md items-start gap-3 rounded-2xl border border-[#FCA5A5] bg-[#06140F] px-4 py-3 text-xs font-semibold text-white shadow-xl"
        >
          <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-[#EF4444]" />
          <div className="flex-1 leading-relaxed">
            <div className="font-extrabold text-[#FCA5A5]">
              Database Sync Error
            </div>
            <div className="mt-0.5 text-[#F4F8F5]">{syncError}</div>
          </div>
          <button
            type="button"
            onClick={clearSyncError}
            className="shrink-0 rounded-lg border border-white/20 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-white/10 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
