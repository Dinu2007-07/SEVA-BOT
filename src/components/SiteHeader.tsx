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
    <header className="sticky top-0 z-30 border-b border-[#DFD7C4] bg-[#FAF7F0]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          {showBackHome && (
            <Link
              href="/"
              prefetch={true}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#DFD7C4] bg-[#F4EFE4] px-3 py-2 text-sm font-semibold text-[#1B4332] transition hover:bg-[#EBE3D2]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t.common.backToHome}</span>
            </Link>
          )}
          <Link href="/" prefetch={true} className="flex items-center gap-2.5 group">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1B4332] text-[#52B788] shadow-sm transition group-hover:bg-[#245741]">
              <Leaf className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <div className="text-lg sm:text-xl font-extrabold tracking-tight text-[#1B4332]">
                {t.brand.name}
              </div>
              <div className="text-xs font-medium text-[#4C5E52]">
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
