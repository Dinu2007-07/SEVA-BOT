"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  Clock3,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { useTranslation, type Messages } from "@/lib/i18n";
import { getRoleConfig, ROLES, type RoleId } from "@/lib/roles";
import { DEMO_OTP } from "@/lib/seedData";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import type { VerificationStatus } from "@/lib/types";

export function formatAuthError(
  t: Messages,
  errorCode: string,
  meta?: { minutesLeft?: number; attemptsLeft?: number; rawMessage?: string }
): string {
  const dict = t.authErrors as Record<string, string>;
  let msg = dict[errorCode] ?? t.authErrors.required_fields;
  if (meta?.minutesLeft !== undefined) {
    msg = msg.replace("{minutes}", String(meta.minutesLeft));
  }
  if (meta?.attemptsLeft !== undefined) {
    msg = msg.replace("{attempts}", String(meta.attemptsLeft));
  }
  if (meta?.rawMessage) {
    msg = `${msg} (${meta.rawMessage})`;
  }
  return msg;
}

export function AuthShell({
  roleId,
  children,
}: {
  roleId: RoleId;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const config = getRoleConfig(roleId);
  const roleText = t.roles[roleId];
  const Icon = config.icon;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8F5]">
      <SiteHeader showBackHome />
      <main className="seva-fade-in mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 sm:py-9">
        <div className="overflow-hidden rounded-3xl border border-[#D8E4DD] bg-white shadow-sm">
          <div className={`h-2 w-full ${config.accentBarClass}`} />
          <div className="p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8E4DD] pb-5">
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-xs ${config.iconWrapClass}`}
                >
                  <Icon className="h-7 w-7" aria-hidden="true" />
                </div>
                <div>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.badgeClass}`}
                  >
                    {roleText.badge}
                  </span>
                  <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F1F18]">
                    {roleText.title}
                  </h1>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#FEF9E7] px-3 py-1.5 text-xs font-semibold text-[#856404]">
                <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
                <span>
                  {isSupabaseConfigured
                    ? t.common.onlinePaymentsOnly
                    : t.common.step1Notice}
                </span>
              </span>
            </div>

            <div className="mt-6">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#991B1B]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function EmailVerificationNotice({
  email,
  redirectPath,
  onGoToLogin,
}: {
  email: string;
  redirectPath: string;
  onGoToLogin?: () => void;
}) {
  const { t } = useTranslation();
  const { resendVerificationEmail } = useStore();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [resendErr, setResendErr] = useState<string | null>(null);

  const handleResend = async () => {
    if (sending || !email.trim()) return;
    setSending(true);
    setResendErr(null);
    setSent(false);
    const res = await resendVerificationEmail(
      email.trim().toLowerCase(),
      redirectPath
    );
    setSending(false);
    if (!res.ok) {
      setResendErr(formatAuthError(t, res.errorCode, res.meta));
      return;
    }
    setSent(true);
  };

  return (
    <div
      role="status"
      className="rounded-2xl border border-[#D4AF37]/60 bg-[#FEF9E7] px-4 py-3.5 text-sm text-[#0F1F18] space-y-2.5"
    >
      <div className="flex items-start gap-2.5">
        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#856404]" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-extrabold text-[#06140F]">
            Check your email to verify your account
          </p>
          <p className="text-xs font-medium text-[#435A4E]">
            We sent a verification link to{" "}
            <span className="font-bold text-[#0F1F18]">
              {email.trim().toLowerCase()}
            </span>
            . Click the link, then return here to sign in.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={sending}
          onClick={() => void handleResend()}
          className="seva-interactive inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#059669] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
        >
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{sending ? "Sending..." : "Resend verification email"}</span>
        </button>
        {onGoToLogin && (
          <button
            type="button"
            onClick={onGoToLogin}
            className="seva-interactive inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#059669]/40 bg-white px-3.5 py-1.5 text-xs font-bold text-[#065F46] hover:bg-[#ECFDF5] cursor-pointer"
          >
            <span>{t.auth.alreadyVerifiedSignIn}</span>
          </button>
        )}
        {sent && (
          <span className="text-xs font-bold text-[#065F46]">
            Verification email resent!
          </span>
        )}
      </div>
      {resendErr && (
        <p className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B]">
          {resendErr}
        </p>
      )}
    </div>
  );
}

