import Link from "next/link";

import { TeamBadge } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import type { PlayerTeam } from "@/features/teams/queries";

// The player profile's Teams section (prd.md P1, appflow.md 9, design.md 11.1): the current team
// (linked badge + name, or "Free agent") and previous teams as linked badge chips, names only,
// most recently left first.

export function PlayerTeams({
  current,
  previous,
  headingId = "teams",
  headingLevel = 2,
}: {
  current: PlayerTeam | null;
  previous: PlayerTeam[];
  headingId?: string;
  /** 2 on the profile; 3 where the section sits under another h2 (the /dev/design gallery) */
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const Subheading = headingLevel === 2 ? "h3" : "h4";
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <Heading id={headingId} className="text-lg font-semibold">
        Teams
      </Heading>

      <div className="flex flex-col gap-2">
        <Subheading className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
          Current team
        </Subheading>
        {current ? (
          <Link
            href={`/teams/${current.id}`}
            className="flex min-h-14 items-center gap-3 self-start rounded-lg border border-border bg-surface py-2 pr-4 pl-2 transition-colors duration-[120ms] hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <TeamColorBar color={current.color} />
            <TeamBadge
              name={current.name}
              shortName={current.shortName}
              logoUrl={current.logoUrl}
              color={current.color}
              size={40}
            />
            <span className="min-w-0 font-semibold break-words">{current.name}</span>
          </Link>
        ) : (
          <p className="text-[15px] text-text-muted">Free agent: not in a team right now.</p>
        )}
      </div>

      {previous.length > 0 && (
        <div className="flex flex-col gap-2">
          <Subheading className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
            Previous teams
          </Subheading>
          <ul className="flex flex-wrap gap-2">
            {previous.map((team) => (
              <li key={team.id} className="min-w-0">
                <Link
                  href={`/teams/${team.id}`}
                  className="flex min-h-11 max-w-full items-center gap-2 rounded-full border border-border bg-surface py-1 pr-4 pl-1.5 text-[15px] transition-colors duration-[120ms] hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <TeamBadge
                    name={team.name}
                    shortName={team.shortName}
                    logoUrl={team.logoUrl}
                    color={team.color}
                    size={28}
                  />
                  <span className="truncate">{team.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
