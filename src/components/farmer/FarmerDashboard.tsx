"use client";

import React, { useState } from "react";
import { Home, Settings, Sparkles, Truck } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { FarmerAiTab } from "@/components/farmer/FarmerAiTab";
import { FarmerHomeTab } from "@/components/farmer/FarmerHomeTab";
import { FarmerSettingsTab } from "@/components/farmer/FarmerSettingsTab";
import { FarmerTransportTab } from "@/components/farmer/FarmerTransportTab";
import { useTranslation } from "@/lib/i18n";
import type { FarmerAccount } from "@/lib/types";

type FarmerTab = "home" | "aiHelp" | "transport" | "settings";

export function FarmerDashboard({ farmer }: { farmer: FarmerAccount }) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<FarmerTab>("home");
  const tabs = t.farmerDashboard.tabs;

  const navItems: Array<{
    id: FarmerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "home", label: tabs.home, icon: Home },
    { id: "aiHelp", label: tabs.aiHelp, icon: Sparkles },
    { id: "transport", label: tabs.transport, icon: Truck },
    { id: "settings", label: tabs.settings, icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8F5]">
      <SiteHeader showBackHome />

      <main className="seva-fade-in mx-auto w-full max-w-2xl flex-1 px-4 pt-5 pb-28 sm:px-6">
        {activeTab === "home" && <FarmerHomeTab farmer={farmer} />}
        {activeTab === "aiHelp" && <FarmerAiTab farmer={farmer} />}
        {activeTab === "transport" && <FarmerTransportTab farmer={farmer} />}
        {activeTab === "settings" && <FarmerSettingsTab farmer={farmer} />}
      </main>

      {/* Fixed 4-Tab Bottom Navigation Bar — Deep Obsidian Forest + Emerald */}
      <nav
        aria-label="Farmer navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#10B981]/25 bg-[#06140F]/95 backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-4 gap-1.5 px-2 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={`seva-interactive flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 cursor-pointer ${
                  active
                    ? "bg-[#059669] text-white shadow-sm ring-1 ring-[#10B981]/60"
                    : "text-[#D1E7DC] hover:bg-[#0B261C] hover:text-white"
                }`}
              >
                <Icon
                  className={`h-6 w-6 ${active ? "text-white" : "text-[#10B981]"}`}
                  aria-hidden="true"
                />
                <span className="text-xs font-extrabold leading-none">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
