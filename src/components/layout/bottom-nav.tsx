"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

import { isActive, MAIN_NAV, ME_ITEM, SIGN_IN_ITEM } from "./nav-items";

// Mobile tab bar (design.md 10.1, 5): 64 px + safe area, hidden from 768 px up.
// Active tab: --primary with a 2 px top bar. Each tab is a ≥ 44 px touch target.
// Signed-in users get "Me" as the last tab; visitors get "Sign in". Pending invites put a badge
// dot on Me (design.md 10.1).
export function BottomNav({
  signedIn,
  inviteCount = 0,
  className,
}: {
  signedIn: boolean;
  inviteCount?: number;
  className?: string;
}) {
  const pathname = usePathname();
  const items = [...MAIN_NAV, signedIn ? ME_ITEM : SIGN_IN_ITEM];

  return (
    <nav
      aria-label="Main"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden",
        className,
      )}
    >
      <ul className="grid h-16 grid-cols-5">
        {items.map(({ href, label, icon: Icon, prefetch }) => {
          const active = isActive(pathname, href);
          const badge = href === ME_ITEM.href && signedIn && inviteCount > 0;
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                prefetch={prefetch}
                aria-current={active ? "page" : undefined}
                aria-label={
                  badge
                    ? `${label}, ${inviteCount} ${inviteCount === 1 ? "invite" : "invites"}`
                    : undefined
                }
                className={cn(
                  "relative flex h-full min-h-11 flex-col items-center justify-center gap-1 text-[11px] leading-none font-medium tracking-[-0.02em] text-text-muted transition-colors duration-[120ms]",
                  "hover:text-text focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                  active && "text-primary hover:text-primary",
                )}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute inset-x-3 top-0 h-0.5 rounded-b bg-primary"
                  />
                )}
                <Icon aria-hidden className="size-6" strokeWidth={1.75} />
                <span className="max-w-full truncate">{label}</span>
                {badge && (
                  <span
                    aria-hidden
                    data-testid="invite-badge"
                    className="absolute top-2.5 left-[calc(50%+6px)] size-2.5 rounded-full bg-warning ring-2 ring-surface"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
