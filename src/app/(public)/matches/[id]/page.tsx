import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";

import { TabLinks } from "@/components/shared/tab-links";
import { AwardRow } from "@/features/matches/award-row";
import { LineupList } from "@/features/matches/lineup-list";
import { LiveUpdates } from "@/features/matches/live-updates";
import { MatchTimeline } from "@/features/matches/match-timeline";
import { getPublicMatch, type PublicMatch } from "@/features/matches/public-queries";
import { Scoreboard } from "@/features/matches/scoreboard";
import { kickoffDay, kickoffTime, roundName } from "@/lib/utilities/match-format";

// /matches/[id] (appflow.md 1; design.md 10.5, 11.1; prd.md M7; step 3.6): the Scoreboard hero,
// then tabs Timeline · Lineups · Info (?tab=). While the match is scheduled or live the page
// listens for changes (Realtime, else polling every 15 s; live-updates.tsx) and refreshes
// itself with the server's data. A draft's match is a 404.

const loadMatch = cache(getPublicMatch);

const TABS = [
  { value: "timeline", label: "Timeline" },
  { value: "lineups", label: "Lineups" },
  { value: "info", label: "Info" },
] as const;
type Tab = (typeof TABS)[number]["value"];

function title(match: PublicMatch) {
  const home = match.home?.name ?? "TBD";
  const away = match.away?.name ?? "TBD";
  const played = match.status === "live" || match.status === "finished";
  return played ? `${home} ${match.homeScore}–${match.awayScore} ${away}` : `${home} v ${away}`;
}

export async function generateMetadata({ params }: PageProps<"/matches/[id]">): Promise<Metadata> {
  const match = await loadMatch((await params).id);
  return { title: match ? `${title(match)} · Legacy` : "Match not found · Legacy" };
}

function Info({ match }: { match: PublicMatch }) {
  const names = new Map(
    [...match.lineups.home, ...match.lineups.away].map((line) => [line.personId, line]),
  );
  const teamOf = (personId: string) =>
    match.lineups.home.some((line) => line.personId === personId)
      ? match.home?.shortName
      : match.away?.shortName;
  const rows: [string, ReactNode][] = [
    [
      "Tournament",
      <Link
        key="t"
        href={`/tournaments/${match.tournament.slug}`}
        className="font-semibold text-primary hover:underline"
      >
        {match.tournament.name}
      </Link>,
    ],
    [
      "Stage",
      [match.stage.name, roundName(match) !== match.stage.name ? roundName(match) : null]
        .filter(Boolean)
        .join(" · "),
    ],
    [
      "Kickoff",
      match.kickoffAt
        ? `${kickoffDay(match.kickoffAt)}, ${kickoffTime(match.kickoffAt)} (Bangladesh time)`
        : "To be confirmed",
    ],
  ];
  if (match.venue) rows.push(["Venue", match.venue]);
  if (match.matchNo) rows.push(["Match", `No. ${match.matchNo}`]);
  if (match.next) {
    rows.push([
      "Winner goes to",
      <Link
        key="n"
        href={`/matches/${match.next.id}`}
        className="font-semibold text-primary hover:underline"
      >
        {match.next.label}, as the {match.next.side} team
      </Link>,
    ]);
  }
  const awards = (
    [
      ["motm", match.awards.motm],
      ["best_defender", match.awards.bestDefender],
    ] as const
  ).filter((entry): entry is ["motm" | "best_defender", string] => entry[1] !== null);

  return (
    <div className="flex flex-col gap-6">
      {match.status === "finished" && awards.length > 0 && (
        <section aria-label="Match awards" className="grid gap-2 sm:grid-cols-2">
          {awards.map(([type, personId]) => (
            <AwardRow
              key={type}
              type={type}
              personId={personId}
              name={names.get(personId)?.fullName ?? "Player"}
              teamShortName={teamOf(personId)}
            />
          ))}
        </section>
      )}
      <dl className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:gap-4">
            <dt className="shrink-0 text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase sm:w-36 sm:pt-0.5">
              {label}
            </dt>
            <dd className="min-w-0 text-[15px] break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default async function MatchPage({ params, searchParams }: PageProps<"/matches/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const match = await loadMatch(id);
  if (!match) notFound();
  const tab: Tab = TABS.find((candidate) => candidate.value === query.tab)?.value ?? "timeline";
  const listening = match.status === "scheduled" || match.status === "live";

  return (
    <div className="flex flex-col pb-10">
      <Scoreboard match={match} />
      <TabLinks
        label="Match sections"
        active={tab}
        tabs={TABS.map((candidate) => ({
          value: candidate.value,
          label: candidate.label,
          href:
            candidate.value === "timeline"
              ? `/matches/${id}`
              : `/matches/${id}?tab=${candidate.value}`,
        }))}
      />
      <div className="page-container flex flex-col gap-4 pt-6">
        {listening && (
          <LiveUpdates
            scope={{
              kind: "match",
              matchId: match.id,
              eventIds: match.events.map((event) => event.id),
            }}
          />
        )}
        {tab === "timeline" && <MatchTimeline match={match} />}
        {tab === "lineups" && <LineupList match={match} />}
        {tab === "info" && <Info match={match} />}
      </div>
    </div>
  );
}
