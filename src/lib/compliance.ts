import type { KmRate, TransportTrip } from "@/lib/types";

/**
 * Masks any 12-digit Aadhaar input so only the last 4 digits are retained
 * (`XXXX-XXXX-1234`), aligned with UIDAI & DPDP Act data minimization rules.
 */
export function maskAadhaarNumber(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  if (/^XXXX-XXXX-\d{4}$/.test(trimmed)) {
    return trimmed;
  }
  const digits = raw.replace(/\D/g, "");
  const last4 = digits.slice(-4).padStart(4, "0");
  return `XXXX-XXXX-${last4}`;
}

/**
 * Masks Aadhaar if 12 digits are provided; otherwise returns uppercase PAN.
 */
export function maskAadhaarOrPan(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  if (/^XXXX-XXXX-\d{4}$/.test(trimmed)) {
    return trimmed;
  }
  const digitsOnly = trimmed.replace(/[\s-]/g, "");
  if (/^\d{12}$/.test(digitsOnly)) {
    return maskAadhaarNumber(digitsOnly);
  }
  return trimmed;
}

/**
 * Creates a non-PII verification reference ID for UIDAI / DigiLocker audit logs.
 */
export function createVerificationRefId(seed?: string): string {
  const token =
    seed?.replace(/[^A-Z0-9]/gi, "").toUpperCase() ||
    `${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
  return `UID-REF-${token}`;
}

export function isListingExpired(expiresAt: string, nowMs = Date.now()): boolean {
  const parsed = Date.parse(expiresAt);
  if (Number.isNaN(parsed)) return false;
  return parsed <= nowMs;
}

export function getFutureDateInputValue(hours: number): string {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString().slice(0, 10);
}

export function computeExpiryIso(
  presetHours: 48 | 72 | 168 | null,
  customDate: string
): string {
  if (presetHours) {
    return new Date(Date.now() + presetHours * 3600 * 1000).toISOString();
  }
  return new Date(`${customDate}T23:59:59`).toISOString();
}

export function computeTripFare(
  rate: Pick<KmRate, "baseFare" | "ratePerKm"> | undefined,
  kmDistance: number
): number {
  const basePickup = rate?.baseFare ?? 200;
  const perKm = rate?.ratePerKm ?? 24;
  return Math.round(basePickup + Math.max(1, kmDistance) * perKm);
}

export function computePooledRouteSummary(
  trips: TransportTrip[],
  rate: Pick<KmRate, "baseFare" | "ratePerKm"> | undefined
) {
  const basePickupCharge = rate?.baseFare ?? 200;
  const ratePerKm = rate?.ratePerKm ?? 24;
  const combinedKm = trips.reduce((sum, trip) => sum + trip.kmDistance, 0);
  const totalWeightKg = trips.reduce((sum, trip) => sum + trip.weightKg, 0);
  const totalFare = Math.round(basePickupCharge + combinedKm * ratePerKm);
  return {
    basePickupCharge,
    ratePerKm,
    combinedKm,
    totalWeightKg,
    totalFare,
  };
}
