"use client";

import { Loader2, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ReactNode } from "react";

import { BatchTag } from "@/components/shared/batch-tag";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { PositionChip } from "@/components/shared/position-chip";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApprovalItem } from "@/features/administration/approval-item";
import { REASON_MAX, reasonSchema } from "@/lib/validations/moderation";
import { APP_TIMEZONE } from "@/lib/validations/profile";

import { reviewClaim } from "./claim-actions";
import type { ReviewableClaim } from "./claim-queries";

// A pending claim in a review queue (appflow.md 3, 12; design.md 10.6 ApprovalItem): the profile
// (photo, name, batch, position) beside the claimant (login name, message, email for admins) →
// Approve / Reject with a reason the claimant sees. Used by the manage page's Claims tab and
// /admin.

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: APP_TIMEZONE,
});

function Side({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-md border border-border bg-background p-3">
      <p className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
        {heading}
      </p>
      {children}
    </div>
  );
}

export function ClaimReviewItem({
  claim,
  canReview = true,
}: {
  claim: ReviewableClaim;
  /** false in the /dev/design gallery */
  canReview?: boolean;
}) {
  const { person, claimant } = claim;
  const claimantName = claimant.name ?? "Unnamed account";
  const position = person.position ?? claim.claimPosition;

  return (
    <ApprovalItem
      label={`Claim for ${person.fullName} by ${claimantName}`}
      leading={<PlayerAvatar name={person.fullName} photoUrl={person.photoUrl} size={40} />}
      title={person.fullName}
      meta={
        <span>
          Claimed by <span className="font-medium text-text">{claimantName}</span> on{" "}
          <time dateTime={claim.createdAt}>{day.format(new Date(claim.createdAt))}</time>
        </span>
      }
      details={
        <div className="grid gap-2 sm:grid-cols-2">
          <Side heading="Profile">
            <div className="flex items-center gap-3">
              <PlayerAvatar name={person.fullName} photoUrl={person.photoUrl} size={56} />
              <div className="flex min-w-0 flex-col gap-1">
                {person.position ? (
                  <Link
                    href={`/players/${person.id}`}
                    className="truncate font-semibold hover:underline"
                  >
                    {person.fullName}
                  </Link>
                ) : (
                  <span className="truncate font-semibold">{person.fullName}</span>
                )}
                <span className="flex flex-wrap items-center gap-1.5">
                  <BatchTag year={person.batchYear} className="h-5 text-[13px]" />
                  {position && <PositionChip position={position} />}
                </span>
              </div>
            </div>
            {!person.position && claim.claimPosition && (
              <p className="text-[13px] text-text-muted">
                No football profile yet: approving creates one as {claim.claimPosition}.
              </p>
            )}
          </Side>
          <Side heading="Claimant">
            <div className="flex items-center gap-3">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-surface-raised">
                <UserRound aria-hidden className="size-6 text-text-muted" strokeWidth={1.75} />
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="truncate font-semibold">{claimantName}</span>
                {claimant.email && (
                  <span className="truncate text-[13px] text-text-muted">{claimant.email}</span>
                )}
                <span className="text-[13px] text-text-muted">Name from their sign-in</span>
              </div>
            </div>
            <p className="text-[15px] break-words">
              {claim.message ? (
                <>&ldquo;{claim.message}&rdquo;</>
              ) : (
                <span className="text-text-muted">No message.</span>
              )}
            </p>
          </Side>
        </div>
      }
      actions={
        <ClaimReviewButtons
          claimId={claim.id}
          personName={person.fullName}
          claimantName={claimantName}
          canReview={canReview}
        />
      }
    />
  );
}

function ClaimReviewButtons({
  claimId,
  personName,
  claimantName,
  canReview,
}: {
  claimId: string;
  personName: string;
  claimantName: string;
  canReview: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const [approving, startApprove] = useTransition();
  const [approveError, setApproveError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [rejecting, startReject] = useTransition();
  const busy = approving || rejecting || !canReview;

  function approve() {
    setApproveError(null);
    startApprove(async () => {
      const result = await reviewClaim(claimId, true, "");
      if (!result.ok) {
        setApproveError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function reject() {
    const check = reasonSchema.safeParse(reason);
    if (!check.success) {
      setRejectError(check.error.issues[0]!.message);
      return;
    }
    setRejectError(null);
    startReject(async () => {
      const result = await reviewClaim(claimId, false, check.data);
      if (!result.ok) {
        setRejectError(result.error);
        return;
      }
      setOpen(false);
      setReason("");
      router.refresh();
    });
  }

  function changeOpen(next: boolean) {
    if (rejecting) return;
    if (!next) {
      setReason("");
      setRejectError(null);
    }
    setOpen(next);
  }

  return (
    <>
      {approveError && (
        <p role="alert" className="w-full text-right text-[13px] text-loss">
          {approveError}
        </p>
      )}
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        disabled={busy}
        aria-label={`Reject the claim for ${personName}`}
      >
        Reject
      </Button>
      <Button onClick={approve} disabled={busy} aria-label={`Approve the claim for ${personName}`}>
        {approving && <Loader2 aria-hidden className="animate-spin" />}
        Approve
      </Button>

      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Reject this claim?</DialogTitle>
            <DialogDescription className="text-[15px]">
              {claimantName} won&apos;t be linked to {personName}. They see your reason and can
              claim again or create their own ID.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-reason`}>Reason</Label>
            <Textarea
              id={`${id}-reason`}
              value={reason}
              maxLength={REASON_MAX}
              onChange={(event) => setReason(event.target.value)}
              aria-invalid={!!rejectError}
              aria-describedby={`${id}-reason-hint`}
              className="min-h-24"
            />
            <p id={`${id}-reason-hint`} className="text-xs text-text-muted">
              Shown to the person who claimed, e.g. &quot;This is a different Rahim&quot;.
            </p>
          </div>
          {rejectError && (
            <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-[15px] text-loss">
              {rejectError}
            </p>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => changeOpen(false)} disabled={rejecting}>
              Cancel
            </Button>
            <Button
              onClick={reject}
              disabled={rejecting}
              className="bg-loss text-white hover:bg-loss/90"
            >
              {rejecting && <Loader2 aria-hidden className="animate-spin" />}
              Reject claim
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
