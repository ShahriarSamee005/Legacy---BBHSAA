import { Settings2 } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { TeamBadge } from "@/components/shared/team-badge";
import { Button } from "@/components/ui/button";
import { MatchCard } from "@/features/matches/match-card";
import { FormGuide, ResultPill } from "@/features/statistics/form-guide";
import { getTeamRecord } from "@/features/statistics/queries";
import { StatIcon, StatTile } from "@/features/statistics/stat-tile";
import { canManageTeam, getTeam, type PersonLink } from "@/features/teams/queries";
import { SquadList } from "@/features/teams/squad-list";
import { NAVY_OUTLINE, needsOutlineOnNavy } from "@/lib/utilities/color";
import { roundName } from "@/lib/utilities/match-format";
import { cn } from "@/lib/utils";

// Team page (appflow.md 10, design.md 11.1, prd.md T9). Active teams only (plan.md 2.4).
// Record (4.2): tournaments, played · W · D · L (normal time), form and the last 5 results; an
// empty state until the team has a finished match. Manage leads to /teams/[id]/manage (2.5).
const loadTeam = cache(getTeam);

export async function generateMetadata({ params }: PageProps<"/teams/[id]">): Promise<Metadata> {
  const team = await loadTeam((await params).id);
  return { title: team ? `${team.name} · Legacy` : "Team not found · Legacy" };
}

function PersonLine({
  label,
  person,
  basePath,
}: {
  label: string;
  person: PersonLink | null;
  basePath: "/owners" | "/players";
}) {
  return (
    <div className="flex min-w-0 gap-2 text-[15px]">
      <dt className="shrink-0 text-text-muted">{label}</dt>
      <dd className="min-w-0 truncate">
        {person ? (
          <Link
            href={`${basePath}/${person.id}`}
            className="font-semibold text-primary hover:underline"
          >
            {person.fullName}
          </Link>
        ) : (
          <span className="text-text-muted">Not set</span>
        )}
      </dd>
    </div>
  );
}

export default async function TeamPage({ params }: PageProps<"/teams/[id]">) {
  const { id } = await params;
  // independent reads run together (teckstack.md 11 "Function region")
  const [team, canManage, record] = await Promise.all([
    loadTeam(id),
    canManageTeam(id),
    getTeamRecord(id),
  ]);
  if (!team) notFound();
  const outline = needsOutlineOnNavy(team.color);

  return (
    <div className="flex flex-col gap-8 pb-10">
      <header className="relative border-b border-border bg-surface">
        {/* Team colour accent (design.md 3.4); a colour too dark for navy gets the light outline */}
        <div
          aria-hidden
          data-outline={outline || undefined}
          className={cn(
            "h-1 w-full",
            outline && "dark:shadow-[inset_0_-1px_0_var(--team-outline)]",
          )}
          style={{ backgroundColor: team.color, ["--team-outline" as string]: NAVY_OUTLINE }}
        />
        <div className="page-container flex flex-col gap-5 py-6 sm:flex-row sm:items-center sm:py-8">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <TeamBadge
              name={team.name}
              shortName={team.shortName}
              logoUrl={team.logoUrl}
              color={team.color}
              size={64}
            />
            <div className="flex min-w-0 flex-col gap-2">
              <h1 className="font-display text-[28px] leading-8 font-bold text-balance break-words sm:text-[32px] sm:leading-9">
                {team.name}
              </h1>
              <dl className="flex flex-col gap-1">
                <PersonLine label="Owner" person={team.owner} basePath="/owners" />
                <PersonLine label="Captain" person={team.captain} basePath="/players" />
              </dl>
            </div>
          </div>
          <div className="flex items-center gap-4 sm:flex-col sm:items-end">
            {team.jerseyUrl && (
              <Image
                src={team.jerseyUrl}
                alt={`${team.name} jersey`}
                width={96}
                height={96}
                unoptimized
                className="size-24 shrink-0 rounded-md border border-border bg-surface-raised object-contain"
              />
            )}
            {canManage && (
              <Button asChild variant="outline">
                {/* The manage page arrives in 2.5: don't preload it until then */}
                <Link href={`/teams/${team.id}/manage`} prefetch={false}>
                  <Settings2 aria-hidden strokeWidth={1.75} />
                  Manage
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <section aria-labelledby="squad" className="page-container flex flex-col gap-4">
        <h2 id="squad" className="text-lg font-semibold">
          Squad <span className="font-normal text-text-muted">({team.squad.length})</span>
        </h2>
        {team.squad.length === 0 ? (
          <EmptyState message="No players in the squad yet." />
        ) : (
          <SquadList
            team={{
              name: team.name,
              shortName: team.shortName,
              logoUrl: team.logoUrl,
              color: team.color,
            }}
            members={team.squad}
            captainId={team.captain?.id ?? null}
          />
        )}
      </section>

      <section aria-labelledby="record" className="page-container flex flex-col gap-4">
        <h2 id="record" className="text-lg font-semibold">
          Record
        </h2>
        {record && record.played > 0 ? (
          <>
            {/* phones: Tournaments + Played, then W · D · L in one row */}
            <ul className="grid grid-cols-6 gap-2 sm:grid-cols-5">
              <li className="col-span-3 sm:col-span-1">
                <StatTile
                  icon={<StatIcon kind="tournaments" />}
                  value={record.tournaments}
                  label={record.tournaments === 1 ? "Tournament" : "Tournaments"}
                />
              </li>
              <li className="col-span-3 sm:col-span-1">
                <StatTile icon={<StatIcon kind="played" />} value={record.played} label="Played" />
              </li>
              <li className="col-span-2 sm:col-span-1">
                <StatTile
                  icon={<ResultPill result="W" className="size-6 text-[12px]" />}
                  value={record.won}
                  label="Won"
                />
              </li>
              <li className="col-span-2 sm:col-span-1">
                <StatTile
                  icon={<ResultPill result="D" className="size-6 text-[12px]" />}
                  value={record.drawn}
                  label="Drawn"
                />
              </li>
              <li className="col-span-2 sm:col-span-1">
                <StatTile
                  icon={<ResultPill result="L" className="size-6 text-[12px]" />}
                  value={record.lost}
                  label="Lost"
                />
              </li>
            </ul>
            <div className="flex flex-col gap-2">
              <h3 className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
                Form
              </h3>
              <FormGuide results={record.form} />
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
                Recent results
              </h3>
              <ul className="flex flex-col gap-2">
                {record.recent.map((match) => (
                  <li key={match.id}>
                    <MatchCard
                      match={match}
                      context={`${match.tournament.name} · ${roundName(match)}`}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : (
          <EmptyState message="No matches yet. Wins, draws, losses and recent results show here once this team plays." />
        )}
      </section>
    </div>
  );
}
