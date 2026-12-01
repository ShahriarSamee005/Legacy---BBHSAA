"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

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
import { REASON_MAX, reasonSchema } from "@/lib/validations/moderation";

import { reviewTeam } from "./actions";

// Approve / Reject on a pending team (appflow.md 12, 4a; schema.md 6 review_team). Reject needs a
// reason of 3–500 characters, which the requester sees on /teams/register.

export function ReviewTeamButtons({ teamId, teamName }: { teamId: string; teamName: string }) {
  const router = useRouter();
  const id = useId();
  const [approving, startApprove] = useTransition();
  const [approveError, setApproveError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [rejecting, startReject] = useTransition();
  const busy = approving || rejecting;

  function approve() {
    setApproveError(null);
    startApprove(async () => {
      const result = await reviewTeam(teamId, true, "");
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
      const result = await reviewTeam(teamId, false, check.data);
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
        aria-label={`Reject ${teamName}`}
      >
        Reject
      </Button>
      <Button onClick={approve} disabled={busy} aria-label={`Approve ${teamName}`}>
        {approving && <Loader2 aria-hidden className="animate-spin" />}
        Approve
      </Button>

      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Reject {teamName}?</DialogTitle>
            <DialogDescription className="text-[15px]">
              The team won&apos;t be created. The person who asked sees your reason and can register
              again.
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
              Shown to the person who asked, e.g. &quot;Not an alumni team&quot;.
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
              Reject team
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
