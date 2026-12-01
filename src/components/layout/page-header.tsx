import type { ReactNode } from "react";

import { StripePattern } from "@/components/brand/stripe-pattern";
import { cn } from "@/lib/utils";

// Page title block (design.md 10.1, 4.2).
// "default": display-md title. "hero": display-lg title over the card's stripe pattern.
type PageHeaderProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Buttons or links shown beside the title (wrap below it on narrow screens). */
  actions?: ReactNode;
  variant?: "default" | "hero";
  className?: string;
};

export function PageHeader({
  title,
  subtitle,
  actions,
  variant = "default",
  className,
}: PageHeaderProps) {
  const hero = variant === "hero";

  return (
    <header
      className={cn(
        hero && "relative overflow-hidden border-b border-border bg-surface",
        className,
      )}
    >
      {hero && <StripePattern />}
      <div
        className={cn(
          "relative page-container flex flex-wrap items-end justify-between gap-x-4 gap-y-3",
          hero ? "py-10 sm:py-14" : "pt-6 pb-4 sm:pt-8",
        )}
      >
        <div className="min-w-0">
          <h1
            className={cn(
              "font-display font-bold text-balance",
              hero
                ? "text-[40px] leading-[44px] sm:text-5xl sm:leading-[52px]"
                : "text-[28px] leading-8 sm:text-[32px] sm:leading-9",
            )}
          >
            {title}
          </h1>
          {subtitle && <p className="mt-2 text-text-muted">{subtitle}</p>}
        </div>
        {/* min-w-0 + max-w-full: the buttons wrap onto more rows instead of widening the page
            (design.md 11.5; /me has six actions, wider than a 360 px phone on one row) */}
        {actions && <div className="flex max-w-full min-w-0 flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}
