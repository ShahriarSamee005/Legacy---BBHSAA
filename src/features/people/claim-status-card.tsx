"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { BatchTag } from "@/components/shared/batch-tag";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { TeamBadge } from "@/components/shared/team-badge";
import { Button } from "@/components/ui/button";
import type { ClaimStatus } from "@/lib/validations/claim";
import { APP_TIMEZONE } from "@/lib/validations/profile";
import { cn } from "@/lib/utils";

import { withdrawClaim } from "./claim-actions";
import type { MyClaim } from "./claim-queries";

// One claim as a status card (design.md 11.2): pending amber, approved green, rejected red with
// the reason, cancelled muted. Used on /me/claims and the onboarding wait screen (appflow.md 2).
// A pending claim can be withdrawn (cancel_my_claim, decided 2026-12-01).

const STATUS: Record<ClaimStatus, { label: string; className: string; border: string }> = {
  pending: {
    label: "Waiting for review",
    className: "bg-warning/15 text-warning",
    border: "border-warning/50",
  },
  approved: { label: "Approved", className: "bg-win/15 text-win", border: "border-win/50" },
  rejected: { label: "Rejected", className: "bg-loss/15 text-loss", border: "border-loss/50" },
  cancelled: {
    label: "Cancelled",
    className: "bg-surface-raised text-text-muted",
    border: "border-border",
  },
};

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: APP_TIMEZONE,
});

export function ClaimStatusCard({
  claim,
  canWithdraw = true,
}: {
  claim: MyClaim;
  /** false in the /dev/design gallery */
  canWithdraw?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const status = STATUS[claim.status];
  const person = claim.person;
  const name = person?.fullName ?? "A profile that's no longer listed";

  function withdraw() {
    setError(null);
    startTransition(async () => {
      const result = await withdrawClaim();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <article
      aria-label={`Claim for ${name}: ${status.label}`}
      className={cn("flex flex-col gap-3 rounded-lg border bg-surface p-4", status.border)}
    >
      <div className="flex items-center gap-3">
        <PlayerAvatar
          name={person?.fullName ?? "?"}
          photoUrl={person?.photoUrl ?? null}
          size={40}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold break-words">{name}</span>
          <span className="flex flex-wrap items-center gap-1.5 text-[13px] text-text-muted">
            {person && <BatchTag year={person.batchYear} className="h-5 text-[13px]" />}
            {person?.team && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <TeamBadge
                  name={person.team.name}
                  shortName={person.team.shortName}
                  logoUrl={person.team.logoUrl}
                  color={person.team.color}
                  size={20}
                />
                <span className="truncate">{person.team.name}</span>
              </span>
            )}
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

      <p className="text-[13px] text-text-muted">
        Asked on <time dateTime={claim.createdAt}>{day.format(new Date(claim.createdAt))}</time>
        {claim.reviewedAt && claim.status !== "pending" && claim.status !== "cancelled" && (
          <>
            {" · reviewed "}
            <time dateTime={claim.reviewedAt}>{day.format(new Date(claim.reviewedAt))}</time>
          </>
        )}
      </p>

      {claim.message && (
        <p className="text-[15px] break-words">
          <span className="text-text-muted">Your message:</span> {claim.message}
        </p>
      )}

      {claim.status === "pending" && (
        <p className="text-[15px] text-text-muted">
          {person?.team
            ? `${person.team.name}'s captain or owner, or an admin, will check it.`
            : "An admin will check it."}{" "}
          You can keep browsing the app meanwhile.
        </p>
      )}
      {claim.status === "approved" && person && (
        <p className="text-[15px]">
          This profile is yours now.{" "}
          <Link href={`/players/${person.id}`} className="font-medium text-primary hover:underline">
            View my profile
          </Link>
        </p>
      )}
      {claim.status === "rejected" && claim.rejectReason && (
        <p className="text-[15px] break-words">
          <span className="font-medium">Reason:</span> {claim.rejectReason}
        </p>
      )}

      {claim.status === "pending" && canWithdraw && (
        <div>
          <Button variant="outline" disabled={pending} onClick={withdraw}>
            {pending && <Loader2 aria-hidden className="animate-spin" />}
            Withdraw claim
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-[15px] text-loss">
          {error}
        </p>
      )}
    </article>
  );
}
