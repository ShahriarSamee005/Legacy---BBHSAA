import type { Position } from "@/lib/validations/profile";

// The clean-sheet rule (prd.md 6.3), for the full-time checklist (appflow.md 8d step 5; step 3.4).
// A player gets a clean sheet when his team conceded 0 goals in normal time, he started, and his
// position for that match was GK or DEF. The admin can override it either way; only a choice that
// differs from the rule is stored (match_player_stats.clean_sheet_override; null = use the rule).
// The stats views in step 4.1 apply the same rule in the database.

export type CleanSheetPlayer = {
  personId: string;
  teamId: string;
  isStarter: boolean;
  appeared: boolean;
  position: Position;
};

/** Goals each side conceded in normal time: the other side's score (own goals included). */
export function conceded(
  side: { homeTeamId: string; awayTeamId: string; homeScore: number; awayScore: number },
  teamId: string,
): number {
  return teamId === side.homeTeamId ? side.awayScore : side.homeScore;
}

/** The rule alone, before any override. */
export function earnsCleanSheet(player: CleanSheetPlayer, goalsConceded: number): boolean {
  return (
    player.appeared &&
    player.isStarter &&
    (player.position === "GK" || player.position === "DEF") &&
    goalsConceded === 0
  );
}

/** What the player ends up with: the admin's choice if there is one, otherwise the rule. */
export function cleanSheetFor(
  player: CleanSheetPlayer,
  goalsConceded: number,
  override: boolean | null | undefined,
): boolean {
  if (!player.appeared) return false;
  return override ?? earnsCleanSheet(player, goalsConceded);
}

/**
 * The overrides to send with full time: one entry per player whose chosen value differs from the
 * rule. Choices that match the rule are dropped, so the rule keeps working if the score changes
 * after a reopen.
 */
export function cleanSheetOverrides(
  players: CleanSheetPlayer[],
  goalsConcededFor: (teamId: string) => number,
  chosen: Record<string, boolean>,
): { person_id: string; value: boolean }[] {
  return players
    .filter((player) => player.appeared && player.personId in chosen)
    .filter(
      (player) =>
        chosen[player.personId] !== earnsCleanSheet(player, goalsConcededFor(player.teamId)),
    )
    .map((player) => ({ person_id: player.personId, value: chosen[player.personId]! }));
}
