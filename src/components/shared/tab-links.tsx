import Link from "next/link";

import { cn } from "@/lib/utils";

// Underline tabs kept in the URL (?tab=), as on the tournament and match pages (design.md 11.1
// "sticky scrollable tabs"; step 3.6). They stick under the top nav (64 px from `md`) and scroll
// sideways when they don't fit. Links, so each tab is shareable and works without JavaScript.

export type TabLink = { value: string; label: string; href: string };

export function TabLinks({
  label,
  tabs,
  active,
  className,
}: {
  label: string;
  tabs: TabLink[];
  active: string;
  className?: string;
}) {
  return (
    <nav
      aria-label={label}
      className={cn(
        "sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur md:top-16",
        className,
      )}
    >
      <div className="page-container flex [scrollbar-width:none] gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const current = tab.value === active;
          return (
            <Link
              key={tab.value}
              href={tab.href}
              scroll={false}
              aria-current={current ? "page" : undefined}
              className={cn(
                "-mb-px flex min-h-12 shrink-0 items-center border-b-2 px-3 text-[15px] font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                current
                  ? "border-primary text-primary"
                  : "border-transparent text-text-muted hover:text-text",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
