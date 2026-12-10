"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Mail,
  MessageSquare,
  Phone,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";

export function SafetyReportsTab() {
  const { t } = useTranslation();
  const {
    state,
    resolveTripSos,
    acknowledgeOverproduction,
    resolveUserReport,
  } = useStore();
  const ad = t.adminDashboard;

  const activeSosTrips = state.transportTrips.filter((trip) => trip.sosAlert);

  return (
    <div className="space-y-6">
      {/* Live SOS Safety Alerts */}
      <section className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#991B1B]">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          <h2>{ad.labels.sosTitle}</h2>
        </div>

        {activeSosTrips.length === 0 ? (
          <p className="text-xs font-semibold text-[#1B4332]">
            {ad.labels.noSos}
          </p>
        ) : (
          <div className="space-y-3">
            {activeSosTrips.map((trip) => {
              const driver = state.transporters.find(
                (tr) => tr.id === trip.transporterId
              );
              return (
                <div
                  key={trip.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FCA5A5] bg-white p-4"
                >
                  <div className="text-xs">
                    <div className="text-sm font-extrabold text-[#991B1B]">
                      SOS · {driver?.fullName ?? trip.transporterId} (
                      {driver?.vehicleRc ?? trip.id})
                    </div>
                    <div className="mt-1 font-semibold text-[#1B261E]">
                      {trip.pickupLocation} → {trip.dropLocation}
                    </div>
                    <div className="mt-0.5 text-[#4C5E52]">
                      {trip.cropName} ({trip.weightKg} kg) · {trip.kmDistance} km
                      · ₹{trip.fare}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {driver && (
                      <a
                        href={`tel:+91${driver.phone}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#DFD7C4] bg-[#FAF7F0] px-3 py-1.5 text-xs font-bold text-[#1B261E] hover:bg-[#EBE3D2]"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{ad.actions.callUser}</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => resolveTripSos(trip.id)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#991B1B] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#7F1D1D] cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{ad.actions.clearSos}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Crop Overproduction Alerts */}
      <section className="rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#92400E]">
          <TrendingUp className="h-5 w-5" aria-hidden="true" />
          <h2>{ad.labels.overproductionTitle}</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {state.overproductionAlerts.map((alert) => (
            <div
              key={alert.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[#FDE68A] bg-white p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#1B261E]">
                    {alert.district} · {alert.cropName}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      alert.severity === "critical"
                        ? "bg-[#FEE2E2] text-[#991B1B]"
                        : "bg-[#FEF3C7] text-[#92400E]"
                    }`}
                  >
                    +{alert.surplusPercent}%
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#4C5E52]">
                  {alert.reportedAcres.toLocaleString("en-IN")} acres reported
                </p>
              </div>

              {alert.acknowledged ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1B4332]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {ad.actions.resolvedBadge}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => acknowledgeOverproduction(alert.id)}
                  className="inline-flex min-h-9 w-fit items-center gap-1.5 rounded-xl bg-[#92400E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#78350F] cursor-pointer"
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{ad.actions.acknowledge}</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Auto-SMS Cancellation Dispatch Logs */}
      <section className="rounded-2xl border border-[#DFD7C4] bg-white p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#1B4332]">
          <MessageSquare className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
          <h2>{ad.labels.smsLogsTitle}</h2>
        </div>

        {state.smsNotifications.length === 0 ? (
          <p className="text-xs text-[#4C5E52]">{ad.labels.noSmsLogs}</p>
        ) : (
          <div className="space-y-2.5">
            {state.smsNotifications.map((sms) => (
              <div
                key={sms.id}
                className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-xs text-[#1B261E]"
              >
                <div className="font-extrabold text-[#991B1B]">
                  {sms.recipientName} (+91 {sms.recipientPhone})
                </div>
                <p className="mt-1 font-medium">{sms.message}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* User Reports Queue */}
      <section className="rounded-2xl border border-[#DFD7C4] bg-white p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-[#1B4332]">
          {ad.labels.reportsTitle}
        </h2>

        <div className="space-y-3">
          {state.userReports.map((rep) => (
            <article
              key={rep.id}
              className="rounded-2xl border border-[#DFD7C4] bg-[#FAF7F0] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="inline-flex rounded-full bg-[#EBE3D2] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#1B261E]">
                    {rep.reporterRole}
                  </span>
                  <h3 className="mt-1.5 text-sm font-extrabold text-[#1B261E]">
                    {rep.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#4C5E52]">
                    {rep.reporterName} · {rep.reporterPhone} ·{" "}
                    {rep.reporterEmail}
                  </p>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    rep.status === "resolved"
                      ? "bg-[#E5F3EB] text-[#1B4332]"
                      : "bg-[#FEF3C7] text-[#92400E]"
                  }`}
                >
                  {rep.status === "resolved"
                    ? ad.actions.resolvedBadge
                    : rep.status}
                </span>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#1B261E]">
                {rep.description}
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={`tel:${rep.reporterPhone}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#DFD7C4] bg-white px-3.5 py-1.5 text-xs font-bold text-[#1B261E] hover:bg-[#EBE3D2]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#40916C]" aria-hidden="true" />
                  <span>{ad.actions.callUser}</span>
                </a>
                <a
                  href={`mailto:${rep.reporterEmail}?subject=${encodeURIComponent(
                    `Seva Bot Support: ${rep.title}`
                  )}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#DFD7C4] bg-white px-3.5 py-1.5 text-xs font-bold text-[#1B261E] hover:bg-[#EBE3D2]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#40916C]" aria-hidden="true" />
                  <span>{ad.actions.emailUser}</span>
                </a>
                {rep.status !== "resolved" && (
                  <button
                    type="button"
                    onClick={() => resolveUserReport(rep.id)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#1B4332] px-3.5 py-1.5 text-xs font-bold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                    <span>{ad.actions.markResolved}</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
