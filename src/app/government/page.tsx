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
    eventDemoLogin,
  } = useStore();

  const [stage, setStage] = useState<"email" | "email_otp" | "pin">("email");
  const [email, setEmail] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPinLocked, setIsPinLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showEventDemo, setShowEventDemo] = useState(false);
  const [demoEmail, setDemoEmail] = useState("");
  const [demoPassword, setDemoPassword] = useState("");

  const g = t.auth.government;
  const inputCls =
    "min-h-11 w-full rounded-xl border border-[#C7D6CE] bg-white px-3.5 text-sm font-medium text-[#0F1F18] focus:border-[#059669] focus:outline-none";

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
      <div className="mb-5 flex items-center gap-2 rounded-2xl border border-[#D8E4DD] bg-[#F4F8F5] px-4 py-3 text-xs font-bold text-[#065F46]">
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
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
              <Mail className="h-4 w-4 text-[#059669]" aria-hidden="true" />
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
            className="min-h-12 w-full rounded-2xl bg-[#059669] px-5 text-sm font-bold text-white transition hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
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
          <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-xs font-semibold text-[#065F46]">
            <div>{g.newDeviceNotice}</div>
            <div className="mt-1 font-bold">
              {isSupabaseConfigured ? g.emailOtpSentLive : t.auth.otpSentBanner}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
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
              className="min-h-11 rounded-2xl border border-[#D8E4DD] bg-[#F4F8F5] px-4 text-sm font-bold text-[#0F1F18] cursor-pointer"
            >
              {t.auth.backBtn}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-11 flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#059669] px-5 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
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
          <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-xs font-semibold text-[#065F46]">
            {g.trustedDeviceNotice} ({email})
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
              <Lock className="h-4 w-4 text-[#059669]" aria-hidden="true" />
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
              className="min-h-11 rounded-2xl border border-[#D8E4DD] bg-[#F4F8F5] px-4 text-sm font-bold text-[#0F1F18] cursor-pointer"
            >
              {t.auth.backBtn}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-11 flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#059669] px-5 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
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

      {/* Reversible Event Demo Login (env-gated server-side; zero hardcoded creds) */}
      <div className="mt-6 rounded-2xl border border-[#D4AF37]/45 bg-[#FEF9E7]/60 p-4">
        <button
          type="button"
          onClick={() => {
            setShowEventDemo((prev) => !prev);
            setError(null);
          }}
          className="text-xs font-extrabold text-[#06140F] underline decoration-[#D4AF37] underline-offset-4 cursor-pointer"
        >
          {showEventDemo ? "Hide Event Demo Login" : "Event Demo Login (env-gated)"}
        </button>

        {showEventDemo && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (busy) return;
              setBusy(true);
              setError(null);
              void eventDemoLogin("government", demoEmail, demoPassword)
                .then((res) => {
                  if (!res.ok) {
                    setError(formatAuthError(t, res.errorCode, res.meta));
                  }
                })
                .finally(() => setBusy(false));
            }}
            className="mt-3 grid gap-3 sm:grid-cols-3"
          >
            <input
              type="email"
              required
              value={demoEmail}
              onChange={(e) => setDemoEmail(e.target.value)}
              placeholder="Demo email"
              className={inputCls}
            />
            <input
              type="password"
              required
              value={demoPassword}
              onChange={(e) => setDemoPassword(e.target.value)}
              placeholder="Demo password"
              className={inputCls}
            />
            <button
              type="submit"
              disabled={busy}
              className="seva-interactive min-h-11 rounded-xl bg-[#06140F] px-4 text-xs font-bold text-[#10B981] hover:bg-[#0B261C] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Signing in..." : "Sign In (Demo)"}
            </button>
          </form>
        )}
      </div>

      {/* Demo Helper (only when Supabase is NOT configured) */}
      {!isSupabaseConfigured && (
        <div className="mt-6 rounded-2xl border border-dashed border-[#A7F3D0] bg-[#F4F8F5] p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-[#435A4E]">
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
              className="rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#065F46] hover:bg-[#D1EBD9] cursor-pointer"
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
              className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#0F1F18] border border-[#D8E4DD] hover:bg-[#E7F0EA] cursor-pointer"
            >
              fpo.officer@nic.in (PIN: 4321)
            </button>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
