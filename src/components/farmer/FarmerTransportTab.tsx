"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  KeyRound,
  MapPin,
  Navigation,
  Truck,
} from "lucide-react";
import { computeTripFare } from "@/lib/compliance";
import { useTranslation } from "@/lib/i18n";
import { MANDI_DROP_OPTIONS } from "@/lib/seedData";
import { useStore } from "@/lib/store";
import type { FarmerAccount } from "@/lib/types";

export function FarmerTransportTab({ farmer }: { farmer: FarmerAccount }) {
  const { t } = useTranslation();
  const { state, bookFarmerTransport } = useStore();
  const ft = t.farmerDashboard.transport;

  const land = state.farmerLands.find((l) => l.farmerId === farmer.id);
  const [pickup, setPickup] = useState(
    `${farmer.city} Farm Gate, ${land?.district || farmer.state}`
  );
  const [dropLocation, setDropLocation] = useState(
    MANDI_DROP_OPTIONS[0].label
  );
  const [kmDistance, setKmDistance] = useState(
    String(MANDI_DROP_OPTIONS[0].km)
  );
  const [vehicleType, setVehicleType] = useState(
    state.kmRates[0]?.vehicleType ?? "Mini Truck"
  );
  const [cropName, setCropName] = useState(
    land?.primaryCrops[0] ?? "Ponni Paddy"
  );
  const [weightKg, setWeightKg] = useState("600");
  const [payMethod, setPayMethod] = useState<"UPI" | "Card" | "NetBanking">(
    "UPI"
  );
  const [bookedToast, setBookedToast] = useState(false);

  const selectedRate =
    state.kmRates.find((r) => r.vehicleType === vehicleType) ?? state.kmRates[0];
  const numericKm = Math.max(1, Number(kmDistance) || 1);
  const basePickupCharge = selectedRate?.baseFare ?? 200;
  const estimatedFare = computeTripFare(selectedRate, numericKm);

  const myTrips = state.transportTrips.filter(
    (trip) => trip.farmerId === farmer.id
  );

  const handleDropChange = (label: string) => {
    setDropLocation(label);
    const match = MANDI_DROP_OPTIONS.find((opt) => opt.label === label);
    if (match) {
      setKmDistance(String(match.km));
    }
  };

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup.trim() || !dropLocation.trim() || !cropName.trim()) return;
    bookFarmerTransport({
      farmerId: farmer.id,
      pickupLocation: pickup,
      dropLocation,
      cropName,
      weightKg: Number(weightKg) || 500,
      vehicleType,
      kmDistance: numericKm,
      basePickupCharge,
      fare: estimatedFare,
      paymentMethod: payMethod,
    });
    setBookedToast(true);
    setTimeout(() => setBookedToast(false), 3500);
  };

  const bigInputCls =
    "min-h-12 w-full rounded-2xl border border-[#CFC5B0] bg-white px-4 text-base font-bold text-[#1B261E] focus:border-[#1B4332] focus:outline-none";

  return (
    <div className="space-y-5">
      {/* Booking Form */}
      <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Truck className="h-5 w-5 text-[#1B4332]" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-[#1B261E]">{ft.title}</h2>
        </div>

        {bookedToast && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#E5F3EB] px-4 py-3 text-sm font-bold text-[#1B4332]">
            <CheckCircle2 className="h-4 w-4 text-[#2D6A4F]" aria-hidden="true" />
            <span>{ft.bookedToast}</span>
          </div>
        )}

        <form onSubmit={handleBook} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#1B261E]">
              <MapPin className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
              <span>{ft.pickupLabel}</span>
            </label>
            <input
              type="text"
              value={pickup}
              onChange={(e) => setPickup(e.target.value)}
              className={bigInputCls}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#1B261E]">
                <Navigation className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                <span>{ft.dropLabel}</span>
              </label>
              <select
                value={dropLocation}
                onChange={(e) => handleDropChange(e.target.value)}
                className={bigInputCls}
              >
                {MANDI_DROP_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.label}>
                    {opt.label} ({opt.km} km)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
                {ft.distanceLabel}
              </label>
              <input
                type="number"
                min={1}
                value={kmDistance}
                onChange={(e) => setKmDistance(e.target.value)}
                className={bigInputCls}
              />
            </div>
          </div>

          {/* Vehicle Type Big Cards */}
          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
              {ft.vehicleLabel}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {state.kmRates.map((rate) => {
                const active = rate.vehicleType === vehicleType;
                return (
                  <button
                    key={rate.id}
                    type="button"
                    onClick={() => setVehicleType(rate.vehicleType)}
                    className={`rounded-2xl border-2 p-3 text-left transition cursor-pointer ${
                      active
                        ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                        : "border-[#DFD7C4] bg-white text-[#1B261E]"
                    }`}
                  >
                    <div className="text-sm font-extrabold">
                      {rate.vehicleType}
                    </div>
                    <div
                      className={`text-xs ${
                        active ? "text-[#A7E3C1]" : "text-[#4C5E52]"
                      }`}
                    >
                      ₹{rate.baseFare} + ₹{rate.ratePerKm}/km
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
                {ft.cropLabel}
              </label>
              <input
                type="text"
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                className={bigInputCls}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
                {ft.weightLabel}
              </label>
              <input
                type="number"
                min={10}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className={bigInputCls}
              />
            </div>
          </div>

          {/* Fare Estimate Box */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] px-5 py-4">
            <div>
              <div className="text-xs font-bold uppercase text-[#1B4332]">
                {ft.estimateLabel}
              </div>
              <div className="text-xs text-[#4C5E52]">
                {vehicleType} · Base Pickup ₹{basePickupCharge} + {numericKm} km
                × ₹{selectedRate?.ratePerKm ?? 24}/km
              </div>
            </div>
            <div className="text-3xl font-extrabold text-[#1B4332]">
              ₹{estimatedFare.toLocaleString("en-IN")}
            </div>
          </div>

          {/* Online Payment Only selector */}
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#4C5E52]">
              {ft.paymentLabel}
            </label>
            <div className="flex flex-wrap gap-2">
              {(["UPI", "Card", "NetBanking"] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPayMethod(method)}
                  className={`min-h-10 rounded-xl border px-4 text-xs font-extrabold cursor-pointer ${
                    payMethod === method
                      ? "border-[#1B4332] bg-[#1B4332] text-white"
                      : "border-[#DFD7C4] bg-white text-[#1B261E]"
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-6 text-base font-extrabold text-[#FAF7F0] shadow-sm hover:bg-[#245741] cursor-pointer"
          >
            <CreditCard className="h-5 w-5 text-[#52B788]" aria-hidden="true" />
            <span>{ft.bookBtn}</span>
          </button>
        </form>
      </section>

      {/* Live Farm Trips & Pickup OTP */}
      <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm">
        <h2 className="text-lg font-extrabold text-[#1B261E]">
          {ft.activeTripsTitle}
        </h2>

        {myTrips.length === 0 ? (
          <p className="mt-3 text-sm text-[#4C5E52]">{ft.noTrips}</p>
        ) : (
          <div className="mt-4 space-y-3">
            {myTrips.map((trip) => (
              <div
                key={trip.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DFD7C4] bg-white p-4"
              >
                <div>
                  <span className="inline-flex rounded-full bg-[#E5F3EB] px-2.5 py-0.5 text-xs font-bold uppercase text-[#1B4332]">
                    {trip.status}
                  </span>
                  <div className="mt-1.5 text-sm font-extrabold text-[#1B261E]">
                    {trip.pickupLocation} → {trip.dropLocation}
                  </div>
                  <div className="mt-0.5 text-xs text-[#4C5E52]">
                    {trip.cropName} ({trip.weightKg} kg) · {trip.kmDistance} km
                    · ₹{trip.fare}
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[#1B4332] bg-[#E5F3EB] px-4 py-2 text-center">
                  <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-[#1B4332]">
                    <KeyRound className="h-3 w-3" aria-hidden="true" />
                    <span>{ft.pickupOtpLabel}</span>
                  </div>
                  <div className="text-2xl font-extrabold tracking-widest text-[#1B4332]">
                    {trip.pickupOtp}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
