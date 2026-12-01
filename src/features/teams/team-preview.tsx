import { TeamBadge } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import { cn } from "@/lib/utils";
import { DEFAULT_TEAM_COLOR } from "@/lib/validations/team";

// Live preview on the register page (design.md 11.3): how the team will look in a fixture row
// and as a badge. The full MatchCard arrives in 3.6; this is its team half.
type TeamPreviewProps = {
  name: string;
  shortName: string;
  color: string | null;
  logoUrl: string | null;
  className?: string;
};

export function TeamPreview({ name, shortName, color, logoUrl, className }: TeamPreviewProps) {
  const fill = color ?? DEFAULT_TEAM_COLOR;
  const shownName = name.trim() || "Your team";
  const shownShort = shortName.trim().toUpperCase() || "ABC";

  return (
    <div
      data-testid="team-preview"
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-border bg-surface p-3",
        className,
      )}
    >
      <span className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
        Preview
      </span>
      <div className="flex items-center gap-3 rounded-md bg-surface-raised px-3 py-2">
        <span className="w-12 text-xs text-text-muted tabular-nums">16:00</span>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <TeamColorBar color={fill} height={28} />
          <TeamBadge
            name={shownName}
            shortName={shownShort}
            logoUrl={logoUrl}
            color={fill}
            size={28}
          />
          <span className="truncate font-semibold">{shownName}</span>
        </div>
        <span className="font-display text-xl font-bold tabular-nums">–</span>
      </div>
      <div className="flex items-center gap-4">
        <TeamBadge
          name={shownName}
          shortName={shownShort}
          logoUrl={logoUrl}
          color={fill}
          size={64}
        />
        <div className="flex flex-col">
          <span className="font-display text-xl font-bold">{shownShort}</span>
          <span className="text-xs text-text-muted">on scoreboards</span>
        </div>
      </div>
    </div>
  );
}
