"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  CreditCard,
  Eye,
  LogOut,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import {
  CrossDashboardInspector,
  type InspectorRole,
} from "@/components/admin/CrossDashboardInspector";
import { KmRatesPaymentsTab } from "@/components/admin/KmRatesPaymentsTab";
import { SafetyReportsTab } from "@/components/admin/SafetyReportsTab";
import { VerificationRequestsTab } from "@/components/admin/VerificationRequestsTab";
import { useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";

type AdminTab = "verification" | "ratesPayments" | "safetyReports";

export function AdminDashboard() {
  const { t } = useTranslation();
  const { state, activeAdmin, logoutRole, resetDemoData } = useStore();
  const [activeTab, setActiveTab] = useState<AdminTab>("verification");
  const [inspectorView, setInspectorView] = useState<"admin" | InspectorRole>(
    "admin"
  );

  const ad = t.adminDashboard;

  const totalPending =
    state.farmers.filter((f) => f.verificationStatus === "pending").length +
    state.transporters.filter((tr) => tr.verificationStatus === "pending")
      .length +
    state.marketers.filter((m) => m.verificationStatus === "pending").length;

  const activeAlertsCount =
    state.transportTrips.filter((tr) => tr.sosAlert).length +
    state.userReports.filter((r) => r.status === "open").length;

  if (!activeAdmin) return null;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader showBackHome />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Control Tower Header Bar */}
        <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-[#0F291E] text-[#52B788]">
                <ShieldCheck className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#1B4332] px-2.5 py-0.5 text-[11px] font-bold text-[#FAF7F0]">
                  <BadgeCheck className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                  <span>{t.auth.admin.controlBadge}</span>
                </span>
                <h1 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#1B261E]">
                  {activeAdmin.fullName}
                </h1>
                <p className="text-xs text-[#4C5E52]">
                  {activeAdmin.email} · {activeAdmin.adminCode}
                </p>
              </div>
            </div>

            {/* Top bar View Any Dashboard switcher + Reset + Logout */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-xl border border-[#DFD7C4] bg-white px-3 py-1.5">
                <Eye className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
                <label
                  htmlFor="view-any-dashboard"
                  className="text-xs font-bold text-[#4C5E52]"
                >
                  {ad.viewAnyLabel}:
                </label>
                <select
                  id="view-any-dashboard"
                  value={inspectorView}
                  onChange={(e) =>
                    setInspectorView(e.target.value as "admin" | InspectorRole)
                  }
                  className="bg-transparent text-xs font-extrabold text-[#1B4332] focus:outline-none cursor-pointer"
                >
                  <option value="admin">{ad.controlTowerOption}</option>
                  <option value="farmer">{t.roles.farmer.title}</option>
                  <option value="government">{t.roles.government.title}</option>
                  <option value="transporters">{t.roles.transporters.title}</option>
                  <option value="marketers">{t.roles.marketers.title}</option>
                </select>
              </div>

              {!isSupabaseConfigured && (
                <button
                  type="button"
                  onClick={resetDemoData}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#DFD7C4] bg-[#F4EFE4] px-3 py-2 text-xs font-bold text-[#1B261E] hover:bg-[#EBE3D2] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.common.resetDemo}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => logoutRole("admin")}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#DFD7C4] bg-white px-3.5 py-2 text-xs font-bold text-[#1B4332] hover:bg-[#EBE3D2] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.common.logout}</span>
              </button>
            </div>
          </div>

          {/* 3 Main Tabs (shown when in Control Tower mode) */}
          {inspectorView === "admin" && (
            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => setActiveTab("verification")}
                className={`flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
                  activeTab === "verification"
                    ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0] shadow-xs"
                    : "border-[#DFD7C4] bg-[#F4EFE4] text-[#1B261E] hover:bg-[#EBE3D2]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  <span>{ad.tabs.verification}</span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                    activeTab === "verification"
                      ? "bg-[#52B788] text-[#0F291E]"
                      : "bg-[#FEF3C7] text-[#92400E]"
                  }`}
                >
                  {totalPending}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("ratesPayments")}
                className={`flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
                  activeTab === "ratesPayments"
                    ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0] shadow-xs"
                    : "border-[#DFD7C4] bg-[#F4EFE4] text-[#1B261E] hover:bg-[#EBE3D2]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  <span>{ad.tabs.ratesPayments}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("safetyReports")}
                className={`flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
                  activeTab === "safetyReports"
                    ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0] shadow-xs"
                    : "border-[#DFD7C4] bg-[#F4EFE4] text-[#1B261E] hover:bg-[#EBE3D2]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  <span>{ad.tabs.safetyReports}</span>
                </span>
                {activeAlertsCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                      activeTab === "safetyReports"
                        ? "bg-[#FCA5A5] text-[#7F1D1D]"
                        : "bg-[#FEE2E2] text-[#991B1B]"
                    }`}
                  >
                    {activeAlertsCount}
                  </span>
                )}
              </button>
            </div>
          )}
        </section>

        {/* Active Content */}
        <section className="mt-6">
          {inspectorView !== "admin" ? (
            <CrossDashboardInspector role={inspectorView} />
          ) : activeTab === "verification" ? (
            <VerificationRequestsTab />
          ) : activeTab === "ratesPayments" ? (
            <KmRatesPaymentsTab />
          ) : (
            <SafetyReportsTab />
          )}
        </section>
      </main>
    </div>
  );
}
