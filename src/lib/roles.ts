import type { LucideIcon } from "lucide-react";
import {
  Landmark,
  ShieldCheck,
  ShoppingBasket,
  Sprout,
  Truck,
} from "lucide-react";

export type RoleId =
  | "farmer"
  | "government"
  | "transporters"
  | "marketers"
  | "admin";

export interface RoleConfig {
  id: RoleId;
  href: `/${RoleId}`;
  icon: LucideIcon;
  iconWrapClass: string;
  badgeClass: string;
  accentBarClass: string;
}

export const ROLES: RoleConfig[] = [
  {
    id: "farmer",
    href: "/farmer",
    icon: Sprout,
    iconWrapClass: "bg-[#06140F] text-[#10B981] border border-[#10B981]/30",
    badgeClass: "bg-[#D1FAE5] text-[#065F46] border-[#6EE7B7]",
    accentBarClass: "bg-[#10B981]",
  },
  {
    id: "government",
    href: "/government",
    icon: Landmark,
    iconWrapClass: "bg-[#0B261C] text-[#D4AF37] border border-[#D4AF37]/30",
    badgeClass: "bg-[#FEF9E7] text-[#856404] border-[#D4AF37]/50",
    accentBarClass: "bg-[#D4AF37]",
  },
  {
    id: "transporters",
    href: "/transporters",
    icon: Truck,
    iconWrapClass: "bg-[#0B261C] text-[#34D399] border border-[#10B981]/25",
    badgeClass: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
    accentBarClass: "bg-[#059669]",
  },
  {
    id: "marketers",
    href: "/marketers",
    icon: ShoppingBasket,
    iconWrapClass: "bg-[#06140F] text-[#10B981] border border-[#10B981]/30",
    badgeClass: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    accentBarClass: "bg-[#10B981]",
  },
  {
    id: "admin",
    href: "/admin",
    icon: ShieldCheck,
    iconWrapClass: "bg-[#06140F] text-[#D4AF37] border border-[#D4AF37]/35",
    badgeClass: "bg-[#F4F8F5] text-[#0F1F18] border-[#D8E4DD]",
    accentBarClass: "bg-[#0B261C]",
  },
];

export function getRoleConfig(id: RoleId): RoleConfig {
  return ROLES.find((role) => role.id === id) ?? ROLES[0];
}
