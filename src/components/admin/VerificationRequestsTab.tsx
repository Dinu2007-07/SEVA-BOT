"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  Building2,
  Landmark,
  PlusCircle,
  Sprout,
  Trash2,
  Truck,
  ShoppingBasket,
  XCircle,
} from "lucide-react";
import { ErrorBanner, formatAuthError } from "@/components/auth/AuthPrimitives";
import { useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { VerificationStatus } from "@/lib/types";

type VerificationFilter = "farmers" | "transporters" | "marketers" | "govt";

function StatusBadge({ status }: { status: VerificationStatus }) {
  const { t } = useTranslation();
  if (status === "verified") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#065F46]">
        <BadgeCheck className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
        {t.common.verifiedBadge}
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-3 py-1 text-xs font-bold text-[#991B1B]">
        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
        {t.common.rejectedBadge}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#92400E]">
      {t.common.pendingBadge}
    </span>
  );
}

function VerificationActions({
  role,
  id,
  status,
  rejectionReason,
}: {
  role: "farmer" | "transporter" | "marketer";
  id: string;
  status: VerificationStatus;
  rejectionReason?: string;
}) {
  const { t } = useTranslation();
  const { setVerificationStatus } = useStore();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const ad = t.adminDashboard;

  return (
    <div className="mt-4 border-t border-[#D8E4DD] pt-4 space-y-3">
      {status === "rejected" && rejectionReason && (
        <div className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B]">
          {ad.labels.rejectionReason}: {rejectionReason}
        </div>
      )}

      {rejectOpen ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={ad.actions.reasonPlaceholder}
            className="min-h-10 flex-1 rounded-xl border border-[#FCA5A5] bg-white px-3 text-sm text-[#0F1F18] focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setVerificationStatus(role, id, "rejected", reason);
                setRejectOpen(false);
                setReason("");
              }}
              className="min-h-10 rounded-xl bg-[#B91C1C] px-4 text-xs font-bold text-white hover:bg-[#991B1B] cursor-pointer"
            >
              {ad.actions.confirmReject}
            </button>
            <button
              type="button"
              onClick={() => {
                setRejectOpen(false);
                setReason("");
              }}
              className="min-h-10 rounded-xl border border-[#D8E4DD] bg-[#F4F8F5] px-3 text-xs font-bold text-[#0F1F18] cursor-pointer"
            >
              {ad.actions.cancel}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setVerificationStatus(role, id, "verified")}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#047857] cursor-pointer"
          >
            <BadgeCheck className="h-4 w-4 text-[#ECFDF5]" aria-hidden="true" />
            <span>{ad.actions.verifyBadge}</span>
          </button>
          <button
            type="button"
            onClick={() => setRejectOpen(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#FEE2E2] px-4 py-2 text-xs font-bold text-[#991B1B] transition hover:bg-[#FECACA] cursor-pointer"
          >
            <XCircle className="h-4 w-4" aria-hidden="true" />
            <span>{ad.actions.reject}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function VerificationRequestsTab() {
  const { t } = useTranslation();
  const { state, addGovtOfficial, removeGovtOfficial, provisionAccountViaAdmin } = useStore();
  const [filter, setFilter] = useState<VerificationFilter>("farmers");

  // Govt allowlist form state
  const [govtEmail, setGovtEmail] = useState("");
  const [officialName, setOfficialName] = useState("");
  const [designation, setDesignation] = useState("");
  const [district, setDistrict] = useState("");
  const [securityPin, setSecurityPin] = useState("");
  const [govtError, setGovtError] = useState<string | null>(null);

  // Admin account provisioning state (calls /api/admin/accounts)
  const [provRole, setProvRole] = useState<"government" | "farmer" | "transporter" | "marketer">("government");
  const [provName, setProvName] = useState("");
  const [provEmail, setProvEmail] = useState("");
  const [provPassword, setProvPassword] = useState("");
  const [provPhone, setProvPhone] = useState("");
  const [provDesignation, setProvDesignation] = useState("");
  const [provDistrict, setProvDistrict] = useState("");
  const [provPin, setProvPin] = useState("");
  const [provBusy, setProvBusy] = useState(false);
  const [provMessage, setProvMessage] = useState<string | null>(null);
  const [provError, setProvError] = useState<string | null>(null);

  const ad = t.adminDashboard;

  const pendingFarmers = state.farmers.filter(
    (f) => f.verificationStatus === "pending"
  ).length;
  const pendingTransporters = state.transporters.filter(
    (tr) => tr.verificationStatus === "pending"
  ).length;
  const pendingMarketers = state.marketers.filter(
    (m) => m.verificationStatus === "pending"
  ).length;

  const sortedFarmers = [...state.farmers].sort((a, b) =>
    a.verificationStatus === "pending" && b.verificationStatus !== "pending"
      ? -1
      : 1
  );
  const sortedTransporters = [...state.transporters].sort((a, b) =>
    a.verificationStatus === "pending" && b.verificationStatus !== "pending"
      ? -1
      : 1
  );
  const sortedMarketers = [...state.marketers].sort((a, b) =>
    a.verificationStatus === "pending" && b.verificationStatus !== "pending"
      ? -1
      : 1
  );

  const handleAddGovt = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addGovtOfficial({
      email: govtEmail,
      officialName,
      designation,
      district,
      securityPin,
    });
    if (!res.ok) {
      setGovtError(formatAuthError(t, res.errorCode));
      return;
    }
    setGovtError(null);
    setGovtEmail("");
    setOfficialName("");
    setDesignation("");
    setDistrict("");
    setSecurityPin("");
  };

  const pills: Array<{
    id: VerificationFilter;
    label: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: "farmers",
      label: ad.filters.farmers,
      count: pendingFarmers,
      icon: Sprout,
    },
    {
      id: "transporters",
      label: ad.filters.transporters,
      count: pendingTransporters,
      icon: Truck,
    },
    {
      id: "marketers",
      label: ad.filters.marketers,
      count: pendingMarketers,
      icon: ShoppingBasket,
    },
    {
      id: "govt",
      label: ad.filters.govtEmails,
      count: state.govtAllowlist.length,
      icon: Landmark,
    },
  ];

  const inputCls =
    "min-h-10 w-full rounded-xl border border-[#C7D6CE] bg-white px-3 text-sm text-[#0F1F18] focus:border-[#059669] focus:outline-none";

  return (
    <div className="space-y-5">
      {/* 4 Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {pills.map((pill) => {
          const Icon = pill.icon;
          const active = filter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilter(pill.id)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-2xl border px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                active
                  ? "border-[#059669] bg-[#059669] text-white shadow-xs"
                  : "border-[#D8E4DD] bg-[#F4F8F5] text-[#0F1F18] hover:bg-[#E7F0EA]"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{pill.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                  active
                    ? "bg-[#10B981] text-[#06140F]"
                    : "bg-[#DFD7C4] text-[#0F1F18]"
                }`}
              >
                {pill.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Farmers Queue */}
      {filter === "farmers" && (
        <div className="grid gap-4">
          {sortedFarmers.map((farmer) => (
            <article
              key={farmer.id}
              className="rounded-2xl border border-[#D8E4DD] bg-white p-5 shadow-2xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-[#0F1F18]">
                    {farmer.fullName}
                  </h3>
                  <p className="text-sm font-semibold text-[#059669]">
                    +91 {farmer.phone}
                  </p>
                </div>
                <StatusBadge status={farmer.verificationStatus} />
              </div>

              <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-xl bg-white p-3">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.aadhaar}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {farmer.aadhaarNumber}
                  </dd>
                  <dd className="mt-0.5 text-[11px] font-bold text-[#059669]">
                    {ad.labels.refId}: {farmer.aadhaarRefId}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.pan}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {farmer.panNumber}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.patta}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {farmer.pattaDetails}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3 sm:col-span-2">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.bank}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {farmer.accountHolderName} · A/C {farmer.bankAccountNumber} ·{" "}
                    {farmer.bankName} ({farmer.bankBranch})
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.location}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {farmer.city}, {farmer.state}, {farmer.country}
                  </dd>
                </div>
              </dl>

              <VerificationActions
                role="farmer"
                id={farmer.id}
                status={farmer.verificationStatus}
                rejectionReason={farmer.rejectionReason}
              />
            </article>
          ))}
        </div>
      )}

      {/* Transporters Queue */}
      {filter === "transporters" && (
        <div className="grid gap-4">
          {sortedTransporters.map((tr) => (
            <article
              key={tr.id}
              className="rounded-2xl border border-[#D8E4DD] bg-white p-5 shadow-2xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-[#0F1F18]">
                    {tr.fullName}
                  </h3>
                  <p className="text-sm font-semibold text-[#059669]">
                    +91 {tr.phone}
                  </p>
                </div>
                <StatusBadge status={tr.verificationStatus} />
              </div>

              <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-xl bg-white p-3">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.license}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {tr.drivingLicense}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.rc}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {tr.vehicleRc}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.vehicle}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {tr.vehicleType} ({tr.vehicleCapacityKg} kg)
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.insurance}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {tr.insuranceNumber}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3 sm:col-span-2">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.bankUpi}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {tr.bankOrUpi}
                  </dd>
                </div>
              </dl>

              <VerificationActions
                role="transporter"
                id={tr.id}
                status={tr.verificationStatus}
                rejectionReason={tr.rejectionReason}
              />
            </article>
          ))}
        </div>
      )}

      {/* Marketers Queue */}
      {filter === "marketers" && (
        <div className="grid gap-4">
          {sortedMarketers.map((mk) => (
            <article
              key={mk.id}
              className="rounded-2xl border border-[#D8E4DD] bg-white p-5 shadow-2xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-[#0F1F18]">
                    {mk.businessName}
                  </h3>
                  <p className="text-sm font-semibold text-[#059669]">
                    +91 {mk.phone}
                  </p>
                </div>
                <StatusBadge status={mk.verificationStatus} />
              </div>

              <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-xl bg-white p-3">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.category}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {t.auth.marketers.categories[mk.buyerCategory]}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <dt className="font-bold text-[#435A4E]">
                    {ad.labels.aadhaar} / {ad.labels.pan}
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {mk.aadhaarOrPan}
                  </dd>
                  <dd className="mt-0.5 text-[11px] font-bold text-[#059669]">
                    {ad.labels.refId}: {mk.kycRefId}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.gst}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {mk.gstOrTradeLicense || ad.labels.optionalNone}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3 sm:col-span-3">
                  <dt className="font-bold text-[#435A4E]">{ad.labels.address}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F1F18]">
                    {mk.deliveryAddress}
                  </dd>
                </div>
              </dl>

              <VerificationActions
                role="marketer"
                id={mk.id}
                status={mk.verificationStatus}
                rejectionReason={mk.rejectionReason}
              />
            </article>
          ))}
        </div>
      )}

      {/* Govt Emails Allowlist */}
      {filter === "govt" && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddGovt}
            className="rounded-2xl border border-[#D8E4DD] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#065F46]">
              <Building2 className="h-4 w-4 text-[#059669]" aria-hidden="true" />
              <span>{ad.actions.addGovtEmail}</span>
            </div>

            <ErrorBanner message={govtError} />

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input
                type="email"
                value={govtEmail}
                onChange={(e) => setGovtEmail(e.target.value)}
                placeholder={ad.labels.govtEmail}
                className={inputCls}
              />
              <input
                type="text"
                value={officialName}
                onChange={(e) => setOfficialName(e.target.value)}
                placeholder={ad.labels.officialName}
                className={inputCls}
              />
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder={ad.labels.designation}
                className={inputCls}
              />
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder={ad.labels.district}
                className={inputCls}
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={securityPin}
                onChange={(e) =>
                  setSecurityPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder={ad.labels.govtPin}
                className={inputCls}
              />
              <button
                type="submit"
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-4 text-xs font-bold text-white hover:bg-[#047857] cursor-pointer"
              >
                <PlusCircle className="h-4 w-4 text-[#ECFDF5]" aria-hidden="true" />
                <span>{ad.actions.addGovtEmail}</span>
              </button>
            </div>
          </form>

          <div className="grid gap-3">
            {state.govtAllowlist.map((gov) => (
              <div
                key={gov.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D8E4DD] bg-white px-5 py-4"
              >
                <div>
                  <div className="text-sm font-extrabold text-[#0F1F18]">
                    {gov.officialName}{" "}
                    <span className="font-semibold text-[#059669]">
                      · {gov.designation}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#435A4E]">
                    {gov.email} · {gov.district} · PIN: {gov.securityPin}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeGovtOfficial(gov.id)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#FEE2E2] px-3 py-1.5 text-xs font-bold text-[#991B1B] hover:bg-[#FECACA] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{ad.actions.remove}</span>
                </button>
              </div>
            ))}
          </div>

          {/* Server-Side Account Provisioning (Auth + Profile + Allowlist) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (provBusy) return;
              setProvError(null);
              setProvMessage(null);
              setProvBusy(true);
              void provisionAccountViaAdmin({
                role: provRole,
                fullName: provName,
                email: provEmail,
                password: provPassword,
                phone: provPhone || undefined,
                designation: provDesignation || undefined,
                district: provDistrict || undefined,
                securityPin: provPin || undefined,
              })
                .then((res) => {
                  if (!res.ok) {
                    setProvError("Account provisioning failed. Check the Database Sync Error banner for details.");
                    return;
                  }
                  setProvMessage(`Created verified ${res.data.role} account: ${res.data.email}`);
                  setProvName("");
                  setProvEmail("");
                  setProvPassword("");
                  setProvPhone("");
                  setProvDesignation("");
                  setProvDistrict("");
                  setProvPin("");
                })
                .finally(() => setProvBusy(false));
            }}
            className="rounded-2xl border border-[#D4AF37]/45 bg-[#FEF9E7]/60 p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-extrabold text-[#06140F]">
                Provision Real Verified Account (Auth + Profile)
              </div>
              <span className="rounded-full bg-[#06140F] px-2.5 py-0.5 text-[10px] font-bold text-[#D4AF37]">
                email_confirm: true
              </span>
            </div>
            <ErrorBanner message={provError} />
            {provMessage && (
              <div className="rounded-xl border border-[#6EE7B7] bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#065F46]">
                {provMessage}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <select
                value={provRole}
                onChange={(e) =>
                  setProvRole(
                    e.target.value as "government" | "farmer" | "transporter" | "marketer"
                  )
                }
                className={inputCls}
              >
                <option value="government">Government Official</option>
                <option value="farmer">Farmer</option>
                <option value="transporter">Transporter</option>
                <option value="marketer">Marketer</option>
              </select>
              <input
                type="text"
                required
                value={provName}
                onChange={(e) => setProvName(e.target.value)}
                placeholder="Full Name"
                className={inputCls}
              />
              <input
                type="email"
                required
                value={provEmail}
                onChange={(e) => setProvEmail(e.target.value)}
                placeholder="Email (lowercase normalized)"
                className={inputCls}
              />
              <input
                type="password"
                required
                minLength={6}
                value={provPassword}
                onChange={(e) => setProvPassword(e.target.value)}
                placeholder="Temporary Password (min 6)"
                className={inputCls}
              />
              <input
                type="tel"
                value={provPhone}
                onChange={(e) => setProvPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="Phone (10 digits, optional)"
                className={inputCls}
              />
              {provRole === "government" && (
                <>
                  <input
                    type="text"
                    value={provDesignation}
                    onChange={(e) => setProvDesignation(e.target.value)}
                    placeholder="Designation"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={provDistrict}
                    onChange={(e) => setProvDistrict(e.target.value)}
                    placeholder="District"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={provPin}
                    onChange={(e) => setProvPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="4-digit Security PIN"
                    className={inputCls}
                  />
                </>
              )}
              <button
                type="submit"
                disabled={provBusy}
                className="seva-interactive inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#06140F] px-4 text-xs font-bold text-[#10B981] hover:bg-[#0B261C] disabled:opacity-50 cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>{provBusy ? "Creating..." : "Create Verified Account"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
