import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense, type ReactNode } from "react";

import { StripePattern } from "@/components/brand/stripe-pattern";
import { EmptyState } from "@/components/shared/empty-state";
import { TabLinks } from "@/components/shared/tab-links";
import { TeamBadge } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import { AwardIcon } from "@/components/brand/icons/football-icons";
import { parseCategory } from "@/features/leaderboards/categories";
import { LeaderboardsTab, LeaderboardsTabSkeleton } from "@/features/leaderboards/leaderboards-tab";
import { MatchCard } from "@/features/matches/match-card";
import type { MatchCardData } from "@/features/matches/public-queries";
import { getPublicTournament, type PublicTournament } from "@/features/tournaments/public-queries";
import { StandingsTab, StandingsTabSkeleton } from "@/features/tournaments/standings-tab";
import { formatDateRange } from "@/features/tournaments/tournament-list-item";
import { TournamentStatusBadge } from "@/features/tournaments/tournament-status-badge";
import { TournamentLogo } from "@/features/tournaments/tournament-tile";
import { groupByStage, type StageSection } from "@/lib/utilities/match-format";

// /tournaments/[slug] (appflow.md 1; design.md 11.1; prd.md R10; steps 3.6, 4.3): hero header,
// then sticky tabs Overview · Fixtures · Results · Standings · Leaderboards · Teams (?tab=).
// Fixtures (scheduled, live and cancelled) and Results (finished) are grouped by stage, then group
// or round. Standings and Leaderboards read the stats views and stream in behind a skeleton; the
// leaderboard category is ?category=. Drafts are a 404.

const loadTournament = cache(getPublicTournament);

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "fixtures", label: "Fixtures" },
  { value: "results", label: "Results" },
  { value: "standings", label: "Standings" },
  { value: "leaderboards", label: "Leaderboards" },
  { value: "teams", label: "Teams" },
] as const;
type Tab = (typeof TABS)[number]["value"];

export async function generateMetadata({
  params,
}: PageProps<"/tournaments/[slug]">): Promise<Metadata> {
  const tournament = await loadTournament((await params).slug);
  return {
    title: tournament
      ? `${tournament.name} ${tournament.seasonYear} · Legacy`
      : "Tournament not found · Legacy",
  };
}

