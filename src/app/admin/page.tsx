"use client";

import React, { useState } from "react";
import { KeyRound, Lock, ShieldAlert, UserCheck } from "lucide-react";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import {
  AuthShell,
  ErrorBanner,
  formatAuthError,
} from "@/components/auth/AuthPrimitives";
import { useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function AdminPage() {
  const { t } = useTranslation();
  const { activeAdmin, loginAdminAsync } = useStore();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (activeAdmin) {
    return <AdminDashboard />;
  }

  const a = t.auth.admin;
  const inputCls =
    "min-h-11 w-full rounded-xl border border-[#C7D6CE] bg-white px-3.5 text-sm font-medium text-[#0F1F18] focus:border-[#059669] focus:outline-none";

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const res = await loginAdminAsync(identifier, password, pin);
    setBusy(false);
    if (!res.ok) {
      setError(formatAuthError(t, res.errorCode, res.meta));
      return;
    }
    setError(null);
  };

  return (
    <AuthShell roleId="admin">
      <div className="mb-5 flex items-center gap-2 rounded-2xl border border-[#D8E4DD] bg-[#F4F8F5] px-4 py-3 text-xs font-bold text-[#065F46]">
        <ShieldAlert className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
        <span>{a.restrictedNotice}</span>
      </div>

      <ErrorBanner message={error} />

      <form
        onSubmit={(e) => void handleAdminLogin(e)}
        className="mt-4 space-y-4"
      >
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
            <UserCheck className="h-4 w-4 text-[#059669]" aria-hidden="true" />
            <span>{a.identifierLabel}</span>
          </label>
          <input
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="admin@greentech.in"
            className={inputCls}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
              <Lock className="h-4 w-4 text-[#059669]" aria-hidden="true" />
              <span>{a.passwordLabel}</span>
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0F1F18]">
              <KeyRound className="h-4 w-4 text-[#059669]" aria-hidden="true" />
              <span>{a.pinLabel}</span>
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) =>
                setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
              }
              placeholder="••••"
              className={inputCls}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="min-h-12 w-full rounded-2xl bg-[#059669] px-6 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
        >
          {a.loginBtn}
        </button>
      </form>

      {!isSupabaseConfigured && (
        <div className="mt-6 rounded-2xl border border-dashed border-[#A7F3D0] bg-[#F4F8F5] p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-[#435A4E]">
            {t.common.demoHelperTitle}
          </div>
          <div className="mt-2">
            <button
              type="button"
              onClick={() => {
                setIdentifier("admin@greentech.in");
                setPassword("SevaAdmin@2026");
                setPin("9999");
                setError(null);
              }}
              className="rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#065F46] hover:bg-[#D1EBD9] cursor-pointer"
            >
              Fill Demo Super-Admin (admin@greentech.in · PIN: 9999)
            </button>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
