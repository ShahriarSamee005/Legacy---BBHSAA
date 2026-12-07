import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { BatchTag } from "@/components/shared/batch-tag";
import { ClaimedBadge } from "@/components/shared/claimed-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { PositionChip, POSITION_NAMES } from "@/components/shared/position-chip";
import { Button } from "@/components/ui/button";
import { getSignedInAccount } from "@/features/authentication/current-account";
import { ProfileOverflowMenu } from "@/features/moderation/profile-overflow-menu";
import { hasMyOpenReport } from "@/features/moderation/queries";
import { avatarUrl, getMyPersonId, getPlayer } from "@/features/people/queries";
import { getCardNumbersFor } from "@/features/player-cards/card-data";
import { cardStatValues } from "@/features/player-cards/card-stats";
import { PlayerCard, type PlayerCardProps } from "@/features/player-cards/player-card";
import { ShareCardButton } from "@/features/player-cards/share-card-button";
import { PlayerTeams } from "@/features/players/player-teams";
import { FormGuide } from "@/features/statistics/form-guide";
import { PlayerAwards } from "@/features/statistics/player-awards";
import { getPlayerAwards, getPlayerStats } from "@/features/statistics/queries";
import { RecentMatches } from "@/features/statistics/recent-matches";
import { StatGrid } from "@/features/statistics/stat-grid";
import { TournamentStats } from "@/features/statistics/tournament-stats";
import { LeaveTeamButton } from "@/features/teams/leave-team-button";
import { getPlayerTeams } from "@/features/teams/queries";
import { cardTeamProps } from "@/lib/utilities/player-teams";
import { cn } from "@/lib/utils";

// Player profile (design.md 11.1, appflow.md 9): info, teams (current + previous, 2.7), stats
// (4.2: form, career stats, by tournament, recent matches) and the live card (4.4): below lg a
// Profile | Card switch (?view=card), from lg the card beside the profile. ?reveal=1 (after
// onboarding) plays the card reveal once; Share to story (4.5) sits under the card, and profile links
// carry the card as their preview image.
// End-of-tournament awards (5.3) sit below Teams.
// Own profile: Edit, and Leave team while he's in one (2.5). Someone else's, signed in: the ⋯ menu
// with Report profile (5.1).
const loadPlayer = cache(getPlayer);

