import { House, LogIn, Shield, Trophy, UserRound, Users, type LucideIcon } from "lucide-react";

// Main navigation (appflow.md 1 "Navigation"): Home · Tournaments · Teams · Players · Me.
// Logged-out users see "Sign in" in place of "Me".
export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /**
   * false for pages that don't exist yet, so production builds don't preload a 404.
   * Turn back on when the page is built (step noted beside each item).
   */
  prefetch: boolean;
};

export const MAIN_NAV: readonly NavItem[] = [
  { href: "/", label: "Home", icon: House, prefetch: true },
  { href: "/tournaments", label: "Tournaments", icon: Trophy, prefetch: false }, // step 3.6
  { href: "/teams", label: "Teams", icon: Shield, prefetch: false }, // step 2.4
  { href: "/players", label: "Players", icon: Users, prefetch: false }, // step 1.5
];

export const SIGN_IN_ITEM: NavItem = {
  href: "/login",
  label: "Sign in",
  icon: LogIn,
  prefetch: true,
};

export const ME_ITEM: NavItem = {
  href: "/me",
  label: "Me",
  icon: UserRound,
  prefetch: false, // step 1.5
};

/** Home matches only "/"; every other item also matches its sub-pages (e.g. /players/123). */
export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
