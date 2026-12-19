"use client";

import React, { useState } from "react";
import {
  Bell,
  CheckCircle2,
  Languages,
  LogOut,
  MessageSquareWarning,
  Sparkles,
} from "lucide-react";
import { LOCALE_OPTIONS, useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { FarmerAccount } from "@/lib/types";

export function FarmerSettingsTab({ farmer }: { farmer: FarmerAccount }) {
  const { locale, setLocale, t } = useTranslation();
  const { state, toggleFarmerNotifications, submitUserReport, logoutRole } =
    useStore();
  const fs = t.farmerDashboard.settings;

  const [issueTitle, setIssueTitle] = useState("");
  const [issueDesc, setIssueDesc] = useState("");
  const [reportSent, setReportSent] = useState(false);

  const notificationsOn = farmer.notificationsEnabled ?? true;
  const mySubs = state.aiSubscriptions.filter(
    (s) => s.farmerId === farmer.id && s.status === "active"
  );

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueTitle.trim() || !issueDesc.trim()) return;
    submitUserReport({
      reporterRole: "farmer",
      reporterName: farmer.fullName,
      reporterPhone: `+91${farmer.phone}`,
      title: issueTitle,
      description: issueDesc,
    });
    setIssueTitle("");
    setIssueDesc("");
    setReportSent(true);
    setTimeout(() => setReportSent(false), 3500);
  };

  return (
    <div className="space-y-5">
      {/* Large 3-Language Switcher */}
      <section className="rounded-3xl border border-[#D8E4DD] bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 text-lg font-extrabold text-[#0F1F18]">
          <Languages className="h-5 w-5 text-[#059669]" aria-hidden="true" />
          <h2>{fs.languageTitle}</h2>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          {LOCALE_OPTIONS.map((opt) => {
            const active = locale === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLocale(opt.code)}
                className={`min-h-14 rounded-2xl border-2 text-base font-extrabold transition cursor-pointer ${
                  active
                    ? "border-[#059669] bg-[#059669] text-white shadow-xs"
                    : "border-[#D8E4DD] bg-white text-[#0F1F18] hover:bg-[#E7F0EA]"
                }`}
              >
                {opt.nativeLabel}
              </button>
            );
          })}
        </div>
      </section>

      {/* Notifications Toggle */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#D8E4DD] bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <Bell className="mt-0.5 h-6 w-6 text-[#059669]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-extrabold text-[#0F1F18]">
              {fs.notificationsTitle}
            </h2>
            <p className="text-xs text-[#435A4E]">{fs.notificationsDesc}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => toggleFarmerNotifications(farmer.id)}
          className={`min-h-12 min-w-24 rounded-2xl px-5 text-sm font-extrabold transition cursor-pointer ${
            notificationsOn
              ? "bg-[#059669] text-white"
              : "border border-[#D8E4DD] bg-white text-[#435A4E]"
          }`}
        >
          {notificationsOn ? fs.enabled : fs.disabled}
        </button>
      </section>

      {/* Paid AI Subscriptions */}
      <section className="rounded-3xl border border-[#D8E4DD] bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 text-base font-extrabold text-[#0F1F18]">
          <Sparkles className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
          <h2>{fs.subscriptionsTitle}</h2>
        </div>

        {mySubs.length === 0 ? (
          <p className="mt-2 text-sm text-[#435A4E]">{fs.noSubscriptions}</p>
        ) : (
          <div className="mt-3 space-y-2">
            {mySubs.map((sub) => (
              <div
                key={sub.id}
                className="flex items-center justify-between rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-bold text-[#065F46]"
              >
                <span>{sub.planName}</span>
                <span>
                  ₹{sub.amountInr} · {sub.paymentMethod}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Report an Issue */}
      <section className="rounded-3xl border border-[#D8E4DD] bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 text-base font-extrabold text-[#0F1F18]">
          <MessageSquareWarning
            className="h-5 w-5 text-[#B45309]"
            aria-hidden="true"
          />
          <h2>{fs.reportTitle}</h2>
        </div>

        {reportSent && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#ECFDF5] px-4 py-3 text-sm font-bold text-[#065F46]">
            <CheckCircle2 className="h-4 w-4 text-[#059669]" aria-hidden="true" />
            <span>{fs.reportSentToast}</span>
          </div>
        )}

        <form onSubmit={handleSubmitReport} className="mt-4 space-y-3">
          <input
            type="text"
            value={issueTitle}
            onChange={(e) => setIssueTitle(e.target.value)}
            placeholder={fs.issueTitleLabel}
            className="min-h-12 w-full rounded-2xl border border-[#C7D6CE] bg-white px-4 text-base font-medium text-[#0F1F18] focus:border-[#059669] focus:outline-none"
          />
          <textarea
            rows={3}
            value={issueDesc}
            onChange={(e) => setIssueDesc(e.target.value)}
            placeholder={fs.issueDescLabel}
            className="w-full rounded-2xl border border-[#C7D6CE] bg-white p-4 text-base font-medium text-[#0F1F18] focus:border-[#059669] focus:outline-none"
          />
          <button
            type="submit"
            className="min-h-12 w-full rounded-2xl bg-[#059669] px-6 text-sm font-extrabold text-white hover:bg-[#047857] cursor-pointer"
          >
            {fs.submitReportBtn}
          </button>
        </form>
      </section>

      {/* Big Logout Button */}
      <button
        type="button"
        onClick={() => logoutRole("farmer")}
        className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-[#FCA5A5] bg-[#FEF2F2] px-6 text-base font-extrabold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
      >
        <LogOut className="h-5 w-5" aria-hidden="true" />
        <span>{t.common.logout}</span>
      </button>
    </div>
  );
}