export function PoliciesConsentField({
  checked,
  onChange,
  large = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  large?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <label
      className={`flex min-h-11 items-start gap-3 rounded-2xl border border-[#D8E4DD] bg-[#F4F8F5] px-4 py-3 cursor-pointer ${
        large ? "text-sm" : "text-xs sm:text-sm"
      }`}
    >
      <input
        type="checkbox"
        required
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-[#059669]"
      />
      <span className="font-semibold text-[#0F1F18] leading-relaxed">
        {t.auth.consentPrefix}{" "}
        <Link
          href="/policies"
          target="_blank"
          rel="noopener noreferrer"
          className="font-extrabold text-[#059669] underline hover:text-[#047857]"
        >
          {t.auth.consentLinkText}
        </Link>
        .
      </span>
    </label>
  );
}

export type AuthMethod = "email" | "phone";

export function AuthMethodToggle({
  method,
  onChange,
  large = false,
}: {
  method: AuthMethod;
  onChange: (m: AuthMethod) => void;
  large?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onChange("email")}
          className={`seva-interactive flex ${
            large ? "min-h-13 px-3.5 text-sm sm:text-base" : "min-h-11 px-3 text-xs sm:text-sm"
          } items-center justify-center gap-2 rounded-2xl border-2 font-extrabold cursor-pointer ${
            method === "email"
              ? "border-[#059669] bg-[#ECFDF5] text-[#065F46] shadow-xs"
              : "border-[#D8E4DD] bg-white text-[#435A4E] hover:bg-[#F4F8F5]"
          }`}
        >
          <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.auth.emailMethodTab}</span>
          <span className="rounded-full bg-[#06140F] px-2 py-0.5 text-[10px] font-extrabold text-[#10B981]">
            {t.auth.freeSmsTag}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChange("phone")}
          className={`seva-interactive flex ${
            large ? "min-h-13 px-3.5 text-sm sm:text-base" : "min-h-11 px-3 text-xs sm:text-sm"
          } items-center justify-center gap-2 rounded-2xl border-2 font-extrabold cursor-pointer ${
            method === "phone"
              ? "border-[#059669] bg-[#ECFDF5] text-[#065F46] shadow-xs"
              : "border-[#D8E4DD] bg-white text-[#435A4E] hover:bg-[#F4F8F5]"
          }`}
        >
          <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.auth.phoneOtpMethodTab}</span>
        </button>
      </div>
      {method === "phone" && isSupabaseConfigured && (
        <p className="text-[11px] font-semibold text-[#92400E]">
          {t.auth.smsActivationNote}
        </p>
      )}
    </div>
  );
}

export function EmailPasswordFields({
  email,
  onEmailChange,
  password,
  onPasswordChange,
  phone,
  onPhoneChange,
  large = false,
}: {
  email: string;
  onEmailChange: (v: string) => void;
  password: string;
  onPasswordChange: (v: string) => void;
  phone?: string;
  onPhoneChange?: (v: string) => void;
  large?: boolean;
}) {
  const { t } = useTranslation();
  const inputCls = large
    ? "min-h-13 w-full rounded-2xl border border-[#C7D6CE] bg-white px-4 text-base font-semibold text-[#0F1F18] focus:border-[#059669] focus:outline-none"
    : "min-h-11 w-full rounded-xl border border-[#C7D6CE] bg-white px-3.5 text-sm font-medium text-[#0F1F18] focus:border-[#059669] focus:outline-none";

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
            <Mail className="h-4 w-4 text-[#059669]" aria-hidden="true" />
            <span>{t.auth.emailAddressLabel}</span>
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder={t.auth.emailAddressPlaceholder}
            className={inputCls}
          />
        </div>
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
            <Lock className="h-4 w-4 text-[#059669]" aria-hidden="true" />
            <span>{t.auth.passwordLabel}</span>
          </label>
          <input
            type="password"
            minLength={6}
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            placeholder={t.auth.passwordPlaceholder}
            className={inputCls}
          />
        </div>
      </div>

      {onPhoneChange !== undefined && (
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
            <Phone className="h-4 w-4 text-[#059669]" aria-hidden="true" />
            <span>{t.auth.phoneLabel}</span>
          </label>
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phone ?? ""}
            onChange={(e) =>
              onPhoneChange(e.target.value.replace(/\D/g, "").slice(0, 10))
            }
            placeholder={t.auth.phonePlaceholder}
            className={inputCls}
          />
          <p className="mt-1 text-[11px] font-medium text-[#435A4E]">
            {t.auth.phoneSavedForOrdersHint}
          </p>
        </div>
      )}
    </div>
  );
}