/** This site's origin, from the request (link previews need absolute image URLs). */
async function requestOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ?? (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

export async function generateMetadata({ params }: PageProps<"/players/[id]">): Promise<Metadata> {
  const player = await loadPlayer((await params).id);
  if (!player) return { title: "Player not found · Legacy" };
  // The link preview (prd.md P7, step 4.5): the 1200 × 630 card image
  const image = {
    url: `${await requestOrigin()}/api/card/${player.id}/og.png`,
    width: 1200,
    height: 630,
    alt: `${player.fullName}'s player card`,
  };
  return {
    title: `${player.fullName} · Legacy`,
    openGraph: {
      type: "profile",
      title: `${player.fullName} · Legacy`,
      description: "Alumni football ID",
      images: [image],
    },
    twitter: { card: "summary_large_image", images: [image] },
  };
}

function ViewSwitch({ id, view }: { id: string; view: "profile" | "card" }) {
  const options = [
    { value: "profile", label: "Profile", href: `/players/${id}` },
    { value: "card", label: "Card", href: `/players/${id}?view=card` },
  ] as const;
  return (
    <nav
      aria-label="Profile or card"
      className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface p-1 lg:hidden"
    >
      {options.map((option) => (
        <Link
          key={option.value}
          href={option.href}
          replace
          scroll={false}
          aria-current={view === option.value ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center justify-center rounded-md text-[15px] font-semibold transition-colors duration-[120ms] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            view === option.value
              ? "bg-primary text-primary-foreground"
              : "text-text-muted hover:bg-surface-raised",
          )}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}

export default async function PlayerPage({ params, searchParams }: PageProps<"/players/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [player, myPersonId, account, reported, teams, stats, numbers, awards] = await Promise.all([
    loadPlayer(id),
    getMyPersonId(),
    getSignedInAccount(),
    hasMyOpenReport(id),
    getPlayerTeams(id),
    getPlayerStats(id),
    getCardNumbersFor(id),
    getPlayerAwards(id),
  ]);
  if (!player) notFound();
  const isMe = myPersonId === player.id;
  const myTeam = isMe ? teams.current : null;
  const view = query.view === "card" ? "card" : "profile";
  const reveal = query.reveal === "1";

  // The live card (design.md 8, 10.3): real rating and the position's six stats, the back with
  // career totals, previous teams and the member-since year.
  const card: PlayerCardProps = {
    name: player.fullName,
    ...cardTeamProps(teams.current),
    position: player.position,
    rating: numbers.rating,
    batchYear: player.batchYear,
    photo: numbers.photo,
    stats: cardStatValues(player.position, numbers.career),
    variant: "interactive",
    reveal,
    back: {
      career: numbers.career,
      previousTeams: teams.previous,
      memberSince: new Date(player.memberSince).getFullYear(),
    },
  };

  return (
    <div className="page-container flex flex-col gap-8 py-6 sm:py-8">
      <header className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
        <PlayerAvatar name={player.fullName} photoUrl={avatarUrl(player.photoPath)} size={96} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-center gap-2">
            <h1 className="min-w-0 font-display text-[28px] leading-8 font-bold text-balance break-words sm:text-[32px] sm:leading-9">
              {player.fullName}
            </h1>
            <ClaimedBadge claimed={player.claimed} />
          </div>
          {player.nickname && <p className="text-text-muted">&ldquo;{player.nickname}&rdquo;</p>}
          <div className="flex flex-wrap items-center gap-2">
            <PositionChip position={player.position} />
            <BatchTag year={player.batchYear} />
          </div>
        </div>
        {isMe && (
          <div className="flex flex-wrap gap-2 self-start sm:self-center">
            <Button asChild variant="outline">
              <Link href="/me">
                <Pencil aria-hidden strokeWidth={1.75} />
                Edit
              </Link>
            </Button>
            {myTeam && <LeaveTeamButton teamId={myTeam.id} teamName={myTeam.name} />}
          </div>
        )}
        {account && !isMe && (
          <div className="absolute top-0 right-0 sm:static sm:self-center">
            <ProfileOverflowMenu
              personId={player.id}
              personName={player.fullName}
              alreadyReported={reported}
            />
          </div>
        )}
      </header>

      <ViewSwitch id={player.id} view={view} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
        <div className={cn("min-w-0 flex-col gap-8", view === "card" ? "hidden lg:flex" : "flex")}>
          <section aria-labelledby="about" className="flex flex-col gap-3">
            <h2 id="about" className="text-lg font-semibold">
              About
            </h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
              <dt className="text-text-muted">Position</dt>
              <dd>{POSITION_NAMES[player.position]}</dd>
              <dt className="text-text-muted">Batch</dt>
              <dd>{player.batchYear ?? "—"}</dd>
              <dt className="text-text-muted">Member since</dt>
              <dd>{new Date(player.memberSince).getFullYear()}</dd>
            </dl>
            {player.bio && <p className="whitespace-pre-line text-text-muted">{player.bio}</p>}
          </section>

          <PlayerTeams current={teams.current} previous={teams.previous} />

          {awards.length > 0 && <PlayerAwards awards={awards} />}

          {stats.career ? (
            <>
              {stats.form.length > 0 && (
                <section aria-labelledby="form" className="flex flex-col gap-3">
                  <h2 id="form" className="text-lg font-semibold">
                    Form
                  </h2>
                  <FormGuide results={stats.form} />
                </section>
              )}

              <section aria-labelledby="career" className="flex flex-col gap-3">
                <h2 id="career" className="text-lg font-semibold">
                  Career stats
                </h2>
                <StatGrid totals={stats.career} />
              </section>

              {stats.tournaments.length > 0 && (
                <section aria-labelledby="by-tournament" className="flex flex-col gap-3">
                  <h2 id="by-tournament" className="text-lg font-semibold">
                    By tournament
                  </h2>
                  <TournamentStats lines={stats.tournaments} />
                </section>
              )}

              {stats.recent.length > 0 && (
                <section aria-labelledby="recent" className="flex flex-col gap-3">
                  <h2 id="recent" className="text-lg font-semibold">
                    Recent matches
                  </h2>
                  <RecentMatches matches={stats.recent} />
                </section>
              )}
            </>
          ) : (
            <EmptyState message="No matches yet. Stats show here after the first match." />
          )}
        </div>

        <section
          aria-label={`${player.fullName}'s card`}
          className={cn(
            "flex-col items-center gap-3 lg:sticky lg:top-24",
            view === "card" ? "flex" : "hidden lg:flex",
          )}
        >
          {/* one size per layout: 328 px fits a 360 px phone (design.md 8.9), 420 px on desktop */}
          <PlayerCard {...card} width={328} className="lg:hidden" />
          <PlayerCard {...card} width={420} className="hidden lg:block" />
          <p className="text-[13px] text-text-muted">Tap card to flip</p>
          <ShareCardButton personId={player.id} name={player.fullName} />
        </section>
      </div>
    </div>
  );
}
