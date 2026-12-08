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
    iconWrapClass: "bg-[#1B4332] text-[#FAF7F0]",
    badgeClass: "bg-[#E5F3EB] text-[#1B4332] border-[#B7DFC7]",
    accentBarClass: "bg-[#40916C]",
  },
  {
    id: "government",
    href: "/government",
    icon: Landmark,
    iconWrapClass: "bg-[#245741] text-[#FAF7F0]",
    badgeClass: "bg-[#E8F1EC] text-[#1B4332] border-[#C3D8CC]",
    accentBarClass: "bg-[#2D6A4F]",
  },
  {
    id: "transporters",
    href: "/transporters",
    icon: Truck,
    iconWrapClass: "bg-[#2D6A4F] text-[#FAF7F0]",
    badgeClass: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
    accentBarClass: "bg-[#D97706]",
  },
  {
    id: "marketers",
    href: "/marketers",
    icon: ShoppingBasket,
    iconWrapClass: "bg-[#1B4332] text-[#FAF7F0]",
    badgeClass: "bg-[#ECFDF5] text-[#166534] border-[#BBF7D0]",
    accentBarClass: "bg-[#52B788]",
  },
  {
    id: "admin",
    href: "/admin",
    icon: ShieldCheck,
    iconWrapClass: "bg-[#0F291E] text-[#FAF7F0]",
    badgeClass: "bg-[#F3EDE0] text-[#1B261E] border-[#DFD7C4]",
    accentBarClass: "bg-[#1B4332]",
  },
];

export function getRoleConfig(id: RoleId): RoleConfig {
  return ROLES.find((role) => role.id === id) ?? ROLES[0];
}
