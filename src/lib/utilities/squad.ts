import { POSITIONS, type Position } from "@/lib/validations/profile";

// Squad order on team and owner pages (appflow.md 10): GK → DEF → MID → FWD, then by jersey
// number (players without one last), then by name.

export type SquadSortable = {
  position: Position;
  jerseyNumber: number | null;
  fullName: string;
};

const POSITION_ORDER: Record<Position, number> = Object.fromEntries(
  POSITIONS.map((position, index) => [position, index]),
) as Record<Position, number>;

export function compareSquad(a: SquadSortable, b: SquadSortable): number {
  const byPosition = POSITION_ORDER[a.position] - POSITION_ORDER[b.position];
  if (byPosition !== 0) return byPosition;
  if (a.jerseyNumber !== b.jerseyNumber) {
    if (a.jerseyNumber === null) return 1;
    if (b.jerseyNumber === null) return -1;
    return a.jerseyNumber - b.jerseyNumber;
  }
  return a.fullName.localeCompare(b.fullName, "en", { sensitivity: "base" });
}

/** A sorted copy of the squad. */
export function sortSquad<T extends SquadSortable>(members: readonly T[]): T[] {
  return [...members].sort(compareSquad);
}

/** The squad split by position, in GK → DEF → MID → FWD order; empty positions are left out. */
export function groupSquad<T extends SquadSortable>(
  members: readonly T[],
): { position: Position; members: T[] }[] {
  const sorted = sortSquad(members);
  return POSITIONS.map((position) => ({
    position,
    members: sorted.filter((member) => member.position === position),
  })).filter((group) => group.members.length > 0);
}
