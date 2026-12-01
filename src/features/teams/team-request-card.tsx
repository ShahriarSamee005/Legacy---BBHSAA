import Link from "next/link";

import { TeamBadge } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import { cn } from "@/lib/utils";

import type { TeamRequest } from "./queries";

// One of the caller's registration requests (appflow.md 4a): pending shows "Pending", rejected
// shows the admin's reason, approved is active. Used on /teams/register. Pending and approved
// teams link to the manage page (step 2.5: a pending team's details can be edited there).
const STATUS: Record<TeamRequest["status"], { label: string; className: string; note: string }> = {
  pending: {
    label: "Pending",
    className: "bg-warning/15 text-warning",
    note: "An admin will review this.",
  },
  active: { label: "Approved", className: "bg-success/15 text-success", note: "You're the owner." },
  rejected: { label: "Rejected", className: "bg-loss/15 text-loss", note: "" },
  archived: { label: "Archived", className: "bg-surface-raised text-text-muted", note: "" },
};

type TeamRequestCardProps = {
  request: TeamRequest;
  logoUrl: string | null;
  /** Just submitted: a short confirmation above the card (design.md 11.3). */
  highlight?: boolean;
  className?: string;
};

export function TeamRequestCard({ request, logoUrl, highlight, className }: TeamRequestCardProps) {
  const status = STATUS[request.status];
  return (
    <article
      aria-label={`${request.name}: ${status.label}`}
      className={cn(
        "flex gap-3 rounded-lg border border-border bg-surface p-4",
        highlight && "border-primary",
        className,
      )}
    >
      <TeamColorBar color={request.primaryColor} />
      <TeamBadge
        name={request.name}
        shortName={request.shortName}
        logoUrl={logoUrl}
        color={request.primaryColor}
        size={40}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate font-semibold">{request.name}</h3>
          <span className="text-[13px] text-text-muted">{request.shortName}</span>
          <span
            className={cn(
              "ml-auto inline-flex h-6 items-center rounded-sm px-2 font-display text-[15px] leading-none font-bold tracking-[0.04em]",
              status.className,
            )}
          >
            {status.label}
          </span>
        </div>
        {request.status === "rejected" && request.rejectReason ? (
          <p className="text-[15px] text-text-muted">
            <span className="font-medium text-text">Reason:</span> {request.rejectReason}
          </p>
        ) : (
          status.note && <p className="text-[15px] text-text-muted">{status.note}</p>
        )}
        {(request.status === "pending" || request.status === "active") && (
          <Link
            href={`/teams/${request.id}/manage`}
            className="self-start text-[15px] font-medium text-primary hover:underline"
          >
            {request.status === "pending" ? "Edit team" : "Manage team"}
          </Link>
        )}
      </div>
    </article>
  );
}
