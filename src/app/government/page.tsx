"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  Unlock,
} from "lucide-react";
import {
  AuthShell,
  ErrorBanner,
  formatAuthError,
} from "@/components/auth/AuthPrimitives";
import { GovernmentDashboard } from "@/components/government/GovernmentDashboard";
import { useTranslation } from "@/lib/i18n";
import { DEMO_OTP } from "@/lib/seedData";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getAuthenticatedSupabaseUid } from "@/lib/supabaseSync";

export default function GovernmentAuthPage() {
  const { t } = useTranslation();
  const {
    activeGovt,
    checkGovtEmailAsync,
    sendGovtEmailOtp,
    verifyGovtEmailOtp,
    trustGovtDevice,
    verifyGovtPinAsync,
    unlockGovtDemoLock,
  } = useStore();

  const [stage, setStage] = useState<"email" | "email_otp" | "pin">("email");
  const [email, setEmail] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPinLocked, setIsPinLocked] = useState(false);
  const [busy, setBusy] = useState(false);

  const g = t.auth.government;
  const inputCls =
    "min-h-11 w-full rounded-xl border border-[#CFC5B0] bg-white px-3.5 text-sm font-medium text-[#1B261E] focus:border-[#1B4332] focus:outline-none";

  if (activeGovt) {
    return <GovernmentDashboard official={activeGovt} />;
  }

  const handleCheckEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const res = await checkGovtEmailAsync(email);
    if (!res.ok) {
      setBusy(false);
      setError(formatAuthError(t, res.errorCode));
      return;
    }
    setError(null);
    setIsPinLocked(false);

    if (isSupabaseConfigured) {
      const uid = await getAuthenticatedSupabaseUid();
      if (res.data.needsEmailOtp || !uid) {
        const otpRes = await sendGovtEmailOtp(email);
        setBusy(false);
        if (!otpRes.ok) {
          setError(formatAuthError(t, otpRes.errorCode));
          return;
        }
        setOtpInput("");
        setStage("email_otp");
        return;
      }
      setBusy(false);
      setStage("pin");
      return;
    }

    setBusy(false);
    if (res.data.needsEmailOtp) {
      setOtpInput(DEMO_OTP);
      setStage("email_otp");
    } else {
      setStage("pin");
    }
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const res = await verifyGovtEmailOtp(email, otpInput);
    setBusy(false);
    if (!res.ok) {
      setError(formatAuthError(t, res.errorCode));
      return;
    }
    trustGovtDevice(email);
    setError(null);
    setStage("pin");
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const res = await verifyGovtPinAsync(email, pinInput);
    setBusy(false);
    if (!res.ok) {
      setIsPinLocked(res.errorCode === "pin_locked");
      setError(formatAuthError(t, res.errorCode, res.meta));
      return;
    }
    setIsPinLocked(false);
    setError(null);
  };

  return (
    <AuthShell roleId="government">
      <div className="mb-5 flex items-center gap-2 rounded-2xl border border-[#DFD7C4] bg-[#F4EFE4] px-4 py-3 text-xs font-bold text-[#1B4332]">
        <ShieldAlert className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
        <span>{g.noPublicSignup}</span>
      </div>

      <ErrorBanner message={error} />

      {stage === "email" && (
        <form
          onSubmit={(e) => void handleCheckEmail(e)}
          className="mt-4 space-y-4"
        >
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#1B261E]">
              <Mail className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
              <span>{g.emailLabel}</span>
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={g.emailPlaceholder}
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="min-h-12 w-full rounded-2xl bg-[#1B4332] px-5 text-sm font-bold text-[#FAF7F0] transition hover:bg-[#245741] disabled:opacity-50 cursor-pointer"
          >
            {g.checkEmailBtn}
          </button>
        </form>
      )}

      {stage === "email_otp" && (
        <form
          onSubmit={(e) => void handleVerifyEmailOtp(e)}
          className="mt-4 space-y-4"
        >
          <div className="rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] p-4 text-xs font-semibold text-[#1B4332]">
            <div>{g.newDeviceNotice}</div>
            <div className="mt-1 font-bold">
              {isSupabaseConfigured ? g.emailOtpSentLive : t.auth.otpSentBanner}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
              {g.emailOtpLabel}
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className={inputCls}
            />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setStage("email");
                setError(null);
              }}
              className="min-h-11 rounded-2xl border border-[#DFD7C4] bg-[#F4EFE4] px-4 text-sm font-bold text-[#1B261E] cursor-pointer"
            >
              {t.auth.backBtn}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-11 flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-5 text-sm font-bold text-[#FAF7F0] hover:bg-[#245741] disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{t.auth.verifyOtp}</span>
            </button>
          </div>
        </form>
      )}

      {stage === "pin" && (
        <form
          onSubmit={(e) => void handleVerifyPin(e)}
          className="mt-4 space-y-4"
        >
          <div className="rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] p-4 text-xs font-semibold text-[#1B4332]">
            {g.trustedDeviceNotice} ({email})
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#1B261E]">
              <Lock className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
              <span>{g.pinLabel}</span>
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="••••"
              className={inputCls}
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setStage("email");
                setError(null);
                setPinInput("");
              }}
              className="min-h-11 rounded-2xl border border-[#DFD7C4] bg-[#F4EFE4] px-4 text-sm font-bold text-[#1B261E] cursor-pointer"
            >
              {t.auth.backBtn}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-11 flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-5 text-sm font-bold text-[#FAF7F0] hover:bg-[#245741] disabled:opacity-50 cursor-pointer"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{g.pinSubmitBtn}</span>
            </button>
          </div>

          {!isSupabaseConfigured && isPinLocked && (
            <button
              type="button"
              onClick={() => {
                unlockGovtDemoLock(email);
                setIsPinLocked(false);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FEF3C7] px-3 py-2 text-xs font-bold text-[#92400E] cursor-pointer"
            >
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{g.unlockDemoPin}</span>
            </button>
          )}
        </form>
      )}

      {/* Demo Helper (only when Supabase is NOT configured) */}
      {!isSupabaseConfigured && (
        <div className="mt-6 rounded-2xl border border-dashed border-[#B7DFC7] bg-[#F4EFE4] p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-[#4C5E52]">
            {t.common.demoHelperTitle}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setEmail("collector@tn.gov.in");
                setStage("email");
                setError(null);
              }}
              className="rounded-xl bg-[#E5F3EB] px-3 py-2 text-xs font-bold text-[#1B4332] hover:bg-[#D1EBD9] cursor-pointer"
            >
              collector@tn.gov.in (New Device · PIN: 1234)
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("fpo.officer@nic.in");
                setStage("email");
                setError(null);
              }}
              className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#1B261E] border border-[#DFD7C4] hover:bg-[#EBE3D2] cursor-pointer"
            >
              fpo.officer@nic.in (PIN: 4321)
            </button>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
