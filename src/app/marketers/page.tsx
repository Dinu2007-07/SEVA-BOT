"use client";

import React, { useState } from "react";
import { Building, MapPin, ShoppingBasket } from "lucide-react";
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
import { MarketerDashboard } from "@/components/marketers/MarketerDashboard";
import { maskAadhaarOrPan } from "@/lib/compliance";
import { useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import type { BuyerCategory } from "@/lib/types";

const BUYER_CATEGORIES: BuyerCategory[] = [
  "maligai_kadai",
  "supermarket",
  "hotel_restaurant",
  "hostel",
  "contractor",
  "wholesale",
  "other",
];

export default function MarketersAuthPage() {
  const { t } = useTranslation();
  const {
    activeMarketer,
    registerMarketer,
    loginMarketerByPhone,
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
  const [businessName, setBusinessName] = useState("");
  const [buyerCategory, setBuyerCategory] =
    useState<BuyerCategory>("maligai_kadai");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [signupOtpVerified, setSignupOtpVerified] = useState(false);
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [aadhaarOrPan, setAadhaarOrPan] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [gstOrTradeLicense, setGstOrTradeLicense] = useState("");
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);

  // Login
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginPhone, setLoginPhone] = useState("");
  const [loginOtpVerified, setLoginOtpVerified] = useState(false);

  const m = t.auth.marketers;
  const inputCls =
    "min-h-11 w-full rounded-xl border border-[#C7D6CE] bg-white px-3.5 text-sm font-medium text-[#0F1F18] focus:border-[#059669] focus:outline-none";

  if (activeMarketer) {
    const categoryLabel = m.categories[activeMarketer.buyerCategory];

    if (!activeMarketer.verifiedBadge) {
      return (
        <AuthShell roleId="marketers">
          <PendingVerificationCard
            roleType="marketer"
            entityId={activeMarketer.id}
            name={activeMarketer.businessName}
            subtitle={`${categoryLabel} · +91 ${activeMarketer.phone} · ${activeMarketer.deliveryAddress}`}
            title={m.pendingTitle}
            description={m.pendingDesc}
            status={activeMarketer.verificationStatus}
            onLogout={() => logoutRole("marketers")}
          />
        </AuthShell>
      );
    }

    return <MarketerDashboard marketer={activeMarketer} />;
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
      !businessName.trim() ||
      !aadhaarOrPan.trim() ||
      !deliveryAddress.trim()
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
        "/marketers"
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

    const res = registerMarketer({
      idOverride: resolvedUid ?? undefined,
      businessName,
      buyerCategory,
      phone,
      email: authMethod === "email" ? email : undefined,
      aadhaarOrPan: maskAadhaarOrPan(aadhaarOrPan),
      deliveryAddress,
      gstOrTradeLicense,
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
        "marketer",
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
      const liveRes = await loginRoleFromSupabase("marketer");
      setBusy(false);
      if (!liveRes.ok) {
        setError(formatAuthError(t, liveRes.errorCode));
        return;
      }
      setError(null);
      return;
    }
    const res = loginMarketerByPhone(loginPhone);
    if (!res.ok) {
      setError(formatAuthError(t, res.errorCode));
      return;
    }
    setError(null);
  };

  return (
    <AuthShell roleId="marketers">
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
            redirectPath="/marketers"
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
                <Building className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                <span>{m.businessNameLabel}</span>
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
                <ShoppingBasket
                  className="h-4 w-4 text-[#059669]"
                  aria-hidden="true"
                />
                <span>{m.categoryLabel}</span>
              </label>
              <select
                value={buyerCategory}
                onChange={(e) => setBuyerCategory(e.target.value as BuyerCategory)}
                className={inputCls}
              >
                {BUYER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {m.categories[cat]}
                  </option>
                ))}
              </select>
            </div>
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
                {m.aadhaarPanLabel}
              </label>
              <input
                type="text"
                value={aadhaarOrPan}
                onChange={(e) => setAadhaarOrPan(e.target.value.toUpperCase())}
                className={inputCls}
              />
              <p className="mt-1 text-[11px] font-semibold text-[#059669]">
                {m.aadhaarMaskNotice}
                {/^\d{12}$/.test(aadhaarOrPan.replace(/[\s-]/g, ""))
                  ? ` → ${maskAadhaarOrPan(aadhaarOrPan)}`
                  : ""}
              </p>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
                {m.gstLabel}
              </label>
              <input
                type="text"
                value={gstOrTradeLicense}
                onChange={(e) =>
                  setGstOrTradeLicense(e.target.value.toUpperCase())
                }
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
              <MapPin className="h-4 w-4 text-[#059669]" aria-hidden="true" />
              <span>{m.addressLabel}</span>
            </label>
            <input
              type="text"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              className={inputCls}
            />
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
            {m.submitBtn}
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
            {m.loginBtn}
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
                      setLoginEmail("marketer@sevabot.in");
                      setLoginPassword("SevaDemo@123");
                      setError(null);
                    }}
                    className="rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#065F46] cursor-pointer"
                  >
                    Verified: marketer@sevabot.in (Anand Maligai)
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginPhone("9876511111");
                        setLoginOtpVerified(true);
                        setError(null);
                      }}
                      className="rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#065F46] cursor-pointer"
                    >
                      Verified: 9876511111 (Anand Maligai)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginPhone("9876511112");
                        setLoginOtpVerified(true);
                        setError(null);
                      }}
                      className="rounded-xl bg-[#FEF3C7] px-3 py-2 text-xs font-bold text-[#92400E] cursor-pointer"
                    >
                      Pending: 9876511112 (Sri Balaji Hotel)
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
