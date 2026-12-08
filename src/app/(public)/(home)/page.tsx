import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { StripePattern } from "@/components/brand/stripe-pattern";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { getSignedInAccount } from "@/features/authentication/current-account";
import { TopScorers, TopScorersSkeleton } from "@/features/leaderboards/top-scorers";
import { LiveBadge } from "@/features/matches/live-badge";
import { LiveUpdates } from "@/features/matches/live-updates";
import { MatchCard } from "@/features/matches/match-card";
import { getHomeMatches, type MatchCardData } from "@/features/matches/public-queries";
import {
  getLiveTournaments,
  type PublicTournamentSummary,
} from "@/features/tournaments/public-queries";
import { formatDateRange } from "@/features/tournaments/tournament-list-item";
import { TournamentLogo } from "@/features/tournaments/tournament-tile";
import { dhakaDay, groupByDay, roundName, todayInDhaka } from "@/lib/utilities/match-format";

import { HomeFooter } from "./home-footer";

// Home dashboard (appflow.md 11; design.md 11.1; prd.md D1–D3; steps 3.6, 4.3): a banner for each
// live tournament, Live now (hidden when nothing is live), Upcoming (the next 5, by day), Recent
// results, Top scorers of the current or last tournament (right column from `lg`, after the
// results on phones), for visitors a "Create your football ID" call to action, and a footer with
// what Legacy is and the privacy links (design.md 11.1 item 7). While a match
// is live or due today, the page listens for match changes (Realtime, else polling) and refreshes
// itself.

function Banner({ tournament }: { tournament: PublicTournamentSummary }) {
  const dates = formatDateRange(tournament.startDate, tournament.endDate);
  return (
    <Link
      href={`/tournaments/${tournament.slug}`}
      className="relative flex items-center gap-4 overflow-hidden rounded-lg border border-live/40 bg-surface p-4 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {tournament.bannerUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- public Storage URL, already sized
        <img
          src={tournament.bannerUrl}
          alt=""
          className="absolute inset-0 size-full object-cover opacity-25"
        />
      ) : (
        <StripePattern />
      )}
      <span className="relative">
        <TournamentLogo logoUrl={tournament.logoUrl} size={56} />
      </span>
      <span className="relative flex min-w-0 flex-1 flex-col gap-1">
        <LiveBadge className="self-start" />
        <span className="font-display text-2xl leading-7 font-bold break-words">
          {tournament.name}
        </span>
        <span className="text-[13px] text-text-muted">
          {[String(tournament.seasonYear), dates].filter(Boolean).join(" · ")}
        </span>
      </span>
      <ChevronRight aria-hidden className="relative size-5 shrink-0 text-text-subtle" />
    </Link>
  );
}

function Section({
  title,
  children,
  live,
}: {
  title: string;
  children: ReactNode;
  live?: boolean;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
        {live && (
          <span
            aria-hidden
            className="size-2.5 rounded-full bg-live motion-safe:animate-[pulse_1.6s_ease-in-out_infinite]"
          />
        )}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Matches({ matches }: { matches: MatchCardData[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {matches.map((match) => (
        <li key={match.id}>
          <MatchCard match={match} context={`${match.tournament.name} · ${roundName(match)}`} />
        </li>
      ))}
    </ul>
  );
}

function CreateIdCta() {
  return (
    <section
      aria-label="Create your football ID"
      className="relative flex flex-col gap-3 overflow-hidden rounded-lg border border-border bg-surface p-5"
    >
      <StripePattern />
      <h2 className="relative font-display text-2xl font-bold">Create your football ID</h2>
      <p className="relative text-[15px] text-text-muted">
        One profile for every alumni tournament you play: your teams, your matches and your card.
      </p>
      <Button asChild className="relative self-start">
        <Link href="/login">Get started</Link>
      </Button>
    </section>
  );
}

export default async function Home() {
  const [account, tournaments, { live, upcoming, recent }] = await Promise.all([
    getSignedInAccount(),
    getLiveTournaments(),
    getHomeMatches(),
  ]);
  const today = todayInDhaka();
  const nothingYet =
    tournaments.length === 0 && live.length === 0 && upcoming.length === 0 && recent.length === 0;
  // listen only while something can change soon (each listener is a Realtime connection)
  const listening =
    live.length > 0 ||
    upcoming.some((match) => match.kickoffAt && dhakaDay(match.kickoffAt) === today);

  return (
    <>
      <PageHeader variant="hero" title="Legacy" subtitle="Your alumni football ID." />
      <div className="page-container grid gap-8 py-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        {nothingYet ? (
          <div className="flex flex-col gap-6 lg:col-span-2">
            <EmptyState message="No tournaments yet. When the first one is published, its fixtures, live scores and results show here." />
            {!account && <CreateIdCta />}
          </div>
        ) : (
          <>
            <div className="flex min-w-0 flex-col gap-8">
              {listening && <LiveUpdates scope={{ kind: "home" }} />}
              {/* phones: the banner comes first (design.md 11.1); desktop: in the right column */}
              {tournaments.length > 0 && (
                <div className="flex flex-col gap-3 lg:hidden">
                  {tournaments.map((tournament) => (
                    <Banner key={tournament.id} tournament={tournament} />
                  ))}
                </div>
              )}
              {live.length > 0 && (
                <Section title="Live now" live>
                  <Matches matches={live} />
                </Section>
              )}
              <Section title="Upcoming">
                {upcoming.length === 0 ? (
                  <p className="text-[15px] text-text-muted">No fixtures scheduled.</p>
                ) : (
                  groupByDay(upcoming, today).map((group) => (
                    <div key={group.day} className="flex flex-col gap-2">
                      <h3 className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
                        {group.label}
                      </h3>
                      <Matches matches={group.matches} />
                    </div>
                  ))
                )}
              </Section>
              <Section title="Recent results">
                {recent.length === 0 ? (
                  <p className="text-[15px] text-text-muted">No results yet.</p>
                ) : (
                  <Matches matches={recent} />
                )}
              </Section>
            </div>
            <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24">
              {tournaments.map((tournament) => (
                <div key={tournament.id} className="hidden lg:block">
                  <Banner tournament={tournament} />
                </div>
              ))}
              <Suspense fallback={<TopScorersSkeleton />}>
                <TopScorers />
              </Suspense>
              <Button asChild variant="outline">
                <Link href="/tournaments">All tournaments</Link>
              </Button>
              {!account && <CreateIdCta />}
            </aside>
          </>
        )}
        <HomeFooter />
      </div>
    </>
  );
}
