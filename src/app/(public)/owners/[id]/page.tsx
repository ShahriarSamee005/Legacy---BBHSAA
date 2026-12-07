import { UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { PlayerAvatar } from "@/components/shared/player-avatar";
import { TeamBadge } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import { Button } from "@/components/ui/button";
import { avatarUrl } from "@/features/people/queries";
import { getOwner, type TeamDetail } from "@/features/teams/queries";

// Owner profile (appflow.md 10, design.md 11.1, prd.md T10): the active teams he owns, each with
// its squad; a link to his player profile if he has a football ID. 404 if he owns no active team.
const loadOwner = cache(getOwner);

export async function generateMetadata({ params }: PageProps<"/owners/[id]">): Promise<Metadata> {
  const owner = await loadOwner((await params).id);
  return { title: owner ? `${owner.fullName} · Legacy` : "Owner not found · Legacy" };
}

function OwnedTeam({ team }: { team: TeamDetail }) {
  return (
    <section
      aria-label={team.name}
      className="flex overflow-hidden rounded-lg border border-border bg-surface"
    >
      <TeamColorBar color={team.color} className="rounded-none" />
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">
        <Link
          href={`/teams/${team.id}`}
          className="flex min-w-0 items-center gap-3 rounded-sm hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <TeamBadge
            name={team.name}
            shortName={team.shortName}
            logoUrl={team.logoUrl}
            color={team.color}
            size={40}
          />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-lg font-semibold">{team.name}</span>
            <span className="text-[13px] text-text-muted">
              {team.squad.length} {team.squad.length === 1 ? "player" : "players"}
            </span>
          </span>
        </Link>
        {team.squad.length === 0 ? (
          <p className="text-[15px] text-text-muted">No players in the squad yet.</p>
        ) : (
          <ul className="flex flex-wrap gap-x-2 gap-y-3" aria-label={`${team.name} squad`}>
            {team.squad.map((member) => (
              <li key={member.personId}>
                <Link
                  href={`/players/${member.personId}`}
                  className="flex w-16 flex-col items-center gap-1 rounded-md py-1 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <PlayerAvatar
                    name={member.fullName}
                    photoUrl={avatarUrl(member.photoPath)}
                    size={40}
                    jerseyNumber={member.jerseyNumber}
                  />
                  <span className="w-full truncate text-center text-[12px] text-text-muted">
                    {member.fullName.split(/\s+/)[0]}
                    <span className="sr-only">
                      {" "}
                      {member.fullName.split(/\s+/).slice(1).join(" ")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default async function OwnerPage({ params }: PageProps<"/owners/[id]">) {
  const { id } = await params;
  const owner = await loadOwner(id);
  if (!owner) notFound();
  const count = owner.teams.length;

  return (
    <div className="page-container flex flex-col gap-8 py-6 sm:py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <PlayerAvatar name={owner.fullName} photoUrl={avatarUrl(owner.photoPath)} size={96} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="font-display text-[28px] leading-8 font-bold text-balance break-words sm:text-[32px] sm:leading-9">
            {owner.fullName}
          </h1>
          <p className="text-text-muted">
            Owner of {count} {count === 1 ? "team" : "teams"}
          </p>
        </div>
        {owner.plays && (
          <Button asChild variant="outline" className="self-start sm:self-center">
            <Link href={`/players/${owner.id}`}>
              <UserRound aria-hidden strokeWidth={1.75} />
              Player profile
            </Link>
          </Button>
        )}
      </header>

      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Teams</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {owner.teams.map((team) => (
            <OwnedTeam key={team.id} team={team} />
          ))}
        </div>
      </div>
    </div>
  );
}
