"use client";

import type React from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { useUrlFilter } from "@/hooks/use-url-filter";
import { cn } from "@/lib/utils";

// Filter chips kept in the URL (design.md 11.1 "filter chips", 11.5 "Filters"): the tapped chip
// turns active at once and the results dim until the filtered page arrives. With `toggle`,
// tapping the active chip clears the filter (e.g. positions); otherwise one chip is always on
// (e.g. a status filter whose "All" option has the value null).

export type FilterChipOption = { value: string | null; label: string };

type FilterChipsProps = {
  /** The URL parameter, e.g. "position". */
  name: string;
  /** Accessible name of the group, e.g. "Position". */
  label: string;
  options: FilterChipOption[];
  /** The value in the URL now (null = no filter). */
  value: string | null;
  toggle?: boolean;
  className?: string;
};

export function FilterChips({ name, label, options, value, toggle, className }: FilterChipsProps) {
  const filter = useUrlFilter(name, value);

  return (
    <div
      role="group"
      aria-label={label}
      data-pending={filter.pending || undefined}
      className={cn("flex flex-wrap gap-2", className)}
    >
      {options.map((option) => {
        const active = option.value === filter.value;
        return (
          <button
            key={option.value ?? "all"}
            type="button"
            aria-pressed={active}
            onClick={() => filter.change(active && toggle ? null : option.value)}
            className={cn(
              "flex min-h-11 items-center rounded-full border px-4 font-display text-[15px] font-bold transition-colors duration-[120ms]",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface text-text-muted hover:text-text",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The submit button of a URL search form (`next/form`): pending while the results load, so they
 * dim like they do for the chips (design.md 11.5 "Filters").
 */
export function FilterSearchButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" data-pending={pending || undefined} aria-disabled={pending}>
      {children}
    </Button>
  );
}