function Hero({ tournament }: { tournament: PublicTournament }) {
  const dates = formatDateRange(tournament.startDate, tournament.endDate);
  return (
    <header className="relative overflow-hidden border-b border-border bg-surface">
      {tournament.bannerUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- public Storage URL, already sized
        <img
          src={tournament.bannerUrl}
          alt=""
          className="absolute inset-0 size-full object-cover opacity-30"
        />
      ) : (
        <StripePattern />
      )}
      <div className="relative page-container flex items-center gap-4 py-8 sm:py-12">
        <TournamentLogo logoUrl={tournament.logoUrl} size={64} />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="font-display text-[40px] leading-[44px] font-bold text-balance break-words sm:text-5xl sm:leading-[52px]">
            {tournament.name}
          </h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-text-muted">
            <TournamentStatusBadge status={tournament.status} />
            <span>{[String(tournament.seasonYear), dates].filter(Boolean).join(" · ")}</span>
          </p>
        </div>
      </div>
    </header>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3" aria-label={title}>
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function MatchList({ matches }: { matches: MatchCardData[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {matches.map((match) => (
        <li key={match.id}>
          <MatchCard match={match} />
        </li>
      ))}
    </ul>
  );
}

function StageSections({ sections }: { sections: StageSection<MatchCardData>[] }) {
  return (
    <div className="flex flex-col gap-8">
      {sections.map((section) => (
        <Section key={section.id} title={section.name}>
          {section.blocks.map((block) => (
            <div key={block.key} className="flex flex-col gap-2">
              {(section.blocks.length > 1 || block.title !== section.name) && (
                <h3 className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
                  {block.title}
                </h3>
              )}
              <MatchList matches={block.matches} />
            </div>
          ))}
        </Section>
      ))}
    </div>
  );
}

function TeamChip({ team }: { team: PublicTournament["teams"][number] }) {
  return (
    <Link
      href={`/teams/${team.id}`}
      className="flex min-h-14 items-center gap-3 overflow-hidden rounded-lg border border-border bg-surface pr-3 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <TeamColorBar color={team.color} className="w-1 rounded-none" />
      <TeamBadge
        name={team.name}
        shortName={team.shortName}
        logoUrl={team.logoUrl}
        color={team.color}
        size={28}
      />
      <span className="min-w-0 truncate text-[15px] font-semibold">{team.name}</span>
    </Link>
  );
}

function Overview({ tournament }: { tournament: PublicTournament }) {
  const live = tournament.matches.filter((match) => match.status === "live");
  const facts = [
    `${tournament.playersOnField} a side`,
    `${tournament.matchMinutes} minutes`,
    `Squads of up to ${tournament.squadSize}`,
    `Win ${tournament.points.win} · draw ${tournament.points.draw} · loss ${tournament.points.loss} points`,
  ];
  return (
    <div className="flex flex-col gap-8">
      {live.length > 0 && (
        <Section title="Live now">
          <MatchList matches={live} />
        </Section>
      )}
      {tournament.status === "completed" && tournament.awards.length > 0 && (
        <Section title="Tournament awards">
          <ul className="grid gap-2 sm:grid-cols-2">
            {tournament.awards.map((award) => (
              <li
                key={award.award}
                className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface px-4 py-2"
              >
                <AwardIcon aria-hidden className="size-6 shrink-0 text-primary" />
                <span className="flex min-w-0 flex-col">
                  <span className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
                    {award.label}
                  </span>
                  <Link
                    href={`/players/${award.personId}`}
                    className="truncate text-[15px] font-semibold hover:underline"
                  >
                    {award.fullName}
                  </Link>
                  {award.note && <span className="text-[13px] text-text-muted">{award.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section title="Format">
        <ul className="flex flex-wrap gap-2 text-[15px]">
          {facts.map((fact) => (
            <li key={fact} className="rounded-full border border-border bg-surface px-3 py-1">
              {fact}
            </li>
          ))}
        </ul>
        <ol className="flex flex-col gap-4">
          {tournament.stages.map((stage, index) => (
            <li
              key={stage.id}
              className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
            >
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-lg font-bold">
                  {index + 1}. {stage.name}
                </span>
                <span className="text-[13px] text-text-muted">
                  {stage.type === "league"
                    ? `League · ${stage.groups.length} ${stage.groups.length === 1 ? "group" : "groups"}`
                    : "Knockout"}
                </span>
              </p>
              {stage.type === "league" && stage.groups.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {stage.groups.map((group) => (
                    <div key={group.id} className="flex flex-col gap-2">
                      <h3 className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
                        {group.name}
                      </h3>
                      {group.teams.length === 0 ? (
                        <p className="text-[15px] text-text-muted">No teams yet.</p>
                      ) : (
                        <ul className="flex flex-col gap-1.5">
                          {group.teams.map((team) => (
                            <li
                              key={team.id}
                              className="flex min-w-0 items-center gap-2 text-[15px]"
                            >
                              <TeamBadge
                                name={team.name}
                                shortName={team.shortName}
                                logoUrl={team.logoUrl}
                                color={team.color}
                                size={20}
                              />
                              <Link href={`/teams/${team.id}`} className="truncate hover:underline">
                                {team.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
      </Section>
      <Section title={`Teams (${tournament.teams.length})`}>
        <TeamGrid tournament={tournament} />
      </Section>
    </div>
  );
}

function TeamGrid({ tournament }: { tournament: PublicTournament }) {
  if (tournament.teams.length === 0) return <EmptyState message="No teams have entered yet." />;
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {tournament.teams.map((team) => (
        <li key={team.id}>
          <TeamChip team={team} />
        </li>
      ))}
    </ul>
  );
}

export default async function TournamentPage({
  params,
  searchParams,
}: PageProps<"/tournaments/[slug]">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const tournament = await loadTournament(slug);
  if (!tournament) notFound();
  const tab: Tab = TABS.find((candidate) => candidate.value === query.tab)?.value ?? "overview";
  const category = parseCategory(query.category);

  const fixtures = tournament.matches.filter((match) => match.status !== "finished");
  const results = tournament.matches.filter((match) => match.status === "finished");

  return (
    <div className="flex flex-col pb-10">
      <Hero tournament={tournament} />
      <TabLinks
        label="Tournament sections"
        active={tab}
        tabs={TABS.map((candidate) => ({
          value: candidate.value,
          label: candidate.label,
          href:
            candidate.value === "overview"
              ? `/tournaments/${slug}`
              : `/tournaments/${slug}?tab=${candidate.value}`,
        }))}
      />
      <div className="page-container pt-6">
        {tab === "overview" && <Overview tournament={tournament} />}
        {tab === "fixtures" &&
          (fixtures.length === 0 ? (
            <EmptyState
              message={results.length > 0 ? "Every match has been played." : "No fixtures yet."}
              action={
                results.length > 0
                  ? { label: "See the results", href: `/tournaments/${slug}?tab=results` }
                  : undefined
              }
            />
          ) : (
            <StageSections sections={groupByStage(fixtures)} />
          ))}
        {tab === "results" &&
          (results.length === 0 ? (
            <EmptyState message="No results yet. Finished matches show here." />
          ) : (
            <StageSections sections={groupByStage(results, { newestFirst: true })} />
          ))}
        {tab === "standings" && (
          <Suspense key="standings" fallback={<StandingsTabSkeleton />}>
            <StandingsTab tournament={tournament} />
          </Suspense>
        )}
        {tab === "leaderboards" && (
          <Suspense key="leaderboards" fallback={<LeaderboardsTabSkeleton category={category} />}>
            <LeaderboardsTab tournamentId={tournament.id} category={category} />
          </Suspense>
        )}
        {tab === "teams" && <TeamGrid tournament={tournament} />}
      </div>
    </div>
  );
}
