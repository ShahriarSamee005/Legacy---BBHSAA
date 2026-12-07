import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { BatchTag } from "@/components/shared/batch-tag";
import { ClaimedBadge } from "@/components/shared/claimed-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { PositionChip, POSITION_NAMES } from "@/components/shared/position-chip";
import { Button } from "@/components/ui/button";
import { avatarUrl, getMyPersonId, getPlayer } from "@/features/people/queries";
import { PlayerTeams } from "@/features/players/player-teams";
import { FormGuide } from "@/features/statistics/form-guide";
import { getPlayerStats } from "@/features/statistics/queries";
import { RecentMatches } from "@/features/statistics/recent-matches";
import { StatGrid } from "@/features/statistics/stat-grid";
import { TournamentStats } from "@/features/statistics/tournament-stats";
import { LeaveTeamButton } from "@/features/teams/leave-team-button";
import { getPlayerTeams } from "@/features/teams/queries";

// Player profile (design.md 11.1, appflow.md 9): info, teams (current + previous, 2.7) and stats
// (4.2: form, career stats, by tournament, recent matches). The card toggle (4.4) and Report (5.1)
// arrive with their steps. Own profile: Edit, and Leave team while he's in one (2.5).
const loadPlayer = cache(getPlayer);

export async function generateMetadata({ params }: PageProps<"/players/[id]">): Promise<Metadata> {
  const player = await loadPlayer((await params).id);
  return { title: player ? `${player.fullName} · Legacy` : "Player not found · Legacy" };
}

export default async function PlayerPage({ params }: PageProps<"/players/[id]">) {
  const { id } = await params;
  const [player, myPersonId, teams, stats] = await Promise.all([
    loadPlayer(id),
    getMyPersonId(),
    getPlayerTeams(id),
    getPlayerStats(id),
  ]);
  if (!player) notFound();
  const isMe = myPersonId === player.id;
  const myTeam = isMe ? teams.current : null;

  return (
    <div className="page-container flex flex-col gap-8 py-6 sm:py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <PlayerAvatar name={player.fullName} photoUrl={avatarUrl(player.photoPath)} size={96} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-[28px] leading-8 font-bold text-balance sm:text-[32px] sm:leading-9">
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
      </header>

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
  );
}
