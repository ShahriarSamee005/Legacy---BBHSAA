"use client";

import { useUrlFilter } from "@/hooks/use-url-filter";

// Batch filter for /players: applies as soon as a year is picked, with instant feedback
// (design.md 11.5 "Filters", step 2.8).
export function BatchFilter({ batches, value }: { batches: number[]; value?: number }) {
  const filter = useUrlFilter("batch", value ? String(value) : null);
  return (
    <>
      <label htmlFor="batch" className="sr-only">
        Batch
      </label>
      <select
        id="batch"
        name="batch"
        value={filter.value ?? ""}
        onChange={(event) => filter.change(event.target.value || null)}
        data-pending={filter.pending || undefined}
        className="h-11 rounded-full border border-border bg-surface px-4 font-display text-[15px] font-bold text-text-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <option value="">All batches</option>
        {batches.map((year) => (
          <option key={year} value={year}>
            Batch {year}
          </option>
        ))}
      </select>
    </>
  );
}
