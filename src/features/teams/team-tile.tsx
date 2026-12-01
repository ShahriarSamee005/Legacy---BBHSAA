import { Users } from "lucide-react";
import Link from "next/link";

import { TeamBadge } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import { cn } from "@/lib/utils";

// A team in the /teams grid (design.md 11.1): badge, name, colour bar, owner, squad count.
// The whole tile links to the team page, so the owner is plain text (no link inside a link).
export type TeamTileProps = {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  color: string;
  ownerName: string | null;
  squadCount: number;
  className?: string;
};

export function TeamTile({
  id,
  name,
  shortName,
  logoUrl,
  color,
  ownerName,
  squadCount,
  className,
}: TeamTileProps) {
  return (
    <Link
      href={`/teams/${id}`}
      className={cn(
        "group flex overflow-hidden rounded-lg border border-border bg-surface transition-colors duration-[120ms] hover:bg-surface-raised",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        className,
      )}
    >
      <TeamColorBar color={color} className="rounded-none" />
      <span className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <TeamBadge name={name} shortName={shortName} logoUrl={logoUrl} color={color} size={40} />
        <span className="flex min-w-0 flex-col gap-1">
          <span className="line-clamp-2 font-semibold break-words">{name}</span>
          {ownerName && (
            <span className="truncate text-[13px] text-text-muted">Owner: {ownerName}</span>
          )}
          <span className="flex items-center gap-1 text-[13px] text-text-muted">
            <Users aria-hidden className="size-3.5" strokeWidth={1.75} />
            {squadCount} {squadCount === 1 ? "player" : "players"}
          </span>
        </span>
      </span>
    </Link>
  );
}
