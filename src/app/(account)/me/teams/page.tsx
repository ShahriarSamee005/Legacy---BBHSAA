import { Crown, Settings2, Shield } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { TeamBadge } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import { Button } from "@/components/ui/button";
import { getSignedInAccount } from "@/features/authentication/current-account";
import { getMyPersonId } from "@/features/people/queries";
import { getMyTeams, type MyTeam } from "@/features/teams/queries";

export const metadata: Metadata = {
  title: "My teams · Legacy",
};

// /me/teams (appflow.md 1): teams I own (pending ones too) or captain, each a shortcut to its
// manage page. Registering another team starts here as well.
export default async function MyTeamsPage() {
  // independent reads run together (teckstack.md 11 "Function region")
  const [account, personId, teams] = await Promise.all([
    getSignedInAccount(),
    getMyPersonId(),
    getMyTeams(),
  ]);
  if (!account) redirect("/login");
  if (!personId) redirect("/onboarding");

  return (
    <>
      <PageHeader
        title="My teams"
        subtitle="Teams you own or captain."
        actions={
          <Button asChild variant="outline">
            <Link href="/teams/register">
              <Shield aria-hidden strokeWidth={1.75} />
              Register a team
            </Link>
          </Button>
        }
      />
      <div className="page-container flex max-w-2xl flex-col gap-3 pb-10">
        {teams.length === 0 ? (
          <EmptyState
            message="You don't own or captain a team yet. Register one, or ask your team's owner to make you captain."
            action={{ label: "Register a team", href: "/teams/register" }}
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {teams.map((team) => (
              <li key={team.id}>
                <MyTeamRow team={team} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function roles(team: MyTeam) {
  if (team.isOwner && team.isCaptain) return "Owner · Captain";
  return team.isOwner ? "Owner" : "Captain";
}

function MyTeamRow({ team }: { team: MyTeam }) {
  const pending = team.status === "pending";
  return (
    <Link
      href={`/teams/${team.id}/manage`}
      className="flex overflow-hidden rounded-lg border border-border bg-surface transition-colors duration-[120ms] hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <TeamColorBar color={team.color} className="rounded-none" />
      <span className="flex min-w-0 flex-1 items-center gap-3 p-4">
        <TeamBadge
          name={team.name}
          shortName={team.shortName}
          logoUrl={team.logoUrl}
          color={team.color}
          size={40}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-semibold">{team.name}</span>
          <span className="flex items-center gap-1 text-[13px] text-text-muted">
            {team.isCaptain && <Crown aria-hidden className="size-3.5 text-amber-500" />}
            {roles(team)}
            {pending
              ? null
              : ` · ${team.squadCount} ${team.squadCount === 1 ? "player" : "players"}`}
          </span>
        </span>
        {pending && (
          <span className="shrink-0 rounded-sm bg-warning/15 px-2 py-0.5 text-[13px] font-semibold text-warning">
            Pending
          </span>
        )}
        <span className="flex shrink-0 items-center gap-1 text-[15px] font-medium text-primary">
          <Settings2 aria-hidden className="size-4" strokeWidth={1.75} />
          <span className="hidden min-[380px]:inline">Manage</span>
        </span>
      </span>
    </Link>
  );
}
