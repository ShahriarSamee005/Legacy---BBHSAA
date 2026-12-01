// Current and previous teams from a person's football memberships (prd.md P1, T7; schema.md 5
// v_player_teams). Memberships end instead of being deleted, so history is every ended one.

export type Membership<T extends { id: string }> = {
  /** null when the team isn't public (RLS hides it) */
  team: T | null;
  leftAt: string | null;
};

/**
 * The current team (membership with no `leftAt`) and the previous teams: distinct, most recently
 * left first, never repeating the current team. Hidden teams (null) are skipped.
 */
export function splitPlayerTeams<T extends { id: string }>(
  memberships: Membership<T>[],
): { current: T | null; previous: T[] } {
  const current = memberships.find((m) => m.leftAt === null && m.team)?.team ?? null;

  const ended = memberships
    .filter((m): m is { team: T; leftAt: string } => m.leftAt !== null && m.team !== null)
    .sort((a, b) => b.leftAt.localeCompare(a.leftAt));

  const seen = new Set(current ? [current.id] : []);
  const previous: T[] = [];
  for (const { team } of ended) {
    if (seen.has(team.id)) continue;
    seen.add(team.id);
    previous.push(team);
  }
  return { current, previous };
}

/** The PlayerCard's team props (design.md 10.3) for a team, or the free-agent state (8.8). */
export function cardTeamProps(
  team: { name: string; shortName: string; color: string; logoUrl: string | null } | null,
) {
  return {
    teamName: team?.name ?? null,
    teamShortName: team?.shortName ?? null,
    teamLogoUrl: team?.logoUrl ?? null,
    teamColor: team?.color ?? null,
  };
}
