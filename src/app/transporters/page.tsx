"use client";

import React, { useState } from "react";
import { Truck } from "lucide-react";
import {
  AuthMethodToggle,
  AuthShell,
  EmailPasswordFields,
  EmailVerificationNotice,
  ErrorBanner,
  formatAuthError,
  PendingVerificationCard,
  PhoneOtpField,
  PoliciesConsentField,
  type AuthMethod,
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
    signUpWithEmailPassword,
    loginWithEmailPassword,
    loginRoleFromSupabase,
    logoutRole,
  } = useStore();

  const [tab, setTab] = useState<"signup" | "login">("signup");
  const [authMethod, setAuthMethod] = useState<AuthMethod>("email");
  const [error, setError] = useState<string | null>(null);
  const [verifyEmailPrompt, setVerifyEmailPrompt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Sign-Up
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginPhone, setLoginPhone] = useState("");
  const [loginOtpVerified, setLoginOtpVerified] = useState(false);

  const tr = t.auth.transporters;
  const inputCls =
    "min-h-11 w-full rounded-xl border border-[#C7D6CE] bg-white px-3.5 text-sm font-medium text-[#0F1F18] focus:border-[#059669] focus:outline-none";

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

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (phone.replace(/\D/g, "").length !== 10) {
      setError(t.authErrors.invalid_phone);
      return;
    }
    if (authMethod === "email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError(t.authErrors.invalid_email);
        return;
      }
      if (password.length < 6) {
        setError(t.authErrors.weak_password);
        return;
      }
    } else if (!signupOtpVerified) {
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

    let resolvedUid = authUid;
    if (authMethod === "email") {
      setBusy(true);
      const authRes = await signUpWithEmailPassword(
        email,
        password,
        "/transporters"
      );
      setBusy(false);
      if (!authRes.ok) {
        if (authRes.errorCode === "email_confirm_required") {
          setVerifyEmailPrompt(email.trim().toLowerCase());
          setError(null);
          return;
        }
        setError(formatAuthError(t, authRes.errorCode, authRes.meta));
        return;
      }
      resolvedUid = authRes.data.uid;
    }

    const res = registerTransporter({
      idOverride: resolvedUid ?? undefined,
      fullName,
      phone,
      email: authMethod === "email" ? email : undefined,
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
    if (busy) return;
    if (authMethod === "email") {
      setBusy(true);
      const res = await loginWithEmailPassword(
        "transporter",
        loginEmail,
        loginPassword
      );
      setBusy(false);
      if (!res.ok) {
        setError(formatAuthError(t, res.errorCode, res.meta));
        return;
      }
      setError(null);
      return;
    }
    if (!loginOtpVerified) {
      setError(t.authErrors.invalid_otp);
      return;
    }
    if (isSupabaseConfigured) {
      setBusy(true);
      const liveRes = await loginRoleFromSupabase("transporter");
      setBusy(false);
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
      <div className="inline-flex rounded-2xl border border-[#D8E4DD] bg-[#F4F8F5] p-1">
        <button
          type="button"
          onClick={() => {
            setTab("signup");
            setError(null);
          }}
          className={`min-h-10 rounded-xl px-4 text-sm font-bold transition cursor-pointer ${
            tab === "signup"
              ? "bg-[#059669] text-white"
              : "text-[#0F1F18] hover:bg-[#E7F0EA]"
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
              ? "bg-[#059669] text-white"
              : "text-[#0F1F18] hover:bg-[#E7F0EA]"
          }`}
        >
          {t.auth.loginTab}
        </button>
      </div>

      <div className="mt-4">
        <ErrorBanner message={error} />
        {verifyEmailPrompt && (
          <EmailVerificationNotice
            email={verifyEmailPrompt}
            redirectPath="/transporters"
            onGoToLogin={() => {
              setLoginEmail(verifyEmailPrompt);
              setAuthMethod("email");
              setTab("login");
              setVerifyEmailPrompt(null);
              setError(null);
            }}
          />
        )}
      </div>

      {tab === "signup" ? (
        <form
          onSubmit={(e) => void handleSignUp(e)}
          className="mt-5 space-y-4"
        >
          <AuthMethodToggle
            method={authMethod}
            onChange={(m) => {
              setAuthMethod(m);
              setError(null);
            }}
          />

          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
              {tr.fullNameLabel}
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputCls}
            />
          </div>

          {authMethod === "email" ? (
            <EmailPasswordFields
              email={email}
              onEmailChange={setEmail}
              password={password}
              onPasswordChange={setPassword}
              phone={phone}
              onPhoneChange={setPhone}
            />
          ) : (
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
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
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
              <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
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
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
                <Truck className="h-4 w-4 text-[#059669]" aria-hidden="true" />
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
              <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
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
              <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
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
              <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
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
            disabled={busy}
            className="min-h-12 w-full rounded-2xl bg-[#059669] px-6 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
          >
            {tr.submitBtn}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => void handleLogin(e)}
          className="mt-5 space-y-5"
        >
          <AuthMethodToggle
            method={authMethod}
            onChange={(m) => {
              setAuthMethod(m);
              setError(null);
            }}
          />

          {authMethod === "email" ? (
            <EmailPasswordFields
              email={loginEmail}
              onEmailChange={setLoginEmail}
              password={loginPassword}
              onPasswordChange={setLoginPassword}
            />
          ) : (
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
          )}

          <button
            type="submit"
            disabled={busy}
            className="min-h-12 w-full rounded-2xl bg-[#059669] px-6 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
          >
            {tr.loginBtn}
          </button>

          {!isSupabaseConfigured && (
            <div className="rounded-2xl border border-dashed border-[#A7F3D0] bg-[#F4F8F5] p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#435A4E]">
                {t.common.demoHelperTitle}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {authMethod === "email" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLoginEmail("transporter@sevabot.in");
                      setLoginPassword("SevaDemo@123");
                      setError(null);
                    }}
                    className="rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#065F46] cursor-pointer"
                  >
                    Verified: transporter@sevabot.in (Karthik)
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginPhone("9876500001");
                        setLoginOtpVerified(true);
                        setError(null);
                      }}
                      className="rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#065F46] cursor-pointer"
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
                  </>
                )}
              </div>
            </div>
          )}
        </form>
      )}
    </AuthShell>
  );
}
