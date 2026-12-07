import { cn } from "@/lib/utils";

import { StatIcon, StatTile } from "./stat-tile";
import { STAT_KEYS, STAT_LABELS, type StatTotals } from "./stats-format";

// StatGrid (design.md 10.4, 11.1): the career stats of prd.md P2 as tiles, 2 columns on phones,
// 4 from lg. The `list` variant is the compact list inside a tournament row (two columns from sm).

export function StatGrid({
  totals,
  variant = "tiles",
  className,
}: {
  totals: StatTotals;
  variant?: "tiles" | "list";
  className?: string;
}) {
  if (variant === "list") {
    return (
      <dl className={cn("grid grid-cols-1 gap-x-6 gap-y-2 text-[15px] sm:grid-cols-2", className)}>
        {STAT_KEYS.map((key) => (
          <div key={key} className="flex min-w-0 items-center gap-2">
            <StatIcon kind={key} className="size-4 text-text-muted" />
            <dt className="min-w-0 flex-1 truncate text-text-muted">{STAT_LABELS[key]}</dt>
            <dd className="font-semibold tabular-nums">{totals[key]}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <ul className={cn("grid grid-cols-2 gap-2 lg:grid-cols-4", className)}>
      {STAT_KEYS.map((key) => (
        <li key={key} className="min-w-0">
          <StatTile icon={<StatIcon kind={key} />} value={totals[key]} label={STAT_LABELS[key]} />
        </li>
      ))}
    </ul>
  );
}
