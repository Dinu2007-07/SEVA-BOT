"use client";

import Link from "next/link";
import { CheckCircle2, Clock3, LockKeyhole } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { useTranslation } from "@/lib/i18n";
import { getRoleConfig, ROLES, type RoleId } from "@/lib/roles";

interface DashboardPlaceholderProps {
  roleId: RoleId;
}

export function DashboardPlaceholder({ roleId }: DashboardPlaceholderProps) {
  const { t } = useTranslation();
  const config = getRoleConfig(roleId);
  const roleText = t.roles[roleId];
  const Icon = config.icon;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader showBackHome />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="overflow-hidden rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] shadow-sm">
          <div className={`h-2 w-full ${config.accentBarClass}`} />

          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl shadow-sm ${config.iconWrapClass}`}
                >
                  <Icon className="h-8 w-8" aria-hidden="true" />
                </div>
                <div>
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${config.badgeClass}`}
                  >
                    {roleText.badge}
                  </span>
                  <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1B261E]">
                    {roleText.title}
                  </h1>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1B4332]">
                <Clock3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.common.step1Notice}</span>
              </div>
            </div>

            <p className="mt-5 text-base leading-relaxed text-[#4C5E52]">
              {roleText.description}
            </p>

            <div className="mt-7 grid gap-5 md:grid-cols-2">
              <section className="rounded-2xl border border-[#DFD7C4] bg-[#F4EFE4] p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#1B4332]">
                  <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                  <h2>{t.common.plannedAuth}</h2>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#1B261E]">
                  {roleText.authSummary}
                </p>
              </section>

              <section className="rounded-2xl border border-[#DFD7C4] bg-[#F4EFE4] p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#1B4332]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <h2>{t.common.plannedModules}</h2>
                </div>
                <ul className="mt-3 space-y-2.5">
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
              </section>
            </div>

            <div className="mt-8 border-t border-[#DFD7C4] pt-6">
              <p className="text-xs font-bold uppercase tracking-wider text-[#4C5E52]">
                {t.common.quickSwitch}
              </p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {ROLES.map((item) => {
                  const isCurrent = item.id === roleId;
                  const ItemIcon = item.icon;
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                        isCurrent
                          ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                          : "border-[#DFD7C4] bg-[#F4EFE4] text-[#1B261E] hover:bg-[#EBE3D2]"
                      }`}
                    >
                      <ItemIcon className="h-4 w-4" aria-hidden="true" />
                      <span>{t.roles[item.id].title}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
