import { cn } from "@/lib/utils";
import type { Position } from "@/lib/validations/profile";

// GK amber, DEF sky, MID royal, FWD red-orange, each on a tint (design.md 10.2).
// Text colours are picked per theme to keep ≥ 4.5:1 contrast on the tint.
const STYLES: Record<Position, string> = {
  GK: "bg-amber-500/15 text-[#92400e] dark:text-[#fcd34d]",
  DEF: "bg-sky-500/15 text-[#075985] dark:text-sky-400",
  MID: "bg-royal-500/15 text-royal-500 dark:text-[#9dbdf0]",
  // light: #9a3412 (step 5.5; #c2410c fell under 4.5:1 on the tint in axe)
  FWD: "bg-[#f97316]/15 text-[#9a3412] dark:text-[#fdba74]",
};

export const POSITION_NAMES: Record<Position, string> = {
  GK: "Goalkeeper",
  DEF: "Defender",
  MID: "Midfielder",
  FWD: "Forward",
};

export function PositionChip({ position, className }: { position: Position; className?: string }) {
  return (
    <span
      title={POSITION_NAMES[position]}
      className={cn(
        "inline-flex h-6 items-center rounded-sm px-2 font-display text-[15px] leading-none font-bold tracking-[0.04em]",
        STYLES[position],
        className,
      )}
    >
      {position}
      <span className="sr-only"> ({POSITION_NAMES[position]})</span>
    </span>
  );
}
