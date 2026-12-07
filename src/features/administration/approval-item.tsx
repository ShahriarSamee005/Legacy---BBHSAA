import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { BatchTag } from "@/components/shared/batch-tag";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { TeamBadge } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import { ReviewTeamButtons } from "@/features/teams/review-team-buttons";
import { cn } from "@/lib/utils";
import { APP_TIMEZONE } from "@/lib/validations/profile";

import type { AdminTeam } from "./queries";

// ApprovalItem (design.md 10.6): an admin queue row: what, who, an optional side-by-side
// comparison (claims, 2.6) and the actions. AdminTeamItem is the team version, used by the
// /admin queue (appflow.md 12) and /admin/teams.

type ApprovalItemProps = {
  /** Leading visual, e.g. the team badge with its colour bar. */
  leading: ReactNode;
  title: ReactNode;
  /** Small line(s) under the title: who asked, when. */
  meta?: ReactNode;
  /** A status chip next to the title. */
  status?: ReactNode;
  /** Side-by-side compare or extra details under the meta. */
  details?: ReactNode;
  /** Approve / Reject. */
  actions?: ReactNode;
  label: string;
  className?: string;
};

export function ApprovalItem({
  leading,
  title,
  meta,
  status,
  details,
  actions,
  label,
  className,
}: ApprovalItemProps) {
  return (
    <article
      aria-label={label}
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-border bg-surface p-4",
        className,
      )}
    >
      <div className="flex gap-3">
        {leading}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 truncate text-[17px] font-semibold">{title}</h3>
            {status && <span className="ml-auto">{status}</span>}
          </div>
          {meta && <div className="flex flex-col gap-1 text-[13px] text-text-muted">{meta}</div>}
        </div>
      </div>
      {details}
      {actions && <div className="flex flex-wrap justify-end gap-2">{actions}</div>}
    </article>
  );
}

const STATUS: Record<AdminTeam["status"], { label: string; className: string }> = {
  // light: a darker amber than --warning, which fell under 4.5:1 on the tint (step 5.5)
  pending: { label: "Pending", className: "bg-warning/15 text-[#93370d] dark:text-warning" },
  active: { label: "Active", className: "bg-success/15 text-success" },
  rejected: { label: "Rejected", className: "bg-loss/15 text-loss" },
  archived: { label: "Archived", className: "bg-surface-raised text-text-muted" },
};

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function TeamStatusChip({ status }: { status: AdminTeam["status"] }) {
  const chip = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-sm px-2 font-display text-[15px] leading-none font-bold tracking-[0.04em]",
        chip.className,
      )}
    >
      {chip.label}
    </span>
  );
}

export function AdminTeamItem({ team, className }: { team: AdminTeam; className?: string }) {
  const owner = team.owner;
  const ownerName = owner?.fullName ?? "Unknown owner";

  return (
    <ApprovalItem
      label={`${team.name}: ${STATUS[team.status].label}`}
      className={className}
      leading={
        <span className="flex shrink-0 gap-2">
          <TeamColorBar color={team.primaryColor} />
          <TeamBadge
            name={team.name}
            shortName={team.shortName}
            logoUrl={team.logoUrl}
            color={team.primaryColor}
            size={40}
          />
        </span>
      }
      title={
        <>
          {team.name}{" "}
          <span className="text-[13px] font-normal text-text-muted">{team.shortName}</span>
        </>
      }
      status={<TeamStatusChip status={team.status} />}
      meta={
        <>
          <span className="flex flex-wrap items-center gap-1.5">
            <span>{team.selfRegistered ? "Requested by" : "Created by an admin for"}</span>
            <PlayerAvatar name={ownerName} photoUrl={owner?.photoUrl ?? null} size={24} />
            {owner?.hasFootballId ? (
              <Link href={`/players/${owner.id}`} className="font-medium text-text hover:underline">
                {ownerName}
              </Link>
            ) : (
              <span className="font-medium text-text">{ownerName}</span>
            )}
            {owner && <BatchTag year={owner.batchYear} className="h-5 text-[13px]" />}
            {owner && !owner.claimed && <span>(unclaimed)</span>}
          </span>
          <span>
            {team.status === "pending" ? "Asked on " : "Created "}
            <time dateTime={team.createdAt}>{dateFormat.format(new Date(team.createdAt))}</time>
            {team.reviewedAt && team.status !== "pending" && team.selfRegistered && (
              <>
                {" · reviewed "}
                <time dateTime={team.reviewedAt}>
                  {dateFormat.format(new Date(team.reviewedAt))}
                </time>
              </>
            )}
          </span>
        </>
      }
      details={
        <>
          {team.jerseyUrl && (
            <Image
              src={team.jerseyUrl}
              alt={`${team.name} jersey`}
              width={96}
              height={96}
              // Storage files are served as they are, like every other remote image here: no
              // image host is configured in next.config.ts, so leaving this out crashes /admin
              unoptimized
              className="size-24 rounded-md border border-border object-cover"
            />
          )}
          {team.status === "rejected" && team.rejectReason && (
            <p className="text-[15px] text-text-muted">
              <span className="font-medium text-text">Reason:</span> {team.rejectReason}
            </p>
          )}
        </>
      }
      actions={
        team.status === "pending" ? (
          <ReviewTeamButtons teamId={team.id} teamName={team.name} />
        ) : undefined
      }
    />
  );
}
