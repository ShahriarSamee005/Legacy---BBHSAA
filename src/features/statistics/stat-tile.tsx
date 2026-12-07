import { CirclePlay } from "lucide-react";
import type { ReactNode } from "react";

import {
  AwardIcon,
  BallIcon,
  BootIcon,
  GloveIcon,
  ShieldIcon,
  ShirtIcon,
  StarIcon,
  TrophyIcon,
} from "@/components/brand/icons/football-icons";
import { cn } from "@/lib/utils";

import type { ContributionKind, StatKey } from "./stats-format";

// StatTile (design.md 10.4): icon + big value + label. StatIcon is the football icon for a stat
// or a match contribution (design.md 6): shirt, ball, boot, shield, glove, star, award; starts use
// lucide CirclePlay; cards are the yellow / red rectangles, as in the match timeline.

export type IconKind = StatKey | ContributionKind | "tournaments" | "played";

/** Sized in em, so it follows the text around it (a size class would square it). */
function CardRect({ color }: { color: "yellow" | "red" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block h-[0.85em] w-[0.65em] shrink-0 rounded-[2px]",
        color === "yellow" ? "bg-yellow-card" : "bg-red-card",
      )}
    />
  );
}

export function StatIcon({ kind, className }: { kind: IconKind; className?: string }) {
  const props = { "aria-hidden": true, className: cn("shrink-0", className) } as const;
  switch (kind) {
    case "appearances":
    case "appeared":
    case "played":
      return <ShirtIcon {...props} />;
    case "tournaments":
      return <TrophyIcon {...props} />;
    case "starts":
      return <CirclePlay {...props} strokeWidth={1.75} />;
    case "goals":
      return <BallIcon {...props} />;
    case "ownGoals":
      return <BallIcon {...props} className={cn(props.className, "text-loss")} />;
    case "assists":
      return <BootIcon {...props} />;
    case "cleanSheets":
    case "cleanSheet":
      return <ShieldIcon {...props} />;
    case "saves":
      return <GloveIcon {...props} />;
    case "motm":
      return <StarIcon {...props} />;
    case "bestDefender":
      return <AwardIcon {...props} />;
    case "yellows":
      return <CardRect color="yellow" />;
    case "reds":
      return <CardRect color="red" />;
  }
}

export function StatTile({
  icon,
  value,
  label,
  className,
}: {
  icon: ReactNode;
  value: number | string;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-surface p-3",
        className,
      )}
    >
      <span className="flex size-6 items-center justify-center text-primary [&_svg]:size-5">
        {icon}
      </span>
      <span className="font-display text-[28px] leading-8 font-bold tabular-nums">{value}</span>
      <span className="text-[13px] leading-4 text-text-muted">{label}</span>
    </div>
  );
}