interface PhoneOtpFieldProps {
  phone: string;
  onPhoneChange: (val: string) => void;
  otpVerified: boolean;
  onOtpVerified: (uid?: string | null) => void;
  large?: boolean;
  onError: (msg: string | null) => void;
}

export function PhoneOtpField({
  phone,
  onPhoneChange,
  otpVerified,
  onOtpVerified,
  large = false,
  onError,
}: PhoneOtpFieldProps) {
  const { t } = useTranslation();
  const { sendPhoneOtp, verifyPhoneOtp } = useStore();
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [busy, setBusy] = useState(false);

  const cleanDigits = phone.replace(/\D/g, "");
  const inputCls = large
    ? "min-h-13 w-full rounded-2xl border border-[#C7D6CE] bg-white px-4 text-lg font-semibold text-[#0F1F18] focus:border-[#059669] focus:outline-none"
    : "min-h-11 w-full rounded-xl border border-[#C7D6CE] bg-white px-3.5 text-sm font-medium text-[#0F1F18] focus:border-[#059669] focus:outline-none";

  const handleSendOtp = async () => {
    if (cleanDigits.length !== 10 || busy) {
      if (cleanDigits.length !== 10) onError(t.authErrors.invalid_phone);
      return;
    }
    setBusy(true);
    const res = await sendPhoneOtp(cleanDigits);
    setBusy(false);
    if (!res.ok) {
      onError(formatAuthError(t, res.errorCode));
      return;
    }
    onError(null);
    setOtpSent(true);
    if (!isSupabaseConfigured && res.data.demo) {
      setOtpInput(DEMO_OTP);
    }
  };

  const handleVerify = async () => {
    if (busy) return;
    setBusy(true);
    const res = await verifyPhoneOtp(cleanDigits, otpInput);
    setBusy(false);
    if (!res.ok) {
      onError(formatAuthError(t, res.errorCode));
      return;
    }
    onError(null);
    onOtpVerified(res.data.uid);
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
          <Phone className="h-4 w-4 text-[#059669]" aria-hidden="true" />
          <span>{t.auth.phoneLabel}</span>
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            disabled={otpVerified}
            onChange={(e) => onPhoneChange(e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder={t.auth.phonePlaceholder}
            className={`${inputCls} disabled:bg-[#E7F0EA]`}
          />
          {!otpVerified && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSendOtp()}
              className={`seva-interactive ${
                large ? "min-h-13 px-6 text-base" : "min-h-11 px-4 text-sm"
              } shrink-0 rounded-2xl bg-[#0B261C] font-bold text-white hover:bg-[#06140F] disabled:opacity-50 cursor-pointer`}
            >
              {otpSent ? t.auth.resendOtp : t.auth.sendOtp}
            </button>
          )}
        </div>
      </div>

      {otpSent && !otpVerified && (
        <div className="rounded-2xl border border-[#6EE7B7] bg-[#ECFDF5] p-4 space-y-2.5">
          <p className="text-xs font-bold text-[#065F46]">
            {isSupabaseConfigured
              ? t.auth.otpSentLiveBanner
              : t.auth.otpSentBanner}
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder={t.auth.otpLabel}
              className={inputCls}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleVerify()}
              className={`seva-interactive ${
                large ? "min-h-13 px-6 text-base" : "min-h-11 px-5 text-sm"
              } shrink-0 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#059669] font-bold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer`}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{t.auth.verifyOtp}</span>
            </button>
          </div>
        </div>
      )}

      {otpVerified && (
        <div className="inline-flex items-center gap-2 rounded-xl bg-[#D1FAE5] px-3.5 py-2 text-xs font-bold text-[#065F46]">
          <CheckCircle2 className="h-4 w-4 text-[#059669]" aria-hidden="true" />
          <span>{t.auth.otpVerifiedBanner}</span>
        </div>
      )}
    </div>
  );
}

