"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  CheckSquare,
  History,
  KeyRound,
  Layers,
  LogOut,
  MapPin,
  Navigation,
  Power,
  ShieldAlert,
  ShieldCheck,
  Square,
  Truck,
  Wallet,
  XCircle,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ErrorBanner, formatAuthError } from "@/components/auth/AuthPrimitives";
import { computePooledRouteSummary, computeTripFare } from "@/lib/compliance";
import { useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import type { TransporterAccount } from "@/lib/types";

type TransporterTab = "requests" | "activeTrip" | "earnings";

export function TransporterDashboard({
  transporter,
}: {
  transporter: TransporterAccount;
}) {
  const { t } = useTranslation();
  const {
    state,
    toggleTransporterOnline,
    acceptTripRequest,
    acceptPooledTrips,
    declineTripRequest,
    advanceTripWithOtp,
    markTripDelivered,
    triggerTripSos,
    logoutRole,
  } = useStore();

  const td = t.transporterDashboard;
  const [activeTab, setActiveTab] = useState<TransporterTab>("requests");
  const [selectedPoolIds, setSelectedPoolIds] = useState<string[]>([]);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [otpError, setOtpError] = useState<string | null>(null);
  const [qualityChecked, setQualityChecked] = useState<Record<string, boolean>>(
    {}
  );
  const [photoProofs, setPhotoProofs] = useState<Record<string, string>>({});

  // Driver's Admin KM rate
  const driverRate =
    state.kmRates.find((r) => r.vehicleType === transporter.vehicleType) ??
    state.kmRates[0];

  const incomingRequests = state.transportTrips.filter(
    (trip) =>
      trip.status === "requested" &&
      !(trip.declinedByIds ?? []).includes(transporter.id)
  );

  const selectedPoolTrips = incomingRequests.filter((tr) =>
    selectedPoolIds.includes(tr.id)
  );
  const poolSummary = computePooledRouteSummary(selectedPoolTrips, driverRate);
  const poolExceedsCapacity =
    poolSummary.totalWeightKg > transporter.vehicleCapacityKg;

  const activeTrips = state.transportTrips.filter(
    (trip) =>
      trip.transporterId === transporter.id &&
      (trip.status === "arriving" || trip.status === "in_transit")
  );

  const completedTrips = state.transportTrips.filter(
    (trip) =>
      trip.transporterId === transporter.id && trip.status === "delivered"
  );

  const penaltyCredits = state.paymentLogs.filter(
    (log) =>
      log.status === "penalty_split" &&
      (log.payoutTo.includes(transporter.fullName) ||
        log.payoutTo.includes("Assigned Transporter"))
  );
  const penaltyCreditsInr = penaltyCredits.reduce(
    (sum, log) => sum + log.amountInr,
    0
  );

  const totalKm = completedTrips.reduce((sum, tr) => sum + tr.kmDistance, 0);
  const totalWallet =
    completedTrips.reduce((sum, tr) => sum + tr.fare, 0) + penaltyCreditsInr;

  const togglePoolSelection = (tripId: string) => {
    setSelectedPoolIds((prev) => {
      if (prev.includes(tripId)) {
        return prev.filter((id) => id !== tripId);
      }
      if (prev.length >= 3) return prev;
      return [...prev, tripId];
    });
  };

  const handleAcceptPool = () => {
    if (
      !transporter.isOnline ||
      selectedPoolTrips.length < 2 ||
      selectedPoolTrips.length > 3
    ) {
      return;
    }
    acceptPooledTrips(
      selectedPoolTrips.map((tr) => tr.id),
      transporter.id,
      {
        basePickupCharge: poolSummary.basePickupCharge,
        totalFare: poolSummary.totalFare,
      }
    );
    setSelectedPoolIds([]);
    setActiveTab("activeTrip");
  };

  const handleVerifyPickupOtp = (e: React.FormEvent, tripId: string) => {
    e.preventDefault();
    const res = advanceTripWithOtp(tripId, otpInputs[tripId] ?? "");
    if (!res.ok) {
      setOtpError(formatAuthError(t, res.errorCode));
      return;
    }
    setOtpError(null);
    setOtpInputs((prev) => ({ ...prev, [tripId]: "" }));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader showBackHome />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {/* Top Driver Profile & Online/Offline Toggle */}
        <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#2D6A4F] text-[#FAF7F0]">
                <Truck className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4332] px-3 py-0.5 text-xs font-bold text-[#FAF7F0]">
                  <BadgeCheck className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                  <span>{t.auth.transporters.verifiedBadge}</span>
                </span>
                <h1 className="mt-1 text-xl font-extrabold text-[#1B261E]">
                  {transporter.fullName}
                </h1>
                <p className="text-xs font-semibold text-[#4C5E52]">
                  {transporter.vehicleType} ({transporter.vehicleCapacityKg} kg)
                  · {transporter.vehicleRc}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => toggleTransporterOnline(transporter.id)}
                className={`inline-flex min-h-12 items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-extrabold shadow-xs transition cursor-pointer ${
                  transporter.isOnline
                    ? "bg-[#1B4332] text-[#FAF7F0] hover:bg-[#245741]"
                    : "border border-[#DFD7C4] bg-white text-[#4C5E52] hover:bg-[#EBE3D2]"
                }`}
              >
                <Power
                  className={`h-4 w-4 ${
                    transporter.isOnline ? "text-[#52B788]" : "text-[#991B1B]"
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {transporter.isOnline ? td.onlineLabel : td.offlineLabel}
                </span>
              </button>

              <button
                type="button"
                onClick={() => logoutRole("transporters")}
                className="inline-flex min-h-12 items-center gap-1.5 rounded-2xl border border-[#DFD7C4] bg-white px-4 text-sm font-bold text-[#1B261E] hover:bg-[#EBE3D2] cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{t.common.logout}</span>
              </button>
            </div>
          </div>

          {/* 3 Main Tabs */}
          <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setActiveTab("requests")}
              className={`flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
                activeTab === "requests"
                  ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                  : "border-[#DFD7C4] bg-[#F4EFE4] text-[#1B261E] hover:bg-[#EBE3D2]"
              }`}
            >
              <span>{td.tabs.requests}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                  activeTab === "requests"
                    ? "bg-[#52B788] text-[#0F291E]"
                    : "bg-[#DFD7C4] text-[#1B261E]"
                }`}
              >
                {incomingRequests.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("activeTrip")}
              className={`flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
                activeTab === "activeTrip"
                  ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                  : "border-[#DFD7C4] bg-[#F4EFE4] text-[#1B261E] hover:bg-[#EBE3D2]"
              }`}
            >
              <span>{td.tabs.activeTrip}</span>
              {activeTrips.length > 0 && (
                <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-xs font-extrabold text-[#92400E]">
                  {activeTrips.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("earnings")}
              className={`flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
                activeTab === "earnings"
                  ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                  : "border-[#DFD7C4] bg-[#F4EFE4] text-[#1B261E] hover:bg-[#EBE3D2]"
              }`}
            >
              <span>{td.tabs.earnings}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                  activeTab === "earnings"
                    ? "bg-[#52B788] text-[#0F291E]"
                    : "bg-[#E5F3EB] text-[#1B4332]"
                }`}
              >
                ₹{totalWallet.toLocaleString("en-IN")}
              </span>
            </button>
          </div>
        </section>

        {/* Tab 1: Live Trip Requests + 2-3 Farmers Route Pooling */}
        {activeTab === "requests" && (
          <section className="space-y-4">
            {!transporter.isOnline && (
              <div className="rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] px-5 py-4 text-sm font-bold text-[#92400E]">
                {td.goOnlinePrompt}
              </div>
            )}

            {/* Pooling Banner */}
            {incomingRequests.length >= 2 && (
              <div className="rounded-3xl border-2 border-[#40916C] bg-[#E5F3EB] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[#1B4332]">
                    <Layers className="h-5 w-5" aria-hidden="true" />
                    <span>{td.requests.poolTitle}</span>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#1B4332]">
                    {selectedPoolTrips.length} / 3 {td.requests.poolSelected}
                  </span>
                </div>
                <p className="text-xs font-medium text-[#2D6A4F]">
                  {td.requests.poolDesc}
                </p>

                {selectedPoolTrips.length >= 2 && (
                  <div className="rounded-2xl border border-[#B7DFC7] bg-white p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-extrabold text-[#1B261E]">
                          {selectedPoolTrips
                            .map((tr) => tr.pickupLocation.split(",")[0])
                            .join(" + ")}{" "}
                          → {selectedPoolTrips[0].dropLocation}
                        </div>
                        <div className="mt-0.5 font-semibold text-[#4C5E52]">
                          {poolSummary.totalWeightKg} /{" "}
                          {transporter.vehicleCapacityKg} kg ·{" "}
                          {poolSummary.combinedKm} km · Base Pickup ₹
                          {poolSummary.basePickupCharge} + {poolSummary.combinedKm}
                          ×₹{poolSummary.ratePerKm}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-[11px] font-bold uppercase text-[#4C5E52]">
                          {td.requests.poolCombinedFare}
                        </div>
                        <div className="text-2xl font-extrabold text-[#1B4332]">
                          ₹{poolSummary.totalFare.toLocaleString("en-IN")}
                        </div>
                      </div>
                    </div>

                    {poolExceedsCapacity && (
                      <div className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B]">
                        {td.requests.poolCapacityWarn}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={!transporter.isOnline || poolExceedsCapacity}
                      onClick={handleAcceptPool}
                      className="min-h-12 w-full rounded-2xl bg-[#1B4332] px-5 text-sm font-extrabold text-[#FAF7F0] hover:bg-[#245741] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      {td.requests.acceptPoolBtn.replace(
                        "{count}",
                        String(selectedPoolTrips.length)
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            {incomingRequests.length === 0 ? (
              <div className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-8 text-center text-sm font-semibold text-[#4C5E52]">
                {td.requests.empty}
              </div>
            ) : (
              incomingRequests.map((trip) => {
                const adminFare = computeTripFare(driverRate, trip.kmDistance);
                const isPooled = selectedPoolIds.includes(trip.id);

                return (
                  <article
                    key={trip.id}
                    className={`rounded-3xl border bg-[#FAF7F0] p-5 sm:p-6 shadow-sm ${
                      isPooled
                        ? "border-2 border-[#1B4332]"
                        : "border-[#DFD7C4]"
                    } ${!transporter.isOnline ? "opacity-65" : ""}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="inline-flex items-center gap-2 rounded-full bg-[#E5F3EB] px-3 py-1 text-xs font-extrabold text-[#1B4332]">
                            <span>
                              {trip.cropName} · {trip.weightKg} kg
                            </span>
                            <span>·</span>
                            <span>{trip.kmDistance} km</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => togglePoolSelection(trip.id)}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition cursor-pointer ${
                              isPooled
                                ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                                : "border-[#B7DFC7] bg-white text-[#1B4332] hover:bg-[#E5F3EB]"
                            }`}
                          >
                            {isPooled ? (
                              <CheckSquare
                                className="h-3.5 w-3.5 text-[#52B788]"
                                aria-hidden="true"
                              />
                            ) : (
                              <Square className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{td.requests.poolToggleBtn}</span>
                          </button>
                        </div>

                        <div className="space-y-1 text-sm">
                          <div className="flex items-center gap-2 font-bold text-[#1B261E]">
                            <MapPin
                              className="h-4 w-4 text-[#40916C]"
                              aria-hidden="true"
                            />
                            <span>
                              {td.requests.pickupLabel}: {trip.pickupLocation}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-bold text-[#1B261E]">
                            <Navigation
                              className="h-4 w-4 text-[#B45309]"
                              aria-hidden="true"
                            />
                            <span>
                              {td.requests.dropLabel}: {trip.dropLocation}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] px-4 py-3 text-right">
                        <div className="text-[11px] font-bold uppercase text-[#1B4332]">
                          {td.requests.kmFareLabel}
                        </div>
                        <div className="text-2xl font-extrabold text-[#1B4332]">
                          ₹{adminFare.toLocaleString("en-IN")}
                        </div>
                        {driverRate && (
                          <div className="text-[11px] text-[#4C5E52]">
                            {td.requests.basePickupShort} ₹{driverRate.baseFare}{" "}
                            + {trip.kmDistance}×₹{driverRate.ratePerKm}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={!transporter.isOnline}
                        onClick={() => {
                          acceptTripRequest(
                            trip.id,
                            transporter.id,
                            adminFare,
                            driverRate?.baseFare ?? 200
                          );
                          setActiveTab("activeTrip");
                        }}
                        className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-5 text-sm font-extrabold text-[#FAF7F0] hover:bg-[#245741] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2
                          className="h-4 w-4 text-[#52B788]"
                          aria-hidden="true"
                        />
                        <span>{td.requests.acceptBtn}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          declineTripRequest(trip.id, transporter.id)
                        }
                        className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-[#DFD7C4] bg-white px-5 text-sm font-bold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        <span>{td.requests.declineBtn}</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        )}

        {/* Tab 2: Active Trip Stepper + OTP + Quality/Photo Delivery Check + SOS */}
        {activeTab === "activeTrip" && (
          <section className="space-y-4">
            {activeTrips.length === 0 ? (
              <div className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-8 text-center text-sm font-semibold text-[#4C5E52]">
                {td.active.empty}
              </div>
            ) : (
              activeTrips.map((activeTrip) => {
                const isQualityOk = Boolean(qualityChecked[activeTrip.id]);
                const photoName = photoProofs[activeTrip.id] ?? "";
                const canMarkDelivered = isQualityOk && Boolean(photoName);

                return (
                  <div
                    key={activeTrip.id}
                    className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm space-y-5"
                  >
                    {activeTrip.sosAlert && (
                      <div className="flex items-center gap-2.5 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-extrabold text-[#991B1B]">
                        <ShieldAlert
                          className="h-5 w-5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{td.active.sosActiveBanner}</span>
                      </div>
                    )}

                    {/* 4-Step Progress Bar */}
                    <div className="grid grid-cols-2 gap-2 text-center text-xs font-extrabold sm:grid-cols-4">
                      {[
                        {
                          label: td.active.steps.arriving,
                          done: true,
                        },
                        {
                          label: td.active.steps.otp,
                          done: activeTrip.status === "in_transit",
                        },
                        {
                          label: td.active.steps.inTransit,
                          done: activeTrip.status === "in_transit",
                        },
                        {
                          label: td.active.steps.delivered,
                          done: false,
                        },
                      ].map((step) => (
                        <div
                          key={step.label}
                          className={`rounded-xl border px-2 py-2.5 ${
                            step.done
                              ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                              : "border-[#DFD7C4] bg-white text-[#4C5E52]"
                          }`}
                        >
                          {step.label}
                        </div>
                      ))}
                    </div>

                    {/* Route Summary */}
                    <div className="rounded-2xl border border-[#DFD7C4] bg-white p-4 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-extrabold text-[#1B261E]">
                            {activeTrip.cropName} ({activeTrip.weightKg} kg)
                          </span>
                          {activeTrip.poolId && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#92400E]">
                              <Layers className="h-3 w-3" aria-hidden="true" />
                              {activeTrip.poolId}
                            </span>
                          )}
                        </div>
                        <span className="rounded-full bg-[#E5F3EB] px-3 py-1 text-xs font-extrabold text-[#1B4332]">
                          {activeTrip.kmDistance} km · ₹{activeTrip.fare}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[#4C5E52]">
                        {activeTrip.pickupLocation} → {activeTrip.dropLocation}
                      </div>
                    </div>

                    {/* OTP Step or Quality/Photo Check + Delivery */}
                    {activeTrip.status === "arriving" ? (
                      <form
                        onSubmit={(e) =>
                          handleVerifyPickupOtp(e, activeTrip.id)
                        }
                        className="rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] p-5 space-y-3"
                      >
                        <label className="flex items-center gap-2 text-sm font-extrabold text-[#1B4332]">
                          <KeyRound className="h-4 w-4" aria-hidden="true" />
                          <span>{td.active.enterOtpLabel}</span>
                        </label>
                        {!isSupabaseConfigured && (
                          <div className="text-xs font-bold text-[#2D6A4F]">
                            {td.active.otpDemoHint} {activeTrip.pickupOtp}
                          </div>
                        )}

                        <ErrorBanner message={otpError} />

                        <div className="flex flex-col gap-2.5 sm:flex-row">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            value={otpInputs[activeTrip.id] ?? ""}
                            onChange={(e) =>
                              setOtpInputs((prev) => ({
                                ...prev,
                                [activeTrip.id]: e.target.value
                                  .replace(/\D/g, "")
                                  .slice(0, 4),
                              }))
                            }
                            placeholder="••••"
                            className="min-h-12 flex-1 rounded-2xl border border-[#CFC5B0] bg-white px-4 text-lg font-extrabold tracking-widest text-[#1B261E] focus:border-[#1B4332] focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="min-h-12 rounded-2xl bg-[#1B4332] px-6 text-sm font-extrabold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
                          >
                            {td.active.verifyOtpBtn}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] p-5 space-y-4">
                        <div className="flex items-center gap-2 text-sm font-extrabold text-[#1B4332]">
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          <span>{td.active.deliveryCheckTitle}</span>
                        </div>

                        <label className="flex items-center gap-2.5 rounded-xl border border-[#DFD7C4] bg-white px-4 py-3 text-xs font-bold text-[#1B261E] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isQualityOk}
                            onChange={(e) =>
                              setQualityChecked((prev) => ({
                                ...prev,
                                [activeTrip.id]: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 accent-[#1B4332]"
                          />
                          <span>{td.active.qualityCheckLabel}</span>
                        </label>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPhotoProofs((prev) => ({
                                ...prev,
                                [activeTrip.id]: `CAM-PROOF-${activeTrip.id.slice(-4)}.jpg`,
                              }))
                            }
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#1B4332] bg-white px-4 text-xs font-extrabold text-[#1B4332] hover:bg-[#FAF7F0] cursor-pointer"
                          >
                            <Camera className="h-4 w-4" aria-hidden="true" />
                            <span>{td.active.capturePhotoBtn}</span>
                          </button>

                          <label className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#DFD7C4] bg-white px-3.5 text-xs font-bold text-[#4C5E52] cursor-pointer">
                            <span>{td.active.uploadPhotoLabel}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setPhotoProofs((prev) => ({
                                    ...prev,
                                    [activeTrip.id]: file.name,
                                  }));
                                }
                              }}
                            />
                          </label>

                          {photoName && (
                            <span className="rounded-full bg-[#1B4332] px-3 py-1 text-xs font-bold text-[#FAF7F0]">
                              {photoName}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={!canMarkDelivered}
                          onClick={() => {
                            markTripDelivered(activeTrip.id, {
                              passed: isQualityOk,
                              photoRef: photoName,
                            });
                            setActiveTab("earnings");
                          }}
                          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-6 text-base font-extrabold text-[#FAF7F0] shadow-sm hover:bg-[#245741] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2
                            className="h-5 w-5 text-[#52B788]"
                            aria-hidden="true"
                          />
                          <span>{td.active.markDeliveredBtn}</span>
                        </button>
                      </div>
                    )}

                    {/* Prominent Red SOS Safety Button */}
                    <button
                      type="button"
                      onClick={() => triggerTripSos(activeTrip.id)}
                      className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#B91C1C] px-6 text-base font-extrabold text-white shadow-sm hover:bg-[#991B1B] cursor-pointer"
                    >
                      <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                      <span>{td.active.sosBtn}</span>
                    </button>
                  </div>
                );
              })
            )}
          </section>
        )}

        {/* Tab 3: Earnings & History (incl. 5% Penalty Split Credits) */}
        {activeTab === "earnings" && (
          <section className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5">
                <div className="text-xs font-bold text-[#4C5E52]">
                  {td.earnings.totalTrips}
                </div>
                <div className="mt-1 text-3xl font-extrabold text-[#1B4332]">
                  {completedTrips.length}
                </div>
              </div>
              <div className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5">
                <div className="text-xs font-bold text-[#4C5E52]">
                  {td.earnings.totalKm}
                </div>
                <div className="mt-1 text-3xl font-extrabold text-[#1B4332]">
                  {totalKm} km
                </div>
              </div>
              <div className="rounded-3xl border border-[#B7DFC7] bg-[#E5F3EB] p-5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1B4332]">
                  <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{td.earnings.totalWallet}</span>
                </div>
                <div className="mt-1 text-3xl font-extrabold text-[#1B4332]">
                  ₹{totalWallet.toLocaleString("en-IN")}
                </div>
                <div className="mt-0.5 text-[11px] font-semibold text-[#2D6A4F]">
                  {td.earnings.walletNote}
                  {penaltyCreditsInr > 0 &&
                    ` (+₹${penaltyCreditsInr} 5% penalty split)`}
                </div>
              </div>
            </div>

            {penaltyCredits.length > 0 && (
              <div className="rounded-3xl border border-[#FCD34D] bg-[#FFFBEB] p-5 space-y-2.5">
                <div className="text-sm font-extrabold text-[#92400E]">
                  {td.earnings.penaltyCreditsTitle}
                </div>
                {penaltyCredits.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FDE68A] bg-white px-4 py-2.5 text-xs"
                  >
                    <span className="font-bold text-[#1B261E]">
                      {log.purpose}
                    </span>
                    <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 font-extrabold text-[#166534]">
                      +₹{log.amountInr}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#1B4332]">
                <History className="h-4 w-4" aria-hidden="true" />
                <h2>{td.earnings.historyTitle}</h2>
              </div>

              {completedTrips.length === 0 ? (
                <p className="text-sm text-[#4C5E52]">{td.earnings.empty}</p>
              ) : (
                <div className="space-y-2.5">
                  {completedTrips.map((trip) => (
                    <div
                      key={trip.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFD7C4] bg-white px-4 py-3 text-xs"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 font-extrabold text-[#1B261E]">
                          <span>
                            {trip.cropName} ({trip.weightKg} kg)
                          </span>
                          {trip.qualityCheckPassed && (
                            <span className="rounded-full bg-[#E5F3EB] px-2 py-0.5 text-[10px] font-bold text-[#1B4332]">
                              {td.earnings.qcVerifiedTag}
                            </span>
                          )}
                        </div>
                        <div className="text-[#4C5E52]">
                          {trip.pickupLocation} → {trip.dropLocation} (
                          {trip.kmDistance} km)
                        </div>
                      </div>
                      <span className="rounded-full bg-[#E5F3EB] px-3 py-1 font-extrabold text-[#1B4332]">
                        ₹{trip.fare.toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
