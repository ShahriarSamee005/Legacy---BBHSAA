"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BirdMark } from "@/components/brand/bird-mark";
import { Wordmark } from "@/components/brand/wordmark";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { isActive, MAIN_NAV, SIGN_IN_ITEM } from "./nav-items";

// Desktop/tablet top bar (design.md 10.1), shown from 768 px up.
// Not yet: search (step 1.5) and the avatar menu (step 1.4); "Sign in" stands in for now.
export function TopNav({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <header
      className={cn(
        "sticky top-0 z-40 hidden border-b border-border bg-background/95 backdrop-blur md:block",
        className,
      )}
    >
      <div className="page-container flex h-16 items-center gap-6">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <BirdMark size={28} decorative />
          <Wordmark size="sm" />
        </Link>

        <nav aria-label="Main" className="flex-1">
          <ul className="flex items-center gap-1">
            {MAIN_NAV.map(({ href, label, prefetch }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    prefetch={prefetch}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center rounded-md px-3 text-[15px] font-medium text-text-muted transition-colors duration-[120ms]",
                      "hover:bg-surface-raised hover:text-text focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      active && "text-primary hover:text-primary",
                    )}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild>
            <Link href={SIGN_IN_ITEM.href} prefetch={SIGN_IN_ITEM.prefetch}>
              {SIGN_IN_ITEM.label}
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