export function PendingVerificationCard({
  roleType,
  entityId,
  name,
  subtitle,
  title,
  description,
  status,
  onLogout,
}: {
  roleType: "farmer" | "transporter" | "marketer";
  entityId: string;
  name: string;
  subtitle: string;
  title: string;
  description: string;
  status: VerificationStatus;
  onLogout: () => void;
}) {
  const { t } = useTranslation();
  const { setVerificationStatus } = useStore();

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#D4AF37]/60 bg-[#FEF9E7] p-6 text-[#78350F]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
              <Clock3 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-0.5 text-xs font-bold text-[#92400E]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {status === "rejected"
                    ? t.common.rejectedBadge
                    : t.common.pendingBadge}
                </span>
              </span>
              <h2 className="mt-1 text-xl font-extrabold text-[#451A03]">
                {title}
              </h2>
            </div>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#78350F]">
          {description}
        </p>

        <div className="mt-4 rounded-2xl border border-[#FDE68A] bg-white/80 p-4 text-sm text-[#1B261E]">
          <div className="font-bold">{name}</div>
          <div className="mt-0.5 text-xs text-[#4C5E52]">{subtitle}</div>
        </div>
      </div>

      {/* Demo Helper (only when Supabase is NOT configured) */}
      {!isSupabaseConfigured && (
        <div className="rounded-2xl border border-dashed border-[#B7DFC7] bg-[#F4EFE4] p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-[#4C5E52]">
            {t.common.demoHelperTitle}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setVerificationStatus(roleType, entityId, "verified")}
              className="seva-interactive inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857] cursor-pointer"
            >
              <BadgeCheck className="h-4 w-4 text-white" aria-hidden="true" />
              <span>{t.common.simulateAdminApprove}</span>
            </button>
            <Link
              href="/admin"
              className="seva-interactive inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#D8E4DD] bg-white px-4 py-2 text-xs font-bold text-[#0F1F18] hover:bg-[#F4F8F5]"
            >
              <ShieldCheck className="h-4 w-4 text-[#059669]" aria-hidden="true" />
              <span>{t.common.goToAdmin}</span>
            </Link>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onLogout}
        className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-[#DFD7C4] bg-[#F4EFE4] px-5 py-2.5 text-sm font-bold text-[#1B261E] transition hover:bg-[#EBE3D2] cursor-pointer"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        <span>{t.common.logout}</span>
      </button>
    </div>
  );
}

export function VerifiedWorkspacePreview({
  roleId,
  badgeLabel,
  accountTitle,
  accountSubtitle,
  extraBanner,
  onLogout,
  children,
}: {
  roleId: RoleId;
  badgeLabel: string;
  accountTitle: string;
  accountSubtitle: string;
  extraBanner?: React.ReactNode;
  onLogout: () => void;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const roleText = t.roles[roleId];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#6EE7B7] bg-[#ECFDF5] p-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#06140F] px-3 py-1 text-xs font-bold text-[#10B981]">
            <BadgeCheck className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
            <span>{badgeLabel}</span>
          </span>
          <h2 className="mt-2 text-xl font-extrabold text-[#0F1F18]">
            {accountTitle}
          </h2>
          <p className="text-sm text-[#435A4E]">{accountSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="seva-interactive inline-flex min-h-11 items-center gap-2 rounded-2xl border border-[#D8E4DD] bg-white px-4 py-2 text-sm font-bold text-[#0F1F18] hover:bg-[#F4F8F5] cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{t.common.logout}</span>
        </button>
      </div>

      {extraBanner}
      {children}

      <div className="rounded-2xl border border-[#DFD7C4] bg-[#F4EFE4] p-5">
        <h3 className="text-sm font-bold text-[#1B4332]">
          {t.common.plannedModules}
        </h3>
        <ul className="mt-3 space-y-2">
          {roleText.modules.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2.5 text-sm text-[#1B261E]"
            >
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#40916C]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-[#DFD7C4] pt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-[#4C5E52]">
          {t.common.quickSwitch}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {ROLES.map((item) => {
            const Icon = item.icon;
            const current = item.id === roleId;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  current
                    ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                    : "border-[#DFD7C4] bg-[#F4EFE4] text-[#1B261E] hover:bg-[#EBE3D2]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.roles[item.id].title}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
