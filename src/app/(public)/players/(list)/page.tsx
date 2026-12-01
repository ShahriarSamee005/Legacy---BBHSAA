import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { BatchTag } from "@/components/shared/batch-tag";
import { EmptyState } from "@/components/shared/empty-state";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { PositionChip } from "@/components/shared/position-chip";
import { TeamBadge } from "@/components/shared/team-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BatchFilter } from "@/features/people/batch-filter";
import {
  avatarUrl,
  listPlayerBatches,
  listPlayers,
  PLAYERS_PAGE_SIZE,
} from "@/features/people/queries";
import { listActiveTeams } from "@/features/teams/queries";
import { TeamFilter } from "@/features/teams/team-filter";
import { cn } from "@/lib/utils";
import { POSITIONS, type Position } from "@/lib/validations/profile";

export const metadata: Metadata = {
  title: "Players · Legacy",
};

// /players (design.md 11.1, appflow.md 1): search + batch, position and team filters in the URL.
// The team filter (2.7) shows an active team's current squad; each row carries his team badge.
type Search = { q?: string; batch?: number; position?: Position; team?: string; page: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseSearch(params: Record<string, string | string[] | undefined>): Search {
  const one = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : "");
  const q = one("q").trim().slice(0, 80) || undefined;
  const batch = Number(one("batch")) || undefined;
  const position = (POSITIONS as readonly string[]).includes(one("position"))
    ? (one("position") as Position)
    : undefined;
  const team = UUID.test(one("team")) ? one("team").toLowerCase() : undefined;
  const page = Math.min(Math.max(Number(one("page")) || 1, 1), 50);
  return { q, batch, position, team, page };
}

function hrefWith(search: Search, change: Partial<Search>) {
  const next = { ...search, page: 1, ...change };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.batch) params.set("batch", String(next.batch));
  if (next.position) params.set("position", next.position);
  if (next.team) params.set("team", next.team);
  if (next.page > 1) params.set("page", String(next.page));
  const query = params.toString();
  return query ? `/players?${query}` : "/players";
}

function Chip({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex min-h-11 items-center rounded-full border px-4 font-display text-[15px] font-bold transition-colors duration-[120ms]",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-surface text-text-muted hover:text-text",
      )}
    >
      {children}
    </Link>
  );
}

export default async function PlayersPage({ searchParams }: PageProps<"/players">) {
  const search = parseSearch(await searchParams);
  const [{ players, total }, batches, teams] = await Promise.all([
    listPlayers(search),
    listPlayerBatches(),
    listActiveTeams(),
  ]);
  const filtered = Boolean(search.q || search.batch || search.position || search.team);
  const hasMore = players.length < total;

  return (
    <>
      <PageHeader title="Players" subtitle={`${total} ${total === 1 ? "player" : "players"}`} />
      <div className="page-container flex flex-col gap-5 pb-10">
        <form action="/players" className="flex flex-col gap-3" role="search">
          <div className="flex gap-2">
            <label htmlFor="q" className="sr-only">
              Search players by name
            </label>
            <Input
              id="q"
              name="q"
              type="search"
              placeholder="Search by name"
              defaultValue={search.q ?? ""}
            />
            {search.position && <input type="hidden" name="position" value={search.position} />}
            <Button type="submit">Search</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <BatchFilter batches={batches} value={search.batch} />
            {teams.length > 0 && (
              <TeamFilter
                teams={teams.map((team) => ({ id: team.id, name: team.name }))}
                value={search.team}
              />
            )}
            {POSITIONS.map((position) => (
              <Chip
                key={position}
                href={hrefWith(search, {
                  position: search.position === position ? undefined : position,
                })}
                active={search.position === position}
              >
                {position}
              </Chip>
            ))}
            {filtered && (
              <Link
                href="/players"
                className="min-h-11 px-2 py-3 text-[15px] text-primary hover:underline"
              >
                Clear
              </Link>
            )}
          </div>
        </form>

        {players.length === 0 ? (
          filtered ? (
            <EmptyState
              message="No players match these filters."
              action={{ label: "Clear filters", href: "/players" }}
            />
          ) : (
            <EmptyState
              message="No players yet."
              action={{ label: "Create your football ID", href: "/onboarding" }}
            />
          )
        ) : (
          <>
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
              {players.map((player) => (
                <li key={player.id}>
                  <Link
                    href={`/players/${player.id}`}
                    className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-[120ms] hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                  >
                    <PlayerAvatar
                      name={player.fullName}
                      photoUrl={avatarUrl(player.photoPath)}
                      size={40}
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-semibold">{player.fullName}</span>
                      <span className="truncate text-[13px] text-text-muted">
                        {player.nickname ? `"${player.nickname}"` : null}
                        {player.nickname && !player.claimed ? " · " : null}
                        {!player.claimed ? "Unclaimed" : null}
                      </span>
                    </span>
                    <BatchTag year={player.batchYear} className="hidden min-[380px]:inline-flex" />
                    {player.team && (
                      <TeamBadge
                        name={player.team.name}
                        shortName={player.team.shortName}
                        logoUrl={player.team.logoUrl}
                        color={player.team.color}
                        size={20}
                        className="shrink-0"
                      />
                    )}
                    <PositionChip position={player.position} />
                  </Link>
                </li>
              ))}
            </ul>
            {hasMore && (
              <Button asChild variant="outline" className="self-center">
                <Link href={hrefWith(search, { page: search.page + 1 })} scroll={false}>
                  Show more ({Math.min(PLAYERS_PAGE_SIZE, total - players.length)})
                </Link>
              </Button>
            )}
          </>
        )}
      </div>
    </>
  );
}
