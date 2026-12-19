"use client";

import React from "react";
import Link from "next/link";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { RoleId } from "@/lib/roles";

export type InspectorRole = Exclude<RoleId, "admin">;

export function CrossDashboardInspector({ role }: { role: InspectorRole }) {
  const { t } = useTranslation();
  const { state, setVerificationStatus, resolveTripSos } = useStore();
  const ad = t.adminDashboard;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[#1B4332]" aria-hidden="true" />
          <div>
            <div className="text-sm font-extrabold text-[#1B261E]">
              {ad.labels.inspectorTitle}: {t.roles[role].title}
            </div>
            <div className="text-xs text-[#4C5E52]">{ad.labels.inspectorDesc}</div>
          </div>
        </div>
        <Link
          href={`/${role}`}
          prefetch={true}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#1B4332] px-3.5 py-1.5 text-xs font-bold text-[#FAF7F0] hover:bg-[#245741]"
        >
          <span>{ad.actions.openRoute}</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {role === "farmer" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {state.farmerLands.map((land) => {
              const owner = state.farmers.find((f) => f.id === land.farmerId);
              return (
                <div
                  key={land.id}
                  className="rounded-2xl border border-[#DFD7C4] bg-white p-4 text-xs"
                >
                  <div className="font-extrabold text-[#1B261E]">
                    {owner?.fullName ?? land.farmerId} ({land.district})
                  </div>
                  <div className="mt-1 text-[#4C5E52]">
                    {land.totalAcres} ac {land.cents} cents · In Use:{" "}
                    {land.landInUse} ac
                  </div>
                  <div className="mt-1 font-semibold text-[#2D6A4F]">
                    {land.primaryCrops.join(", ")}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-[#DFD7C4] bg-white p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4C5E52]">
              Active Farmer Crop Listings
            </h3>
            {state.cropListings.map((crop) => (
              <div
                key={crop.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7F0] px-3.5 py-2.5 text-xs"
              >
                <span className="font-bold text-[#1B261E]">
                  {crop.cropName} ({crop.district}) · {crop.availableQuantityKg} kg
                </span>
                <span className="font-bold text-[#1B4332]">
                  ₹{crop.expectedPricePerKg}/kg ·{" "}
                  {crop.transportAvailable ? "Transport Ready" : "Needs Transport"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {role === "government" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#DFD7C4] bg-white p-4">
              <div className="text-xs font-bold text-[#4C5E52]">
                Total Registered Farmers
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[#1B4332]">
                {state.farmers.length}
              </div>
            </div>
            <div className="rounded-2xl border border-[#DFD7C4] bg-white p-4">
              <div className="text-xs font-bold text-[#4C5E52]">
                Total Tracked Acres
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[#1B4332]">
                {state.farmerLands.reduce((acc, l) => acc + l.totalAcres, 0)} ac
              </div>
            </div>
            <div className="rounded-2xl border border-[#DFD7C4] bg-white p-4">
              <div className="text-xs font-bold text-[#4C5E52]">
                Active Land in Use
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[#40916C]">
                {state.farmerLands
                  .reduce((acc, l) => acc + l.landInUse, 0)
                  .toFixed(1)}{" "}
                ac
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#DFD7C4] bg-white p-4 space-y-2">
            {state.overproductionAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-center justify-between rounded-xl bg-[#FFFBEB] px-3.5 py-2.5 text-xs font-semibold text-[#92400E]"
              >
                <span>
                  {alert.district} · {alert.cropName} (+{alert.surplusPercent}%)
                </span>
                <span>{alert.reportedAcres} acres</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {role === "transporters" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {state.transporters.map((tr) => (
              <div
                key={tr.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#DFD7C4] bg-white p-4 text-xs"
              >
                <div>
                  <div className="font-extrabold text-[#1B261E]">{tr.fullName}</div>
                  <div className="text-[#4C5E52]">
                    {tr.vehicleType} · {tr.vehicleRc}
                  </div>
                </div>
                {!tr.verifiedBadge && (
                  <button
                    type="button"
                    onClick={() =>
                      setVerificationStatus("transporter", tr.id, "verified")
                    }
                    className="rounded-lg bg-[#1B4332] px-3 py-1.5 font-bold text-white cursor-pointer"
                  >
                    {ad.actions.verifyBadge}
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#DFD7C4] bg-white p-4 space-y-2.5">
            {state.transportTrips.map((trip) => (
              <div
                key={trip.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7F0] px-3.5 py-3 text-xs"
              >
                <div>
                  <div className="font-extrabold text-[#1B261E]">
                    {trip.pickupLocation} → {trip.dropLocation}
                  </div>
                  <div className="text-[#4C5E52]">
                    {trip.cropName} · {trip.kmDistance} km · ₹{trip.fare} · OTP{" "}
                    {trip.pickupOtp} ({trip.status})
                  </div>
                </div>
                {trip.sosAlert && (
                  <button
                    type="button"
                    onClick={() => resolveTripSos(trip.id)}
                    className="rounded-lg bg-[#991B1B] px-3 py-1.5 font-bold text-white cursor-pointer"
                  >
                    {ad.actions.clearSos}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {role === "marketers" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {state.marketers.map((mk) => (
              <div
                key={mk.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#DFD7C4] bg-white p-4 text-xs"
              >
                <div>
                  <div className="font-extrabold text-[#1B261E]">
                    {mk.businessName}
                  </div>
                  <div className="text-[#4C5E52]">
                    {t.auth.marketers.categories[mk.buyerCategory]} · +91{" "}
                    {mk.phone}
                  </div>
                </div>
                {!mk.verifiedBadge && (
                  <button
                    type="button"
                    onClick={() =>
                      setVerificationStatus("marketer", mk.id, "verified")
                    }
                    className="rounded-lg bg-[#1B4332] px-3 py-1.5 font-bold text-white cursor-pointer"
                  >
                    {ad.actions.verifyBadge}
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#DFD7C4] bg-white p-4 space-y-2.5">
            {state.marketerOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7F0] px-3.5 py-3 text-xs"
              >
                <span className="font-bold text-[#1B261E]">
                  {ord.cropName} · {ord.quantityKg} kg · ₹
                  {ord.totalAmount.toLocaleString("en-IN")}
                </span>
                <span className="rounded-full bg-[#EBE3D2] px-2.5 py-0.5 font-bold text-[#1B261E]">
                  {ord.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
