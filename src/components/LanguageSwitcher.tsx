"use client";

import { Languages } from "lucide-react";
import { LOCALE_OPTIONS, useTranslation } from "@/lib/i18n";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useTranslation();

  return (
    <div
      className="inline-flex items-center gap-1 rounded-2xl border border-[#DFD7C4] bg-[#FAF7F0] p-1 shadow-xs"
      role="group"
      aria-label={t.common.selectLanguage}
    >
      <span className="hidden sm:inline-flex items-center pl-2 pr-1 text-[#4C5E52]">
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
            className={`min-h-9 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              isActive
                ? "bg-[#1B4332] text-[#FAF7F0] shadow-xs"
                : "text-[#1B261E] hover:bg-[#EBE3D2]"
            }`}
          >
            {option.nativeLabel}
          </button>
        );
      })}
    </div>
  );
}
