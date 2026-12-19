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
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-[#1B4332] px-6 py-8 text-[#FAF7F0] shadow-md sm:px-10 sm:py-11">
          <div
            className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-[#52B788]/20 blur-2xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-[#40916C]/20 blur-2xl"
            aria-hidden="true"
          />

          <div className="relative max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#52B788]/40 bg-[#122D21]/80 px-3.5 py-1.5 text-xs font-semibold text-[#A7E3C1]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.landing.heroEyebrow}</span>
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[2.6rem] lg:leading-tight">
              {t.landing.heroTitle}
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#D8EDE1] sm:text-base">
              {t.landing.heroSubtitle}
            </p>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#245741] px-3 py-1.5 text-xs font-semibold text-[#FAF7F0]">
                <Smartphone className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                {t.common.pwaReady}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#245741] px-3 py-1.5 text-xs font-semibold text-[#FAF7F0]">
                <Globe className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                {t.common.multilingual}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#245741] px-3 py-1.5 text-xs font-semibold text-[#FAF7F0]">
                <CreditCard className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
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
                className="text-xl font-extrabold tracking-tight text-[#1B261E] sm:text-2xl"
              >
                {t.landing.chooseRoleTitle}
              </h2>
              <p className="mt-1 text-sm text-[#4C5E52]">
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
                  className={`group flex flex-col overflow-hidden rounded-3xl border bg-[#FAF7F0] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FFFDF8] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] ${
                    isFarmer
                      ? "border-[#52B788] ring-1 ring-[#52B788]/30"
                      : "border-[#DFD7C4]"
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
                      <div className="text-xs font-bold uppercase tracking-wider text-[#40916C]">
                        {roleCopy.shortTag}
                      </div>
                      <h3 className="mt-0.5 text-xl font-extrabold text-[#1B261E]">
                        {roleCopy.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#4C5E52]">
                        {roleCopy.description}
                      </p>
                    </div>

                    <ul className="mt-4 space-y-2 border-t border-[#DFD7C4]/80 pt-4">
                      {roleCopy.highlights.map((highlight) => (
                        <li
                          key={highlight}
                          className="flex items-center gap-2 text-xs font-medium text-[#1B261E]"
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#40916C]" />
                          <span>{highlight}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-6 pt-1">
                      <span className="inline-flex min-h-12 w-full items-center justify-between rounded-2xl bg-[#1B4332] px-4 py-3 text-sm font-bold text-[#FAF7F0] transition-colors group-hover:bg-[#245741]">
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

      <footer className="border-t border-[#DFD7C4] bg-[#FAF7F0]/80">
        <div className="mx-auto max-w-6xl px-4 py-4 text-center text-xs font-medium text-[#4C5E52] sm:px-6">
          {t.landing.footerNote}
        </div>
      </footer>
    </div>
  );
}
