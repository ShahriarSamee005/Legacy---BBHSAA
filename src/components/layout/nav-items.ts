import { House, LogIn, Shield, Trophy, UserRound, Users, type LucideIcon } from "lucide-react";

// Main navigation (appflow.md 1 "Navigation"): Home · Tournaments · Teams · Players · Me.
// Logged-out users see "Sign in" in place of "Me".
export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /**
   * false for pages that don't exist yet, so production builds don't preload a 404 (remove it
   * when the page is built, step noted beside each item). Built pages leave it out: Next's
   * default prefetch loads only the loading skeleton and fetches the page on each tap, so the
   * proxy's account check runs and the data is fresh. Never set it to true: that keeps a full
   * copy of the page in the browser for 5 minutes, which let a blocked player keep browsing and
   * could show a cached /me after signing out (teckstack.md 9).
   */
  prefetch?: false;
};

export const MAIN_NAV: readonly NavItem[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/tournaments", label: "Tournaments", icon: Trophy, prefetch: false }, // step 3.6
  { href: "/teams", label: "Teams", icon: Shield, prefetch: false }, // step 2.4
  { href: "/players", label: "Players", icon: Users },
];

export const SIGN_IN_ITEM: NavItem = {
  href: "/login",
  label: "Sign in",
  icon: LogIn,
};

export const ME_ITEM: NavItem = {
  href: "/me",
  label: "Me",
  icon: UserRound,
};

/** Home matches only "/"; every other item also matches its sub-pages (e.g. /players/123). */
export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
