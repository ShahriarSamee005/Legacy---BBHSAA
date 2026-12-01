import { ArrowLeft, Crown, Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache, type ReactNode } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { TeamBadge } from "@/components/shared/team-badge";
import { getSignedInAccount } from "@/features/authentication/current-account";
import { getReviewableClaims, type ReviewableClaim } from "@/features/people/claim-queries";
import { ClaimReviewItem } from "@/features/people/claim-review-item";
import { avatarUrl } from "@/features/people/queries";
import { AddPlayerSheet } from "@/features/teams/add-player-sheet";
import { InvitePlayerSheet } from "@/features/teams/invite-player-sheet";
import { PendingInvites } from "@/features/teams/pending-invites";
import { getManageTeam, type ManageTeam } from "@/features/teams/queries";
import { SquadManager } from "@/features/teams/squad-manager";
import { TeamDetailsForm } from "@/features/teams/team-details-form";
import { cn } from "@/lib/utils";

// /teams/[id]/manage (appflow.md 3, 5, 6; design.md 11.3): tabs Squad · Invites · Claims · Team
// (Team: owner and admin only). Claims lists pending claims on the team's current players (2.6).
// Owner, captain or admin; everyone else gets a 404 (no loading.tsx here, so the 404 status stays
// real). A pending team opens on the Team tab; its squad, invites and claims wait for approval
// (plan.md 2.5 decision).
const loadTeam = cache(getManageTeam);

type Tab = "squad" | "invites" | "claims" | "team";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({
  params,
}: PageProps<"/teams/[id]/manage">): Promise<Metadata> {
  const team = await loadTeam((await params).id);
  return {
    title: team ? `Manage ${team.name} · Legacy` : "Team not found · Legacy",
    robots: { index: false, follow: false },
  };
}

function TabLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={cn(
        "-mb-px flex min-h-11 items-center border-b-2 px-3 text-[15px] font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        active
          ? "border-primary text-primary"
          : "border-transparent text-text-muted hover:text-text",
      )}
    >
      {children}
    </Link>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-md border border-border bg-surface px-4 py-3 text-[15px] text-text-muted">
      <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

const WAITING_FOR_APPROVAL =
  "Players and invites open once an admin approves the team. Until then you can edit the team details.";

