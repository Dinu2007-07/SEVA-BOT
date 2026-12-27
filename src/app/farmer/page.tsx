"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  MapPin,
  UserCheck,
  UserPlus,
} from "lucide-react";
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
import { FarmerDashboard } from "@/components/farmer/FarmerDashboard";
import { maskAadhaarNumber } from "@/lib/compliance";
import { useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function FarmerAuthPage() {
  const { t } = useTranslation();
  const {
    activeFarmer,
    registerFarmer,
    loginFarmerByPhone,
    signUpWithEmailPassword,
    loginWithEmailPassword,
    loginRoleFromSupabase,
    logoutRole,
  } = useStore();

  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [authMethod, setAuthMethod] = useState<AuthMethod>("email");
  const [step, setStep] = useState<1 | 2>(1);
  const [error, setError] = useState<string | null>(null);
  const [verifyEmailPrompt, setVerifyEmailPrompt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Step 1 fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [signupOtpVerified, setSignupOtpVerified] = useState(false);
  const [authUid, setAuthUid] = useState<string | null>(null);

  // Returning login fields
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginPhone, setLoginPhone] = useState("");
  const [loginOtpVerified, setLoginOtpVerified] = useState(false);

  const [panNumber, setPanNumber] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankBranch, setBankBranch] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [country, setCountry] = useState("India");
  const [pattaDetails, setPattaDetails] = useState("");
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);

  const f = t.auth.farmer;
  const bigInputCls =
    "min-h-13 w-full rounded-2xl border border-[#C7D6CE] bg-white px-4 text-base font-semibold text-[#0F1F18] focus:border-[#059669] focus:outline-none";

  // Logged-in farmer view (Pending 6-12 hr lock OR Verified Badge workspace)
  if (activeFarmer) {
    if (!activeFarmer.verifiedBadge) {
      return (
        <AuthShell roleId="farmer">
          <PendingVerificationCard
            roleType="farmer"
            entityId={activeFarmer.id}
            name={activeFarmer.fullName}
            subtitle={`+91 ${activeFarmer.phone} · ${activeFarmer.pattaDetails}`}
            title={f.pendingTitle}
            description={f.pendingDesc}
            status={activeFarmer.verificationStatus}
            onLogout={() => logoutRole("farmer")}
          />
        </AuthShell>
      );
    }

    return <FarmerDashboard farmer={activeFarmer} />;
  }

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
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
    const isAlreadyMasked = /^XXXX-XXXX-\d{4}$/.test(aadhaarNumber);
    if (!isAlreadyMasked && aadhaarNumber.replace(/\D/g, "").length !== 12) {
      setError(t.authErrors.invalid_aadhaar);
      return;
    }
    setError(null);
    // Immediately minimize Aadhaar to masked last 4 digits before moving to Step 2.
    setAadhaarNumber(maskAadhaarNumber(aadhaarNumber));
    if (!accountHolderName && fullName) {
      setAccountHolderName(fullName);
    }
    setStep(2);
  };

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (
      !panNumber.trim() ||
      !bankAccountNumber.trim() ||
      !accountHolderName.trim() ||
      !bankName.trim() ||
      !bankBranch.trim() ||
      !city.trim() ||
      !stateName.trim() ||
      !country.trim() ||
      !pattaDetails.trim()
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
      const authRes = await signUpWithEmailPassword(email, password, "/farmer");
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

    const res = registerFarmer({
      idOverride: resolvedUid ?? undefined,
      fullName: fullName || accountHolderName,
      phone,
      email: authMethod === "email" ? email : undefined,
      aadhaarNumber: maskAadhaarNumber(aadhaarNumber),
      panNumber,
      bankAccountNumber,
      accountHolderName,
      bankName,
      bankBranch,
      city,
      state: stateName,
      country,
      pattaDetails,
    });
    if (!res.ok) {
      setError(formatAuthError(t, res.errorCode));
      return;
    }
    setError(null);
  };

  const handleReturningLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (authMethod === "email") {
      setBusy(true);
      const res = await loginWithEmailPassword(
        "farmer",
        loginEmail,
        loginPassword
      );
      setBusy(false);
      if (!res.ok) {
        if (res.errorCode === "email_confirm_required") {
          setVerifyEmailPrompt(loginEmail.trim().toLowerCase());
          setError(null);
          return;
        }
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
      const liveRes = await loginRoleFromSupabase("farmer");
      setBusy(false);
      if (!liveRes.ok) {
        setError(formatAuthError(t, liveRes.errorCode));
        return;
      }
      setError(null);
      return;
    }
    const res = loginFarmerByPhone(loginPhone);
    if (!res.ok) {
      setError(formatAuthError(t, res.errorCode));
      return;
    }
    setError(null);
  };

  return (
    <AuthShell roleId="farmer">
      {/* Extra-Simple Big-Button Role Mode Toggle */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setError(null);
          }}
          className={`flex min-h-14 items-center justify-center gap-2.5 rounded-2xl border-2 px-4 py-3 text-base font-extrabold transition cursor-pointer ${
            mode === "signup"
              ? "border-[#059669] bg-[#059669] text-white shadow-sm"
              : "border-[#D8E4DD] bg-[#F4F8F5] text-[#0F1F18] hover:bg-[#E7F0EA]"
          }`}
        >
          <UserPlus className="h-5 w-5" aria-hidden="true" />
          <span>{f.newFarmerBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError(null);
          }}
          className={`flex min-h-14 items-center justify-center gap-2.5 rounded-2xl border-2 px-4 py-3 text-base font-extrabold transition cursor-pointer ${
            mode === "login"
              ? "border-[#059669] bg-[#059669] text-white shadow-sm"
              : "border-[#D8E4DD] bg-[#F4F8F5] text-[#0F1F18] hover:bg-[#E7F0EA]"
          }`}
        >
          <UserCheck className="h-5 w-5" aria-hidden="true" />
          <span>{f.returningFarmerBtn}</span>
        </button>
      </div>

      <div className="mt-5">
        <ErrorBanner message={error} />
        {verifyEmailPrompt && (
          <EmailVerificationNotice
            email={verifyEmailPrompt}
            redirectPath="/farmer"
            onGoToLogin={() => {
              setLoginEmail(verifyEmailPrompt);
              setAuthMethod("email");
              setMode("login");
              setVerifyEmailPrompt(null);
              setError(null);
            }}
          />
        )}
      </div>

      {mode === "signup" ? (
        <div className="mt-5 space-y-5">
          {/* Step Progress Bar */}
          <div className="flex items-center gap-2 rounded-2xl bg-[#ECFDF5] px-4 py-3 text-sm font-bold text-[#065F46]">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#059669] text-xs text-white">
              {step}
            </span>
            <span>{step === 1 ? f.step1Badge : f.step2Badge}</span>
          </div>

          {step === 1 ? (
            <form onSubmit={handleNextStep} className="space-y-4">
              <AuthMethodToggle
                method={authMethod}
                onChange={(m) => {
                  setAuthMethod(m);
                  setError(null);
                }}
                large
              />

              <div>
                <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
                  {f.fullNameLabel}
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={bigInputCls}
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
                  large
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
                  large
                  onError={setError}
                />
              )}

              <div>
                <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
                  {f.aadhaarLabel}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={aadhaarNumber}
                  onChange={(e) =>
                    setAadhaarNumber(e.target.value.replace(/\D/g, "").slice(0, 12))
                  }
                  placeholder="123456789012"
                  className={bigInputCls}
                />
                <p className="mt-1.5 text-xs font-semibold text-[#059669]">
                  {f.aadhaarMaskNotice}
                  {aadhaarNumber.length === 12
                    ? ` → ${maskAadhaarNumber(aadhaarNumber)}`
                    : ""}
                </p>
              </div>

              <button
                type="submit"
                className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#059669] px-6 text-lg font-extrabold text-white shadow-sm transition hover:bg-[#047857] cursor-pointer"
              >
                <span>{t.auth.continueBtn}</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => void handleSubmitKyc(e)}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
                    <FileText className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                    <span>{f.panLabel}</span>
                  </label>
                  <input
                    type="text"
                    value={panNumber}
                    onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                    placeholder="ABCDE1234F"
                    className={bigInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
                    <Building2 className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                    <span>{f.bankAccLabel}</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={bankAccountNumber}
                    onChange={(e) =>
                      setBankAccountNumber(e.target.value.replace(/\D/g, ""))
                    }
                    className={bigInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
                    {f.holderNameLabel}
                  </label>
                  <input
                    type="text"
                    value={accountHolderName}
                    onChange={(e) => setAccountHolderName(e.target.value)}
                    className={bigInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
                    {f.bankNameLabel}
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className={bigInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
                    {f.bankBranchLabel}
                  </label>
                  <input
                    type="text"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                    className={bigInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
                    <MapPin className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                    <span>{f.cityLabel}</span>
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={bigInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
                    {f.stateLabel}
                  </label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className={bigInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
                    {f.countryLabel}
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className={bigInputCls}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
                  {f.pattaLabel}
                </label>
                <input
                  type="text"
                  value={pattaDetails}
                  onChange={(e) => setPattaDetails(e.target.value)}
                  placeholder="Patta No. 418 / Survey 112-2B"
                  className={bigInputCls}
                />
              </div>

              <PoliciesConsentField
                checked={acceptedPolicies}
                onChange={setAcceptedPolicies}
                large
              />

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setError(null);
                  }}
                  className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-[#D8E4DD] bg-[#F4F8F5] px-6 text-base font-bold text-[#0F1F18] hover:bg-[#E7F0EA] cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  <span>{t.auth.backBtn}</span>
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#059669] px-6 text-lg font-extrabold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="h-5 w-5 text-[#ECFDF5]" aria-hidden="true" />
                  <span>{f.submitKycBtn}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleReturningLogin(e)}
          className="mt-5 space-y-5"
        >
          <AuthMethodToggle
            method={authMethod}
            onChange={(m) => {
              setAuthMethod(m);
              setError(null);
            }}
            large
          />

          {authMethod === "email" ? (
            <EmailPasswordFields
              email={loginEmail}
              onEmailChange={setLoginEmail}
              password={loginPassword}
              onPasswordChange={setLoginPassword}
              large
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
              large
              onError={setError}
            />
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#059669] px-6 text-lg font-extrabold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
          >
            <span>{f.loginBtn}</span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>

          {/* Demo Quick Test (only in local preview mode) */}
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
                      setLoginEmail("farmer@sevabot.in");
                      setLoginPassword("SevaDemo@123");
                      setError(null);
                    }}
                    className="rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#065F46] hover:bg-[#D1EBD9] cursor-pointer"
                  >
                    Verified: farmer@sevabot.in (Muthuvel)
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginPhone("9876543210");
                        setLoginOtpVerified(true);
                        setError(null);
                      }}
                      className="rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#065F46] hover:bg-[#D1EBD9] cursor-pointer"
                    >
                      Verified: 9876543210 (Muthuvel)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginPhone("9876543211");
                        setLoginOtpVerified(true);
                        setError(null);
                      }}
                      className="rounded-xl bg-[#FEF3C7] px-3 py-2 text-xs font-bold text-[#92400E] hover:bg-[#FDE68A] cursor-pointer"
                    >
                      Pending (6–12 hr): 9876543211 (Lakshmi)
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
