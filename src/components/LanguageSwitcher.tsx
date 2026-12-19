"use client";

import { Languages } from "lucide-react";
import { LOCALE_OPTIONS, useTranslation } from "@/lib/i18n";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useTranslation();

  return (
    <div
      className="inline-flex items-center gap-1 rounded-2xl border border-[#10B981]/30 bg-[#0B261C] p-1 shadow-xs"
      role="group"
      aria-label={t.common.selectLanguage}
    >
      <span className="hidden items-center pl-2 pr-1 text-[#10B981] sm:inline-flex">
        <Languages className="h-4 w-4" aria-hidden="true" />
      </span>
      {LOCALE_OPTIONS.map((option) => {
        const isActive = locale === option.code;
        return (
          <button
            key={option.code}
            type="button"
            onClick={() => setLocale(option.code)}
            aria-pressed={isActive}
            className={`seva-interactive min-h-11 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer sm:min-h-9 sm:text-sm ${
              isActive
                ? "bg-[#059669] text-white shadow-xs ring-1 ring-[#10B981]/50"
                : "text-[#D1E7DC] hover:bg-[#12382A] hover:text-white"
            }`}
          >
            {option.nativeLabel}
          </button>
        );
      })}
    </div>
  );
}
