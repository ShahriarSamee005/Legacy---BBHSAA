import { EmptyState } from "@/components/shared/empty-state";
import type { MatchTeam } from "@/features/matches/public-queries";
import { tiebreakerSentence } from "@/lib/utilities/standings";

import { Bracket, BracketSkeleton, type BracketMatch } from "./bracket";
import { getStandings, type PublicTournament } from "./public-queries";
import { StandingsTable, StandingsTableSkeleton } from "./standings-table";

// The tournament page's Standings tab (appflow.md 1 ?tab=standings; design.md 11.1; prd.md R6,
// R7; step 4.3): every stage in order, a league stage as one table per group (with the line that
// explains the tiebreakers), a knockout stage as its bracket.

function StageHeading({ children }: { children: string }) {
  return <h2 className="font-display text-2xl font-bold">{children}</h2>;
}

function GroupHeading({ children }: { children: string }) {
  return (
    <h3 className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
      {children}
    </h3>
  );
}

export async function StandingsTab({ tournament }: { tournament: PublicTournament }) {
  if (tournament.stages.length === 0) {
    return (
      <EmptyState message="No stages yet. Tables and the bracket show here once they're set up." />
    );
  }
  const standings = await getStandings(tournament.id);
  const teams = new Map<string, MatchTeam>(tournament.teams.map((team) => [team.id, team]));
  for (const stage of tournament.stages) {
    for (const group of stage.groups) for (const team of group.teams) teams.set(team.id, team);
  }
  const rule = tiebreakerSentence(tournament.tiebreakers);

  return (
    <div className="flex flex-col gap-10">
      {tournament.stages.map((stage) => {
        if (stage.type === "league") {
          return (
            <section key={stage.id} aria-label={stage.name} className="flex flex-col gap-4">
              <StageHeading>{stage.name}</StageHeading>
              {stage.groups.length === 0 ? (
                <p className="text-[15px] text-text-muted">No groups yet.</p>
              ) : (
                stage.groups.map((group) => {
                  const rows = standings.get(group.id) ?? [];
                  return (
                    <div key={group.id} className="flex flex-col gap-2">
                      {(stage.groups.length > 1 || group.name !== stage.name) && (
                        <GroupHeading>{group.name}</GroupHeading>
                      )}
                      {rows.length === 0 ? (
                        <p className="text-[15px] text-text-muted">No teams in this group yet.</p>
                      ) : (
                        <StandingsTable rows={rows} teams={teams} label={`${group.name} table`} />
                      )}
                    </div>
                  );
                })
              )}
              <p className="text-[13px] text-text-muted">{rule} Only finished matches count.</p>
            </section>
          );
        }
        const matches: BracketMatch[] = tournament.matches
          .filter((match) => match.stage.id === stage.id)
          .map((match) => ({
            ...match,
            nextMatchId: tournament.nextMatches[match.id]?.matchId ?? null,
            nextMatchSide: tournament.nextMatches[match.id]?.side ?? null,
          }));
        return (
          <section key={stage.id} aria-label={stage.name} className="flex flex-col gap-4">
            <StageHeading>{stage.name}</StageHeading>
            {matches.length === 0 ? (
              <p className="text-[15px] text-text-muted">No knockout fixtures yet.</p>
            ) : (
              <Bracket matches={matches} label={`${stage.name} bracket`} />
            )}
          </section>
        );
      })}
    </div>
  );
}

/** Shown while the Standings tab loads. */
export function StandingsTabSkeleton() {
  return (
    <div className="flex flex-col gap-10">
      <StandingsTableSkeleton />
      <BracketSkeleton />
    </div>
  );
}
