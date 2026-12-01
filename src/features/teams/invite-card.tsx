"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { TeamBadge } from "@/components/shared/team-badge";
import { Button } from "@/components/ui/button";
import type { InviteStatus, MyInvite } from "@/features/teams/queries";
import { cn } from "@/lib/utils";

import { respondInvite } from "./squad-actions";

// One invite on /me/invites (design.md 11.2: status cards): pending (amber) with Accept and
// Decline; accepted (green); declined and cancelled (muted). Accepting joins the squad and
// cancels the player's other pending invites (appflow.md 6a).

const STATUS: Record<InviteStatus, { label: string; className: string }> = {
  pending: { label: "Waiting for you", className: "bg-warning/15 text-warning" },
  accepted: { label: "Accepted", className: "bg-win/15 text-win" },
  declined: { label: "Declined", className: "bg-surface-raised text-text-muted" },
  cancelled: { label: "Cancelled", className: "bg-surface-raised text-text-muted" },
};

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});

export function InviteCard({ invite }: { invite: MyInvite }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState<"accept" | "decline" | null>(null);
  const [pending, startTransition] = useTransition();
  const status = STATUS[invite.status];
  const teamName = invite.team?.name ?? "A team that's no longer listed";

  function respond(accept: boolean) {
    setChoice(accept ? "accept" : "decline");
    setError(null);
    startTransition(async () => {
      const result = await respondInvite(invite.id, accept);
      if (!result.ok) {
        setError(result.error);
        setChoice(null);
        return;
      }
      router.refresh();
    });
  }

  return (
    <article
      aria-label={`Invite from ${teamName}`}
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-surface p-4",
        invite.status === "pending" ? "border-warning/50" : "border-border",
      )}
    >
      <div className="flex items-center gap-3">
        {invite.team ? (
          <TeamBadge
            name={invite.team.name}
            shortName={invite.team.shortName}
            logoUrl={invite.team.logoUrl}
            color={invite.team.color}
            size={40}
          />
        ) : (
          <span aria-hidden className="size-10 shrink-0 rounded-md bg-surface-raised" />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {invite.team ? (
            <Link
              href={`/teams/${invite.team.id}`}
              className="truncate font-semibold hover:underline"
            >
              {invite.team.name}
            </Link>
          ) : (
            <span className="truncate font-semibold text-text-muted">{teamName}</span>
          )}
          <span className="text-[13px] text-text-muted">
            Invited {day.format(new Date(invite.createdAt))}
          </span>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-sm px-2 py-0.5 text-[13px] font-semibold",
            status.className,
          )}
        >
          {status.label}
        </span>
      </div>

      {invite.status === "pending" && (
        <>
          <p className="text-[15px] text-text-muted">
            Accepting puts you in their squad and cancels your other invites.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={pending} onClick={() => respond(true)}>
              {pending && choice === "accept" && <Loader2 aria-hidden className="animate-spin" />}
              Accept
            </Button>
            <Button variant="outline" disabled={pending} onClick={() => respond(false)}>
              {pending && choice === "decline" && <Loader2 aria-hidden className="animate-spin" />}
              Decline
            </Button>
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-[15px] text-loss">
          {error}
        </p>
      )}
    </article>
  );
}
