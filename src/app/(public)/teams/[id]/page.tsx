import { Settings2 } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { TeamBadge } from "@/components/shared/team-badge";
import { Button } from "@/components/ui/button";
import { canManageTeam, getTeam, type PersonLink } from "@/features/teams/queries";
import { SquadList } from "@/features/teams/squad-list";
import { NAVY_OUTLINE, needsOutlineOnNavy } from "@/lib/utilities/color";
import { cn } from "@/lib/utils";

// Team page (appflow.md 10, design.md 11.1, prd.md T9). Active teams only (plan.md 2.4).
// The Record section is an empty state until matches exist (Phase 3/4); Manage leads to
// /teams/[id]/manage, built in 2.5.
const loadTeam = cache(getTeam);

export async function generateMetadata({ params }: PageProps<"/teams/[id]">): Promise<Metadata> {
  const team = await loadTeam((await params).id);
  return { title: team ? `${team.name} · Legacy` : "Team not found · Legacy" };
}

function PersonLine({
  label,
  person,
  basePath,
}: {
  label: string;
  person: PersonLink | null;
  basePath: "/owners" | "/players";
}) {
  return (
    <div className="flex min-w-0 gap-2 text-[15px]">
      <dt className="shrink-0 text-text-muted">{label}</dt>
      <dd className="min-w-0 truncate">
        {person ? (
          <Link
            href={`${basePath}/${person.id}`}
            className="font-semibold text-primary hover:underline"
          >
            {person.fullName}
          </Link>
        ) : (
          <span className="text-text-muted">Not set</span>
        )}
      </dd>
    </div>
  );
}

export default async function TeamPage({ params }: PageProps<"/teams/[id]">) {
  const { id } = await params;
  // independent reads run together (teckstack.md 11 "Function region")
  const [team, canManage] = await Promise.all([loadTeam(id), canManageTeam(id)]);
  if (!team) notFound();
  const outline = needsOutlineOnNavy(team.color);

  return (
    <div className="flex flex-col gap-8 pb-10">
      <header className="relative border-b border-border bg-surface">
        {/* Team colour accent (design.md 3.4); a colour too dark for navy gets the light outline */}
        <div
          aria-hidden
          data-outline={outline || undefined}
          className={cn(
            "h-1 w-full",
            outline && "dark:shadow-[inset_0_-1px_0_var(--team-outline)]",
          )}
          style={{ backgroundColor: team.color, ["--team-outline" as string]: NAVY_OUTLINE }}
        />
        <div className="page-container flex flex-col gap-5 py-6 sm:flex-row sm:items-center sm:py-8">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <TeamBadge
              name={team.name}
              shortName={team.shortName}
              logoUrl={team.logoUrl}
              color={team.color}
              size={64}
            />
            <div className="flex min-w-0 flex-col gap-2">
              <h1 className="font-display text-[28px] leading-8 font-bold text-balance break-words sm:text-[32px] sm:leading-9">
                {team.name}
              </h1>
              <dl className="flex flex-col gap-1">
                <PersonLine label="Owner" person={team.owner} basePath="/owners" />
                <PersonLine label="Captain" person={team.captain} basePath="/players" />
              </dl>
            </div>
          </div>
          <div className="flex items-center gap-4 sm:flex-col sm:items-end">
            {team.jerseyUrl && (
              <Image
                src={team.jerseyUrl}
                alt={`${team.name} jersey`}
                width={96}
                height={96}
                unoptimized
                className="size-24 shrink-0 rounded-md border border-border bg-surface-raised object-contain"
              />
            )}
            {canManage && (
              <Button asChild variant="outline">
                {/* The manage page arrives in 2.5: don't preload it until then */}
                <Link href={`/teams/${team.id}/manage`} prefetch={false}>
                  <Settings2 aria-hidden strokeWidth={1.75} />
                  Manage
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <section aria-labelledby="squad" className="page-container flex flex-col gap-4">
        <h2 id="squad" className="text-lg font-semibold">
          Squad <span className="font-normal text-text-muted">({team.squad.length})</span>
        </h2>
        {team.squad.length === 0 ? (
          <EmptyState message="No players in the squad yet." />
        ) : (
          <SquadList
            team={{
              name: team.name,
              shortName: team.shortName,
              logoUrl: team.logoUrl,
              color: team.color,
            }}
            members={team.squad}
            captainId={team.captain?.id ?? null}
          />
        )}
      </section>

      <section aria-labelledby="record" className="page-container flex flex-col gap-4">
        <h2 id="record" className="text-lg font-semibold">
          Record
        </h2>
        <EmptyState message="No matches yet. Wins, draws, losses and recent results show here once this team plays." />
      </section>
    </div>
  );
}
