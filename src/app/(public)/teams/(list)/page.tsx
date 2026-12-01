import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listActiveTeams } from "@/features/teams/queries";
import { TeamTile } from "@/features/teams/team-tile";

export const metadata: Metadata = {
  title: "Teams · Legacy",
};

// /teams (design.md 11.1, appflow.md 1): all active teams, search by name in the URL (?q=).
export default async function TeamsPage({ searchParams }: PageProps<"/teams">) {
  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 60) || undefined;
  const teams = await listActiveTeams({ q });

  return (
    <>
      <PageHeader
        title="Teams"
        subtitle={q ? undefined : `${teams.length} ${teams.length === 1 ? "team" : "teams"}`}
      />
      <div className="page-container flex flex-col gap-5 pb-10">
        <form action="/teams" className="flex gap-2" role="search">
          <label htmlFor="q" className="sr-only">
            Search teams by name
          </label>
          <Input
            id="q"
            name="q"
            type="search"
            placeholder="Search by name"
            defaultValue={q ?? ""}
          />
          <Button type="submit">Search</Button>
        </form>

        {q && (
          <p className="-mt-2 text-[15px] text-text-muted">
            {teams.length} {teams.length === 1 ? "team matches" : "teams match"} &ldquo;{q}&rdquo; ·{" "}
            <Link href="/teams" className="text-primary hover:underline">
              Clear
            </Link>
          </p>
        )}

        {teams.length === 0 ? (
          q ? (
            <EmptyState
              message="No teams match this search."
              action={{ label: "See all teams", href: "/teams" }}
            />
          ) : (
            <EmptyState
              message="No teams yet."
              action={{ label: "Register a team", href: "/teams/register" }}
            />
          )
        ) : (
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {teams.map((team) => (
              <li key={team.id} className="flex">
                <TeamTile
                  id={team.id}
                  name={team.name}
                  shortName={team.shortName}
                  logoUrl={team.logoUrl}
                  color={team.color}
                  ownerName={team.owner?.fullName ?? null}
                  squadCount={team.squadCount}
                  className="w-full"
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
