import { cn } from "@/lib/utils";

// `B'19` style, outlined (design.md 10.2). The card uses the batch medal instead.
export function BatchTag({ year, className }: { year: number | null; className?: string }) {
  if (year == null) return null;
  return (
    <span
      title={`Batch ${year}`}
      className={cn(
        "inline-flex h-6 items-center rounded-sm border border-border px-2 font-display text-[15px] leading-none font-bold text-text-muted tabular-nums",
        className,
      )}
    >
      <span aria-hidden>B&apos;{String(year).slice(-2)}</span>
      <span className="sr-only">Batch {year}</span>
    </span>
  );
}
