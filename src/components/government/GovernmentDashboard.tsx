"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  Filter,
  Landmark,
  LogOut,
  MapPin,
  MessageSquareWarning,
  Sprout,
  TrendingUp,
  Users,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { useTranslation } from "@/lib/i18n";
import { DAILY_MARKET_PRICES } from "@/lib/seedData";
import { useStore } from "@/lib/store";
import type { GovtOfficial } from "@/lib/types";

export function GovernmentDashboard({ official }: { official: GovtOfficial }) {
  const { t } = useTranslation();
  const { state, submitUserReport, logoutRole } = useStore();
  const gd = t.govtDashboard;

  const [selectedDistrict, setSelectedDistrict] = useState("all");
  const [issueTitle, setIssueTitle] = useState("");
  const [issueDesc, setIssueDesc] = useState("");
  const [reportSent, setReportSent] = useState(false);

  // Collect all unique districts across lands, listings, and overproduction alerts
  const allDistricts = Array.from(
    new Set([
      ...state.farmerLands.map((l) => l.district),
      ...state.overproductionAlerts.map((a) => a.district),
    ])
  ).sort();

  // Filter lands and farmers by selected district
  const filteredLands =
    selectedDistrict === "all"
      ? state.farmerLands
      : state.farmerLands.filter((l) => l.district === selectedDistrict);

  const filteredFarmers =
    selectedDistrict === "all"
      ? state.farmers
      : state.farmers.filter((f) => {
          const hasLandInDistrict = state.farmerLands.some(
            (l) => l.farmerId === f.id && l.district === selectedDistrict
          );
          return (
            hasLandInDistrict ||
            f.city.toLowerCase() === selectedDistrict.toLowerCase()
          );
        });

  const distinctLandFarmersCount = new Set(
    filteredLands.map((l) => l.farmerId)
  ).size;
  const totalFarmersDisplay =
    filteredFarmers.length > 0 ? filteredFarmers.length : distinctLandFarmersCount;
  const verifiedFarmersCount =
    filteredFarmers.length > 0
      ? filteredFarmers.filter((f) => f.verifiedBadge).length
      : distinctLandFarmersCount;
  const pendingFarmersCount = filteredFarmers.filter(
    (f) => f.verificationStatus === "pending"
  ).length;

  // Compute land totals (100 cents = 1 acre)
  const totalLandAcres = filteredLands.reduce(
    (sum, l) => sum + l.totalAcres + l.cents / 100,
    0
  );
  const activeLandAcres = filteredLands.reduce(
    (sum, l) => sum + l.landInUse,
    0
  );
  const activePct =
    totalLandAcres > 0
      ? Math.min(100, Math.round((activeLandAcres / totalLandAcres) * 100))
      : 0;
  const uncultivatedPct = totalLandAcres > 0 ? Math.max(0, 100 - activePct) : 0;

  const filteredAlerts =
    selectedDistrict === "all"
      ? state.overproductionAlerts
      : state.overproductionAlerts.filter(
          (a) => a.district === selectedDistrict
        );
  const activeAlertsCount = filteredAlerts.filter((a) => !a.acknowledged).length;

  // District-wise aggregation
  const districtStats = Array.from(
    new Set(state.farmerLands.map((l) => l.district))
  )
    .sort()
    .map((district) => {
      const lands = state.farmerLands.filter((l) => l.district === district);
      const total = lands.reduce(
        (sum, l) => sum + l.totalAcres + l.cents / 100,
        0
      );
      const active = lands.reduce((sum, l) => sum + l.landInUse, 0);
      const pct = total > 0 ? Math.min(100, Math.round((active / total) * 100)) : 0;
      const farmerCount = new Set(lands.map((l) => l.farmerId)).size;
      return { district, farmerCount, total, active, pct };
    });

  const activeDistrictsCount = districtStats.filter((d) => d.active > 0).length;
  const activeNetworkCoveragePct =
    totalFarmersDisplay > 0
      ? Math.round((verifiedFarmersCount / totalFarmersDisplay) * 100)
      : 0;

  // High-Demand Crops & Vegetables combining marketerOrders + rising mandi prices
  const demandMap = new Map<
    string,
    { cropName: string; orderedKg: number; pricePerKg: number; trend: string; district: string }
  >();

  DAILY_MARKET_PRICES.forEach((mp) => {
    if (
      selectedDistrict === "all" ||
      mp.district.toLowerCase() === selectedDistrict.toLowerCase()
    ) {
      demandMap.set(mp.cropName, {
        cropName: mp.cropName,
        orderedKg: 0,
        pricePerKg: mp.pricePerKg,
        trend: mp.changeText,
        district: mp.district,
      });
    }
  });

  state.marketerOrders.forEach((ord) => {
    const listing = state.cropListings.find((c) => c.id === ord.cropListingId);
    const ordDistrict = listing?.district ?? "Thanjavur";
    if (selectedDistrict !== "all" && ordDistrict !== selectedDistrict) {
      return;
    }
    const existing = demandMap.get(ord.cropName);
    if (existing) {
      existing.orderedKg += ord.quantityKg;
    } else {
      demandMap.set(ord.cropName, {
        cropName: ord.cropName,
        orderedKg: ord.quantityKg,
        pricePerKg: ord.agreedPricePerKg,
        trend: "+₹2",
        district: ordDistrict,
      });
    }
  });

  const highDemandCrops = Array.from(demandMap.values()).sort(
    (a, b) => b.orderedKg - a.orderedKg || b.pricePerKg - a.pricePerKg
  );

  // Least Cultivated Lands Report (sorted lowest utilization % first)
  const leastCultivatedRows = filteredLands
    .map((land) => {
      const farmer = state.farmers.find((f) => f.id === land.farmerId);
      const total = land.totalAcres + land.cents / 100;
      const idle = Math.max(0, total - land.landInUse);
      const pct = total > 0 ? Math.min(100, Math.round((land.landInUse / total) * 100)) : 0;
      return {
        ...land,
        farmerName: farmer?.fullName ?? land.farmerId,
        total,
        idle,
        pct,
      };
    })
    .sort((a, b) => a.pct - b.pct);

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueTitle.trim() || !issueDesc.trim()) return;
    submitUserReport({
      reporterRole: "government",
      reporterName: `${official.officialName} (${official.designation})`,
      reporterPhone: "N/A",
      reporterEmail: official.email,
      title: issueTitle,
      description: issueDesc,
    });
    setIssueTitle("");
    setIssueDesc("");
    setReportSent(true);
    setTimeout(() => setReportSent(false), 3500);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader showBackHome />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {/* Executive Header + District Filter */}
        <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#245741] text-[#FAF7F0]">
                <Landmark className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4332] px-3 py-0.5 text-xs font-bold text-[#FAF7F0]">
                  <BadgeCheck className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                  <span>{t.auth.government.unifiedBadge}</span>
                </span>
                <h1 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#1B261E]">
                  {official.officialName} · {official.designation}
                </h1>
                <p className="text-xs font-semibold text-[#4C5E52]">
                  {official.email} · {gd.unifiedNotice}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-2xl border border-[#DFD7C4] bg-white px-3.5 py-2">
                <Filter className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
                <label
                  htmlFor="govt-district-filter"
                  className="text-xs font-bold text-[#4C5E52]"
                >
                  {gd.districtFilterLabel}:
                </label>
                <select
                  id="govt-district-filter"
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="bg-transparent text-xs font-extrabold text-[#1B4332] focus:outline-none cursor-pointer"
                >
                  <option value="all">{gd.allDistricts}</option>
                  {allDistricts.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => logoutRole("government")}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-[#DFD7C4] bg-white px-4 text-sm font-bold text-[#1B261E] hover:bg-[#EBE3D2] cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{t.common.logout}</span>
              </button>
            </div>
          </div>
        </section>

        {/* 1. Top Executive KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-[#4C5E52]">
              <span>{gd.kpis.farmersTitle}</span>
              <Users className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-[#1B4332]">
              {totalFarmersDisplay}
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-[#E5F3EB] px-2.5 py-0.5 text-[#1B4332]">
                {gd.kpis.verifiedShort}: {verifiedFarmersCount}
              </span>
              <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[#92400E]">
                {gd.kpis.pendingShort}: {pendingFarmersCount}
              </span>
            </div>
          </div>

          <div className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-[#4C5E52]">
              <span>{gd.kpis.landTitle}</span>
              <Sprout className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-[#1B4332]">
              {activeLandAcres.toFixed(1)}{" "}
              <span className="text-base font-bold text-[#4C5E52]">
                / {totalLandAcres.toFixed(2)} ac
              </span>
            </div>
            <div className="mt-2 text-xs font-bold text-[#2D6A4F]">
              {activePct}% {gd.kpis.inUseShort}
            </div>
          </div>

          <div className="rounded-3xl border border-[#FCD34D] bg-[#FFFBEB] p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-[#92400E]">
              <span>{gd.kpis.leastCultivatedTitle}</span>
              <BarChart3 className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-[#92400E]">
              {uncultivatedPct}%
            </div>
            <div className="mt-2 text-xs font-semibold text-[#78350F]">
              {gd.kpis.leastCultivatedSub}
            </div>
          </div>

          <div className="rounded-3xl border border-[#FCA5A5] bg-[#FEF2F2] p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-[#991B1B]">
              <span>{gd.kpis.overproductionTitle}</span>
              <AlertTriangle className="h-4 w-4 text-[#B91C1C]" aria-hidden="true" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-[#991B1B]">
              {activeAlertsCount}
            </div>
            <div className="mt-2 text-xs font-semibold text-[#991B1B]">
              {gd.kpis.activeAlertsShort}
            </div>
          </div>
        </section>

        {/* 2. District-Wise Analytics + Active Network Coverage (%) */}
        <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-base font-extrabold text-[#1B261E]">
              <MapPin className="h-5 w-5 text-[#40916C]" aria-hidden="true" />
              <h2>{gd.sections.districtAnalyticsTitle}</h2>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] px-4 py-2.5">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1B4332]">
                  {gd.sections.networkCoverageTitle}
                </div>
                <div className="text-xs font-semibold text-[#2D6A4F]">
                  {verifiedFarmersCount}/{totalFarmersDisplay}{" "}
                  {gd.sections.sampleVerifiedNodes} · {activeDistrictsCount}{" "}
                  {gd.sections.activeDistrictsLabel}
                </div>
              </div>
              <div className="text-2xl font-extrabold text-[#1B4332]">
                {activeNetworkCoveragePct}%
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {districtStats.map((d) => {
              const isSelected = selectedDistrict === d.district;
              return (
                <button
                  key={d.district}
                  type="button"
                  onClick={() =>
                    setSelectedDistrict(
                      isSelected ? "all" : d.district
                    )
                  }
                  className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                    isSelected
                      ? "border-[#1B4332] bg-[#E5F3EB] ring-1 ring-[#1B4332]"
                      : "border-[#DFD7C4] bg-white hover:bg-[#FFFDF8]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-extrabold text-[#1B261E]">
                      {d.district}
                    </span>
                    <span className="rounded-full bg-[#E5F3EB] px-2.5 py-0.5 text-xs font-bold text-[#1B4332]">
                      {d.farmerCount} {gd.sections.farmersCount}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs font-bold text-[#4C5E52]">
                    <span>
                      {d.active.toFixed(1)} / {d.total.toFixed(2)} ac
                    </span>
                    <span className="text-[#1B4332]">
                      {d.pct}% {gd.sections.activeLandPct}
                    </span>
                  </div>

                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EBE3D2]">
                    <div
                      className="h-full rounded-full bg-[#40916C]"
                      style={{ width: `${d.pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. High-Demand Crops vs Overproduction Red Alerts */}
        <section className="grid gap-5 lg:grid-cols-2">
          {/* High Demand Crops */}
          <div className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-base font-extrabold text-[#1B261E]">
              <TrendingUp className="h-5 w-5 text-[#40916C]" aria-hidden="true" />
              <h2>{gd.sections.highDemandTitle}</h2>
            </div>

            <div className="space-y-2.5">
              {highDemandCrops.map((crop) => (
                <div
                  key={`${crop.cropName}-${crop.district}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFD7C4] bg-white px-4 py-3 text-sm"
                >
                  <div>
                    <div className="font-extrabold text-[#1B261E]">
                      {crop.cropName}
                    </div>
                    <div className="text-xs text-[#4C5E52]">
                      {crop.district} · {gd.sections.orderedVolume}:{" "}
                      {crop.orderedKg} kg
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-extrabold text-[#1B4332]">
                      ₹{crop.pricePerKg}/kg
                    </div>
                    <div className="text-xs font-bold text-[#2D6A4F]">
                      {gd.sections.marketTrend}: {crop.trend}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Overproduction Red Alerts */}
          <div className="rounded-3xl border border-[#FCA5A5] bg-[#FEF2F2] p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-base font-extrabold text-[#991B1B]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <h2>{gd.sections.overproductionAlertsTitle}</h2>
            </div>

            {filteredAlerts.length === 0 ? (
              <p className="text-sm font-semibold text-[#1B4332]">
                {gd.sections.noAlerts}
              </p>
            ) : (
              <div className="space-y-3">
                {filteredAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-2xl border border-[#FCA5A5] bg-white p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-base font-extrabold text-[#1B261E]">
                        {alert.district} · {alert.cropName}
                      </span>
                      <span
                        className={`rounded-full px-3 py-0.5 text-xs font-extrabold ${
                          alert.severity === "critical"
                            ? "bg-[#FEE2E2] text-[#991B1B]"
                            : "bg-[#FEF3C7] text-[#92400E]"
                        }`}
                      >
                        {gd.sections.surplusTag}: +{alert.surplusPercent}%
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4C5E52]">
                      <span>
                        {alert.reportedAcres.toLocaleString("en-IN")} acres
                        reported
                      </span>
                      {alert.acknowledged && (
                        <span className="inline-flex items-center gap-1 font-bold text-[#1B4332]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {gd.sections.acknowledgedTag}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 4. Least Cultivated Lands Report */}
        <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-[#1B261E]">
              {gd.sections.leastCultivatedReportTitle}
            </h2>
            <p className="text-xs text-[#4C5E52]">
              {gd.sections.leastCultivatedReportDesc}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DFD7C4] text-[#4C5E52]">
                  <th className="py-2.5 pr-4 font-extrabold">
                    {gd.sections.farmerCol}
                  </th>
                  <th className="py-2.5 pr-4 font-extrabold">
                    {gd.sections.totalLandCol}
                  </th>
                  <th className="py-2.5 pr-4 font-extrabold">
                    {gd.sections.activeLandCol}
                  </th>
                  <th className="py-2.5 pr-4 font-extrabold">
                    {gd.sections.idleLandCol}
                  </th>
                  <th className="py-2.5 pr-4 font-extrabold">
                    {gd.sections.utilizationCol}
                  </th>
                  <th className="py-2.5 font-extrabold">
                    {gd.sections.cropsCol}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFD7C4]/70">
                {leastCultivatedRows.map((row) => (
                  <tr key={row.id} className="text-[#1B261E]">
                    <td className="py-3 pr-4 font-bold">
                      <div>{row.farmerName}</div>
                      <div className="text-[11px] font-medium text-[#4C5E52]">
                        {row.district}
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-semibold">
                      {row.totalAcres} ac {row.cents} cents
                    </td>
                    <td className="py-3 pr-4 font-bold text-[#1B4332]">
                      {row.landInUse} ac
                    </td>
                    <td className="py-3 pr-4 font-bold text-[#B45309]">
                      {row.idle.toFixed(2)} ac
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-extrabold ${
                          row.pct < 75
                            ? "bg-[#FEF3C7] text-[#92400E]"
                            : "bg-[#E5F3EB] text-[#1B4332]"
                        }`}
                      >
                        {row.pct}%
                        {row.pct < 75 ? ` · ${gd.sections.priorityLow}` : ""}
                      </span>
                    </td>
                    <td className="py-3 font-medium text-[#4C5E52]">
                      {row.primaryCrops.join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 5. Official Report an Issue */}
        <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-base font-extrabold text-[#1B261E]">
            <MessageSquareWarning
              className="h-5 w-5 text-[#B45309]"
              aria-hidden="true"
            />
            <h2>{gd.sections.reportIssueTitle}</h2>
          </div>

          {reportSent && (
            <div className="flex items-center gap-2 rounded-2xl bg-[#E5F3EB] px-4 py-3 text-sm font-bold text-[#1B4332]">
              <CheckCircle2 className="h-4 w-4 text-[#2D6A4F]" aria-hidden="true" />
              <span>{gd.sections.reportSentToast}</span>
            </div>
          )}

          <form onSubmit={handleSubmitReport} className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              placeholder={gd.sections.issueTitleLabel}
              className="min-h-11 rounded-xl border border-[#CFC5B0] bg-white px-3.5 text-sm font-medium text-[#1B261E] focus:border-[#1B4332] focus:outline-none"
            />
            <input
              type="text"
              value={issueDesc}
              onChange={(e) => setIssueDesc(e.target.value)}
              placeholder={gd.sections.issueDescLabel}
              className="min-h-11 rounded-xl border border-[#CFC5B0] bg-white px-3.5 text-sm font-medium text-[#1B261E] focus:border-[#1B4332] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-11 rounded-xl bg-[#1B4332] px-5 text-sm font-extrabold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
            >
              {gd.sections.submitReportBtn}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
