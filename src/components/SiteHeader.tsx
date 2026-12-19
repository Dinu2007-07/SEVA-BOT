"use client";

import Link from "next/link";
import { ArrowLeft, Leaf } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useTranslation } from "@/lib/i18n";

interface SiteHeaderProps {
  showBackHome?: boolean;
}

export function SiteHeader({ showBackHome = false }: SiteHeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-30 border-b border-[#10B981]/25 bg-[#06140F]/95 text-[#F4F8F5] shadow-sm backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          {showBackHome && (
            <Link
              href="/"
              prefetch={true}
              className="seva-interactive inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#10B981]/30 bg-[#0B261C] px-3.5 py-2 text-sm font-semibold text-[#ECFDF5] hover:border-[#10B981]/60 hover:bg-[#12382A]"
            >
              <ArrowLeft className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
              <span className="truncate">{t.common.backToHome}</span>
            </Link>
          )}
          <Link
            href="/"
            prefetch={true}
            className="group flex min-w-0 items-center gap-2.5 rounded-xl py-0.5"
          >
            <span className="seva-interactive flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#10B981]/40 bg-[#0B261C] text-[#10B981] shadow-sm group-hover:border-[#D4AF37]/60 group-hover:bg-[#12382A]">
              <Leaf className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-lg font-extrabold tracking-tight text-white sm:text-xl">
                {t.brand.name}
              </div>
              <div className="truncate text-xs font-semibold text-[#D4AF37]">
                {t.brand.byline}
              </div>
            </div>
          </Link>
        </div>

        <LanguageSwitcher />
      </div>
    </header>
  );
}
