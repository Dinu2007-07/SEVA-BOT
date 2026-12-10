"use client";

import React, { useState } from "react";
import { Check, CreditCard, Sparkles, Truck } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { KmRate } from "@/lib/types";

function KmRateRow({ rate }: { rate: KmRate }) {
  const { t } = useTranslation();
  const { updateKmRate } = useStore();
  const [baseFare, setBaseFare] = useState(String(rate.baseFare));
  const [ratePerKm, setRatePerKm] = useState(String(rate.ratePerKm));
  const [saved, setSaved] = useState(false);

  const ad = t.adminDashboard;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateKmRate(rate.id, Number(baseFare), Number(ratePerKm));
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <form
      onSubmit={handleSave}
      className="flex flex-col gap-3 rounded-2xl border border-[#DFD7C4] bg-white p-4 sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="min-w-44">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#1B261E]">
          <Truck className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
          <span>{rate.vehicleType}</span>
        </div>
        <div className="mt-0.5 text-xs text-[#4C5E52]">{rate.capacityLabel}</div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
        <div>
          <label className="mb-1 block text-xs font-bold text-[#4C5E52]">
            {ad.labels.baseFare}
          </label>
          <input
            type="number"
            min={0}
            value={baseFare}
            onChange={(e) => setBaseFare(e.target.value)}
            className="min-h-10 w-full sm:w-28 rounded-xl border border-[#CFC5B0] bg-[#FAF7F0] px-3 text-sm font-bold text-[#1B261E] focus:border-[#1B4332] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-[#4C5E52]">
            {ad.labels.ratePerKm}
          </label>
          <input
            type="number"
            min={1}
            value={ratePerKm}
            onChange={(e) => setRatePerKm(e.target.value)}
            className="min-h-10 w-full sm:w-28 rounded-xl border border-[#CFC5B0] bg-[#FAF7F0] px-3 text-sm font-bold text-[#1B261E] focus:border-[#1B4332] focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold transition cursor-pointer ${
          saved
            ? "bg-[#52B788] text-[#0F291E]"
            : "bg-[#1B4332] text-[#FAF7F0] hover:bg-[#245741]"
        }`}
      >
        {saved && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
        <span>{saved ? ad.actions.saved : ad.actions.saveRate}</span>
      </button>
    </form>
  );
}

export function KmRatesPaymentsTab() {
  const { t } = useTranslation();
  const { state } = useStore();
  const ad = t.adminDashboard;

  return (
    <div className="space-y-6">
      {/* Vehicle-wise KM Rates */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-extrabold text-[#1B4332]">
            {ad.labels.kmRatesTitle}
          </h2>
          <p className="text-xs text-[#4C5E52]">{ad.labels.kmRatesDesc}</p>
        </div>

        <div className="space-y-3">
          {state.kmRates.map((rate) => (
            <KmRateRow
              key={`${rate.id}-${rate.baseFare}-${rate.ratePerKm}`}
              rate={rate}
            />
          ))}
        </div>
      </section>

      {/* Farmer Paid AI Subscriptions */}
      <section className="rounded-2xl border border-[#DFD7C4] bg-white p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#1B4332]">
          <Sparkles className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
          <h2>{ad.labels.aiSubsTitle}</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {state.aiSubscriptions.map((sub) => (
            <div
              key={sub.id}
              className="rounded-xl border border-[#DFD7C4] bg-[#FAF7F0] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-extrabold text-[#1B261E]">
                  {sub.planName}
                </div>
                <span className="rounded-full bg-[#E5F3EB] px-2.5 py-0.5 text-xs font-bold text-[#1B4332]">
                  ₹{sub.amountInr} · {sub.paymentMethod}
                </span>
              </div>
              <div className="mt-1 text-xs text-[#4C5E52]">
                {sub.farmerName} · +91 {sub.phone} · {sub.status}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Online Payment & Payout Logs */}
      <section className="rounded-2xl border border-[#DFD7C4] bg-white p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#1B4332]">
          <CreditCard className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
          <h2>{ad.labels.paymentsTitle}</h2>
        </div>

        <div className="space-y-2.5">
          {state.paymentLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFD7C4] bg-[#FAF7F0] px-4 py-3 text-xs"
            >
              <div>
                <div className="font-extrabold text-[#1B261E]">
                  {log.purpose}
                </div>
                <div className="mt-0.5 text-[#4C5E52]">
                  {log.referenceId} · {log.payerName} ({log.payerRole}) →{" "}
                  {log.payoutTo}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-white border border-[#DFD7C4] px-2.5 py-1 font-bold text-[#1B261E]">
                  {log.method}
                </span>
                <span
                  className={`rounded-lg px-2.5 py-1 font-extrabold ${
                    log.status === "escrow_hold"
                      ? "bg-[#FEF3C7] text-[#92400E]"
                      : log.status === "penalty_split"
                      ? "bg-[#FEE2E2] text-[#991B1B]"
                      : "bg-[#E5F3EB] text-[#1B4332]"
                  }`}
                >
                  ₹{log.amountInr.toLocaleString("en-IN")} · {log.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
