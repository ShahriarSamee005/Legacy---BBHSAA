import { NAVY_OUTLINE, needsOutlineOnNavy } from "@/lib/utilities/color";
import { cn } from "@/lib/utils";
import { DEFAULT_TEAM_COLOR } from "@/lib/validations/team";

// 3 px vertical bar in the team colour (design.md 10.2, 3.4): scoreboard and match-card accents.
// A colour too dark for navy gets a 1 px light outline in dark mode (design.md 3.4).
type TeamColorBarProps = {
  color?: string | null;
  /** CSS height; defaults to stretching to the row (`self-stretch`). */
  height?: number;
  className?: string;
};

export function TeamColorBar({ color, height, className }: TeamColorBarProps) {
  const fill = color ?? DEFAULT_TEAM_COLOR;
  const outline = needsOutlineOnNavy(fill);
  return (
    <span
      aria-hidden
      data-outline={outline || undefined}
      className={cn(
        "inline-block w-[3px] shrink-0 rounded-full",
        height == null && "self-stretch",
        outline && "dark:shadow-[0_0_0_1px_var(--team-outline)]",
        className,
      )}
      style={{
        backgroundColor: fill,
        height,
        ["--team-outline" as string]: NAVY_OUTLINE,
      }}
    />
  );
}
