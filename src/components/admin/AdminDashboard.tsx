"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  CreditCard,
  Eye,
  LogOut,
  RefreshCw,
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
  const { state, activeAdmin, logoutRole, resetDemoData, refreshLiveData } = useStore();
  const [refreshing, setRefreshing] = useState(false);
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
    <div className="min-h-screen flex flex-col bg-[#F4F8F5]">
      <SiteHeader showBackHome />

      <main className="seva-fade-in mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Control Tower Header Bar — Deep Obsidian Forest + Champagne Gold */}
        <section className="rounded-3xl border border-[#10B981]/25 bg-gradient-to-br from-[#06140F] via-[#0B261C] to-[#06140F] p-5 text-white shadow-md sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border border-[#D4AF37]/40 bg-[#06140F] text-[#D4AF37]">
                <ShieldCheck className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/45 bg-[#06140F]/80 px-2.5 py-0.5 text-[11px] font-bold text-[#FDE68A]">
                  <BadgeCheck className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
                  <span>{t.auth.admin.controlBadge}</span>
                </span>
                <h1 className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
                  {activeAdmin.fullName}
                </h1>
                <p className="text-xs text-[#D1E7DC]">
                  {activeAdmin.email} · {activeAdmin.adminCode}
                </p>
              </div>
            </div>

            {/* Top bar View Any Dashboard switcher + Reset + Logout */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex min-h-11 items-center gap-2 rounded-xl border border-[#10B981]/30 bg-[#06140F]/80 px-3 py-1.5">
                <Eye className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                <label
                  htmlFor="view-any-dashboard"
                  className="text-xs font-bold text-[#D1E7DC]"
                >
                  {ad.viewAnyLabel}:
                </label>
                <select
                  id="view-any-dashboard"
                  value={inspectorView}
                  onChange={(e) =>
                    setInspectorView(e.target.value as "admin" | InspectorRole)
                  }
                  className="bg-transparent text-xs font-extrabold text-white focus:outline-none cursor-pointer"
                >
                  <option className="bg-[#06140F] text-white" value="admin">{ad.controlTowerOption}</option>
                  <option className="bg-[#06140F] text-white" value="farmer">{t.roles.farmer.title}</option>
                  <option className="bg-[#06140F] text-white" value="government">{t.roles.government.title}</option>
                  <option className="bg-[#06140F] text-white" value="transporters">{t.roles.transporters.title}</option>
                  <option className="bg-[#06140F] text-white" value="marketers">{t.roles.marketers.title}</option>
                </select>
              </div>

              {!isSupabaseConfigured && (
                <button
                  type="button"
                  onClick={resetDemoData}
                  className="seva-interactive inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#0B261C] px-3 py-2 text-xs font-bold text-[#FDE68A] hover:bg-[#12382A] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.common.resetDemo}</span>
                </button>
              )}

              {isSupabaseConfigured && (
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => {
                    setRefreshing(true);
                    void refreshLiveData("admin").finally(() =>
                      setRefreshing(false)
                    );
                  }}
                  className="seva-interactive inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#10B981]/30 bg-[#0B261C] px-3.5 py-2 text-xs font-bold text-[#ECFDF5] hover:bg-[#12382A] disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-[#10B981] ${refreshing ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => logoutRole("admin")}
                className="seva-interactive inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#10B981]/30 bg-[#0B261C] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#12382A] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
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
                className={`seva-interactive flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2.5 text-sm font-bold cursor-pointer ${
                  activeTab === "verification"
                    ? "border-[#10B981] bg-[#059669] text-white shadow-sm"
                    : "border-[#10B981]/25 bg-[#06140F]/70 text-[#D1E7DC] hover:bg-[#12382A] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  <span>{ad.tabs.verification}</span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                    activeTab === "verification"
                      ? "bg-[#06140F] text-[#D4AF37]"
                      : "bg-[#D4AF37]/20 text-[#FDE68A]"
                  }`}
                >
                  {totalPending}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("ratesPayments")}
                className={`seva-interactive flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2.5 text-sm font-bold cursor-pointer ${
                  activeTab === "ratesPayments"
                    ? "border-[#10B981] bg-[#059669] text-white shadow-sm"
                    : "border-[#10B981]/25 bg-[#06140F]/70 text-[#D1E7DC] hover:bg-[#12382A] hover:text-white"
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
                className={`seva-interactive flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2.5 text-sm font-bold cursor-pointer ${
                  activeTab === "safetyReports"
                    ? "border-[#10B981] bg-[#059669] text-white shadow-sm"
                    : "border-[#10B981]/25 bg-[#06140F]/70 text-[#D1E7DC] hover:bg-[#12382A] hover:text-white"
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
                        ? "bg-[#FEF2F2] text-[#991B1B]"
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
