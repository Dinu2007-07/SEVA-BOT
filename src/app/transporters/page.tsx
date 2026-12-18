"use client";

import React, { useState } from "react";
import { Truck } from "lucide-react";
import {
  AuthShell,
  ErrorBanner,
  formatAuthError,
  PendingVerificationCard,
  PhoneOtpField,
  PoliciesConsentField,
} from "@/components/auth/AuthPrimitives";
import { TransporterDashboard } from "@/components/transporters/TransporterDashboard";
import { useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function TransportersAuthPage() {
  const { t } = useTranslation();
  const {
    state,
    activeTransporter,
    registerTransporter,
    loginTransporterByPhone,
    loginRoleFromSupabase,
    logoutRole,
  } = useStore();

  const [tab, setTab] = useState<"signup" | "login">("signup");
  const [error, setError] = useState<string | null>(null);

  // Sign-Up
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [signupOtpVerified, setSignupOtpVerified] = useState(false);
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [drivingLicense, setDrivingLicense] = useState("");
  const [vehicleRc, setVehicleRc] = useState("");
  const [vehicleType, setVehicleType] = useState(
    state.kmRates[1]?.vehicleType ?? "Mini Truck (Tata Ace)"
  );
  const [capacityKg, setCapacityKg] = useState("1500");
  const [insuranceNumber, setInsuranceNumber] = useState("");
  const [bankOrUpi, setBankOrUpi] = useState("");
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);

  // Returning Login
  const [loginPhone, setLoginPhone] = useState("");
  const [loginOtpVerified, setLoginOtpVerified] = useState(false);

  const tr = t.auth.transporters;
  const inputCls =
    "min-h-11 w-full rounded-xl border border-[#CFC5B0] bg-white px-3.5 text-sm font-medium text-[#1B261E] focus:border-[#1B4332] focus:outline-none";

  if (activeTransporter) {
    if (!activeTransporter.verifiedBadge) {
      return (
        <AuthShell roleId="transporters">
          <PendingVerificationCard
            roleType="transporter"
            entityId={activeTransporter.id}
            name={activeTransporter.fullName}
            subtitle={`${activeTransporter.vehicleType} · ${activeTransporter.vehicleRc} · +91 ${activeTransporter.phone}`}
            title={tr.pendingTitle}
            description={tr.pendingDesc}
            status={activeTransporter.verificationStatus}
            onLogout={() => logoutRole("transporters")}
          />
        </AuthShell>
      );
    }

    return <TransporterDashboard transporter={activeTransporter} />;
  }

  const handleSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupOtpVerified) {
      setError(t.authErrors.invalid_otp);
      return;
    }
    if (
      !fullName.trim() ||
      !drivingLicense.trim() ||
      !vehicleRc.trim() ||
      !vehicleType.trim() ||
      !insuranceNumber.trim() ||
      !bankOrUpi.trim()
    ) {
      setError(t.authErrors.required_fields);
      return;
    }
    if (!acceptedPolicies) {
      setError(t.authErrors.consent_required);
      return;
    }
    const res = registerTransporter({
      idOverride: authUid ?? undefined,
      fullName,
      phone,
      drivingLicense,
      vehicleRc,
      vehicleType,
      vehicleCapacityKg: Number(capacityKg) || 1000,
      insuranceNumber,
      bankOrUpi,
    });
    if (!res.ok) {
      setError(formatAuthError(t, res.errorCode));
      return;
    }
    setError(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginOtpVerified) {
      setError(t.authErrors.invalid_otp);
      return;
    }
    if (isSupabaseConfigured) {
      const liveRes = await loginRoleFromSupabase("transporter");
      if (!liveRes.ok) {
        setError(formatAuthError(t, liveRes.errorCode));
        return;
      }
      setError(null);
      return;
    }
    const res = loginTransporterByPhone(loginPhone);
    if (!res.ok) {
      setError(formatAuthError(t, res.errorCode));
      return;
    }
    setError(null);
  };

  return (
    <AuthShell roleId="transporters">
      <div className="inline-flex rounded-2xl border border-[#DFD7C4] bg-[#F4EFE4] p-1">
        <button
          type="button"
          onClick={() => {
            setTab("signup");
            setError(null);
          }}
          className={`min-h-10 rounded-xl px-4 text-sm font-bold transition cursor-pointer ${
            tab === "signup"
              ? "bg-[#1B4332] text-[#FAF7F0]"
              : "text-[#1B261E] hover:bg-[#EBE3D2]"
          }`}
        >
          {t.auth.signUpTab}
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("login");
            setError(null);
          }}
          className={`min-h-10 rounded-xl px-4 text-sm font-bold transition cursor-pointer ${
            tab === "login"
              ? "bg-[#1B4332] text-[#FAF7F0]"
              : "text-[#1B261E] hover:bg-[#EBE3D2]"
          }`}
        >
          {t.auth.loginTab}
        </button>
      </div>

      <div className="mt-4">
        <ErrorBanner message={error} />
      </div>

      {tab === "signup" ? (
        <form onSubmit={handleSignUp} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
              {tr.fullNameLabel}
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputCls}
            />
          </div>

          <PhoneOtpField
            phone={phone}
            onPhoneChange={(v) => {
              setPhone(v);
              setSignupOtpVerified(false);
              setAuthUid(null);
            }}
            otpVerified={signupOtpVerified}
            onOtpVerified={(uid) => {
              setSignupOtpVerified(true);
              setAuthUid(uid ?? null);
            }}
            onError={setError}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
                {tr.dlLabel}
              </label>
              <input
                type="text"
                value={drivingLicense}
                onChange={(e) => setDrivingLicense(e.target.value.toUpperCase())}
                placeholder="TN49-20210012345"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
                {tr.rcLabel}
              </label>
              <input
                type="text"
                value={vehicleRc}
                onChange={(e) => setVehicleRc(e.target.value.toUpperCase())}
                placeholder="TN-49-BZ-4421"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#1B261E]">
                <Truck className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
                <span>{tr.vehicleTypeLabel}</span>
              </label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className={inputCls}
              >
                {state.kmRates.map((rate) => (
                  <option key={rate.id} value={rate.vehicleType}>
                    {rate.vehicleType} ({rate.capacityLabel})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
                {tr.capacityLabel}
              </label>
              <input
                type="number"
                min={100}
                value={capacityKg}
                onChange={(e) => setCapacityKg(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
                {tr.insuranceLabel}
              </label>
              <input
                type="text"
                value={insuranceNumber}
                onChange={(e) => setInsuranceNumber(e.target.value.toUpperCase())}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
                {tr.bankUpiLabel}
              </label>
              <input
                type="text"
                value={bankOrUpi}
                onChange={(e) => setBankOrUpi(e.target.value)}
                placeholder="name@okaxis"
                className={inputCls}
              />
            </div>
          </div>

          <PoliciesConsentField
            checked={acceptedPolicies}
            onChange={setAcceptedPolicies}
          />

          <button
            type="submit"
            className="min-h-12 w-full rounded-2xl bg-[#1B4332] px-6 text-sm font-bold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
          >
            {tr.submitBtn}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => void handleLogin(e)}
          className="mt-5 space-y-5"
        >
          <PhoneOtpField
            phone={loginPhone}
            onPhoneChange={(v) => {
              setLoginPhone(v);
              setLoginOtpVerified(false);
            }}
            otpVerified={loginOtpVerified}
            onOtpVerified={() => setLoginOtpVerified(true)}
            onError={setError}
          />

          <button
            type="submit"
            className="min-h-12 w-full rounded-2xl bg-[#1B4332] px-6 text-sm font-bold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
          >
            {tr.loginBtn}
          </button>

          {!isSupabaseConfigured && (
            <div className="rounded-2xl border border-dashed border-[#B7DFC7] bg-[#F4EFE4] p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#4C5E52]">
                {t.common.demoHelperTitle}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLoginPhone("9876500001");
                    setLoginOtpVerified(true);
                    setError(null);
                  }}
                  className="rounded-xl bg-[#E5F3EB] px-3 py-2 text-xs font-bold text-[#1B4332] cursor-pointer"
                >
                  Verified: 9876500001 (Karthik)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginPhone("9876500002");
                    setLoginOtpVerified(true);
                    setError(null);
                  }}
                  className="rounded-xl bg-[#FEF3C7] px-3 py-2 text-xs font-bold text-[#92400E] cursor-pointer"
                >
                  Pending: 9876500002 (Surya Tempo)
                </button>
              </div>
            </div>
          )}
        </form>
      )}
    </AuthShell>
  );
}
