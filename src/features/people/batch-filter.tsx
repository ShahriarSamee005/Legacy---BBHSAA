"use client";

// Batch filter for /players: applies as soon as a year is picked (submits its search form).
export function BatchFilter({ batches, value }: { batches: number[]; value?: number }) {
  return (
    <>
      <label htmlFor="batch" className="sr-only">
        Batch
      </label>
      <select
        id="batch"
        name="batch"
        defaultValue={value ? String(value) : ""}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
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