export default async function ManageTeamPage({
  params,
  searchParams,
}: PageProps<"/teams/[id]/manage">) {
  const { id } = await params;
  // independent reads run together (teckstack.md 11 "Function region"). The claims queue waits
  // for the (cached) account, since visitors may not call it, but still runs beside the team read;
  // it's empty for anyone who can't review this team's claims.
  const [account, team, reviewable] = await Promise.all([
    getSignedInAccount(),
    loadTeam(id),
    getSignedInAccount().then((signedIn) =>
      signedIn && UUID.test(id) ? getReviewableClaims(id) : [],
    ),
  ]);
  if (!account) redirect("/login");
  if (!team) notFound();

  const canEditDetails = team.role.isOwner || team.role.isAdmin;
  const pending = team.status === "pending";
  const requested = (await searchParams).tab;
  const tabs: Tab[] = canEditDetails
    ? ["squad", "invites", "claims", "team"]
    : ["squad", "invites", "claims"];
  const tab: Tab =
    typeof requested === "string" && (tabs as string[]).includes(requested)
      ? (requested as Tab)
      : pending && canEditDetails
        ? "team"
        : "squad";
  const base = `/teams/${team.id}/manage`;
  const claims = pending ? [] : reviewable;
  const labels: Record<Tab, string> = {
    squad: `Squad (${team.squad.length})`,
    invites: team.invites.length ? `Invites (${team.invites.length})` : "Invites",
    claims: claims.length ? `Claims (${claims.length})` : "Claims",
    team: "Team",
  };

  return (
    <div className="flex flex-col gap-6 pb-10">
      <header className="page-container flex flex-col gap-4 pt-6 sm:pt-8">
        {pending ? (
          <Link
            href="/me/teams"
            className="flex items-center gap-1 self-start text-[15px] text-primary hover:underline"
          >
            <ArrowLeft aria-hidden className="size-4" /> My teams
          </Link>
        ) : (
          <Link
            href={`/teams/${team.id}`}
            className="flex items-center gap-1 self-start text-[15px] text-primary hover:underline"
          >
            <ArrowLeft aria-hidden className="size-4" /> Team page
          </Link>
        )}
        <div className="flex items-center gap-4">
          <TeamBadge
            name={team.name}
            shortName={team.shortName}
            logoUrl={team.logoUrl}
            color={team.color}
            size={64}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="font-display text-[28px] leading-8 font-bold text-balance break-words sm:text-[32px] sm:leading-9">
              {team.name}
            </h1>
            <p className="flex flex-wrap items-center gap-2 text-[15px] text-text-muted">
              {pending && (
                <span className="rounded-sm bg-warning/15 px-2 py-0.5 text-[13px] font-semibold text-warning">
                  Pending approval
                </span>
              )}
              <span>{roleLine(team)}</span>
            </p>
          </div>
        </div>
      </header>

      <nav aria-label="Manage team" className="page-container">
        <ul className="flex gap-1 overflow-x-auto border-b border-border">
          {tabs.map((name) => (
            <li key={name}>
              <TabLink href={`${base}?tab=${name}`} active={tab === name}>
                {labels[name]}
              </TabLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="page-container flex flex-col gap-5">
        {tab === "squad" && <SquadTab team={team} />}
        {tab === "invites" && <InvitesTab team={team} />}
        {tab === "claims" && <ClaimsTab team={team} claims={claims} />}
        {tab === "team" && canEditDetails && (
          <div className="max-w-xl">
            <TeamDetailsForm
              teamId={team.id}
              defaultValues={{
                name: team.name,
                shortName: team.shortName,
                primaryColor: team.color,
              }}
              currentLogoUrl={team.logoUrl}
              currentJerseyUrl={team.jerseyUrl}
              pending={pending}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function roleLine(team: ManageTeam): string {
  if (team.role.isOwner && team.role.isCaptain) return "You're the owner and captain";
  if (team.role.isOwner) return "You're the owner";
  if (team.role.isCaptain) return "You're the captain";
  return "Admin";
}

const teamForCards = (team: ManageTeam) => ({
  name: team.name,
  shortName: team.shortName,
  logoUrl: team.logoUrl,
  color: team.color,
});

function SquadTab({ team }: { team: ManageTeam }) {
  if (team.status === "pending") return <Note>{WAITING_FOR_APPROVAL}</Note>;

  const canAppointCaptain = team.role.isOwner || team.role.isAdmin;
  const missingNumbers = team.squad.filter((member) => member.jerseyNumber === null).length;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <InvitePlayerSheet teamId={team.id} />
        <AddPlayerSheet teamId={team.id} team={teamForCards(team)} />
      </div>

      {canAppointCaptain && team.squad.length > 0 && !team.captain && (
        <p className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-[15px]">
          <Crown aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
          <span>
            <strong>No captain yet.</strong> Pick one from the squad: open a player&apos;s menu and
            choose <strong>Make captain</strong>.
          </span>
        </p>
      )}
      {missingNumbers > 0 && (
        <p className="text-[15px] text-text-muted">
          {missingNumbers === 1
            ? "1 player needs a jersey number"
            : `${missingNumbers} players need jersey numbers`}{" "}
          before match day.
        </p>
      )}

      {team.squad.length === 0 ? (
        <EmptyState message="No players yet. Invite players who have signed up, or add those who aren't on the app." />
      ) : (
        <SquadManager
          teamId={team.id}
          team={teamForCards(team)}
          captainId={team.captain?.id ?? null}
          canAppointCaptain={canAppointCaptain}
          members={team.squad.map((member) => ({
            ...member,
            photoUrl: avatarUrl(member.photoPath),
            cardPhotoUrl: avatarUrl(member.cardCutoutPath ?? member.photoPath),
          }))}
        />
      )}
    </>
  );
}

function InvitesTab({ team }: { team: ManageTeam }) {
  if (team.status === "pending") return <Note>{WAITING_FOR_APPROVAL}</Note>;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <InvitePlayerSheet teamId={team.id} />
      </div>
      {team.invites.length === 0 ? (
        <EmptyState message="No pending invites. Invited players show here until they answer." />
      ) : (
        <PendingInvites
          teamId={team.id}
          invites={team.invites.map((invite) => ({
            ...invite,
            person: { ...invite.person, photoUrl: avatarUrl(invite.person.photoPath) },
          }))}
        />
      )}
    </>
  );
}

function ClaimsTab({ team, claims }: { team: ManageTeam; claims: ReviewableClaim[] }) {
  if (team.status === "pending") return <Note>{WAITING_FOR_APPROVAL}</Note>;
  return (
    <>
      <p className="text-[15px] text-text-muted">
        People who signed up and say they&apos;re one of your players who isn&apos;t on the app yet.
        Approving links the profile, with its stats and squad place, to their account.
      </p>
      {claims.length === 0 ? (
        <EmptyState message="No claims waiting. When someone claims a player in your squad, it shows here." />
      ) : (
        <ul className="flex flex-col gap-3">
          {claims.map((claim) => (
            <li key={claim.id}>
              <ClaimReviewItem claim={claim} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
