"use client";

import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  Globe,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { useTranslation } from "@/lib/i18n";
import { ROLES } from "@/lib/roles";

export default function LandingPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8F5]">
      <SiteHeader />

      <main className="seva-fade-in mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        {/* Hero Banner — Deep Obsidian Forest with Emerald & Champagne Gold accents */}
        <section className="relative overflow-hidden rounded-3xl border border-[#10B981]/25 bg-gradient-to-br from-[#06140F] via-[#0B261C] to-[#06140F] px-6 py-8 text-white shadow-lg sm:px-10 sm:py-11">
          <div
            className="pointer-events-none absolute -right-14 -top-14 h-64 w-64 rounded-full bg-[#10B981]/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-20 left-1/3 h-52 w-52 rounded-full bg-[#D4AF37]/12 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/45 bg-[#06140F]/80 px-3.5 py-1.5 text-xs font-semibold text-[#FDE68A]">
              <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
              <span>{t.landing.heroEyebrow}</span>
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.6rem] lg:leading-tight">
              {t.landing.heroTitle}
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#D1E7DC] sm:text-base">
              {t.landing.heroSubtitle}
            </p>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#10B981]/30 bg-[#0B261C] px-3 py-1.5 text-xs font-semibold text-[#ECFDF5]">
                <Smartphone className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                {t.common.pwaReady}
              </span>
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#10B981]/30 bg-[#0B261C] px-3 py-1.5 text-xs font-semibold text-[#ECFDF5]">
                <Globe className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                {t.common.multilingual}
              </span>
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#0B261C] px-3 py-1.5 text-xs font-semibold text-[#FEF3C7]">
                <CreditCard className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
                {t.common.onlinePaymentsOnly}
              </span>
            </div>
          </div>
        </section>

        {/* Role Selector Section */}
        <section className="mt-8 sm:mt-10" aria-labelledby="role-selector-heading">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="role-selector-heading"
                className="text-xl font-extrabold tracking-tight text-[#0F1F18] sm:text-2xl"
              >
                {t.landing.chooseRoleTitle}
              </h2>
              <p className="mt-1 text-sm text-[#435A4E]">
                {t.landing.chooseRoleSubtitle}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {ROLES.map((role) => {
              const Icon = role.icon;
              const roleCopy = t.roles[role.id];
              const isFarmer = role.id === "farmer";

              return (
                <Link
                  key={role.id}
                  href={role.href}
                  prefetch={true}
                  className={`seva-interactive group flex flex-col overflow-hidden rounded-3xl border bg-white shadow-xs hover:-translate-y-0.5 hover:border-[#10B981]/60 hover:shadow-md ${
                    isFarmer
                      ? "border-[#10B981] ring-1 ring-[#10B981]/30"
                      : "border-[#D8E4DD]"
                  }`}
                >
                  <div className={`h-1.5 w-full ${role.accentBarClass}`} />

                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-xs transition-transform duration-200 group-hover:scale-105 ${role.iconWrapClass}`}
                      >
                        <Icon className="h-7 w-7" aria-hidden="true" />
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${role.badgeClass}`}
                      >
                        {roleCopy.badge}
                      </span>
                    </div>

                    <div className="mt-4">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#059669]">
                        {roleCopy.shortTag}
                      </div>
                      <h3 className="mt-0.5 text-xl font-extrabold text-[#0F1F18]">
                        {roleCopy.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#435A4E]">
                        {roleCopy.description}
                      </p>
                    </div>

                    <ul className="mt-4 space-y-2 border-t border-[#D8E4DD] pt-4">
                      {roleCopy.highlights.map((highlight) => (
                        <li
                          key={highlight}
                          className="flex items-center gap-2 text-xs font-medium text-[#0F1F18]"
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981]" />
                          <span>{highlight}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-6 pt-1">
                      <span className="inline-flex min-h-12 w-full items-center justify-between rounded-2xl bg-[#059669] px-4 py-3 text-sm font-bold text-white transition-colors group-hover:bg-[#047857]">
                        <span>{t.common.openDashboard}</span>
                        <ArrowRight
                          className="h-4 w-4 transition-transform group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#D8E4DD] bg-white/90">
        <div className="mx-auto max-w-6xl px-4 py-4 text-center text-xs font-medium text-[#435A4E] sm:px-6">
          {t.landing.footerNote}
        </div>
      </footer>
    </div>
  );
}
