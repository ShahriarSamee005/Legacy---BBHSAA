"use client";

import { Loader2 } from "lucide-react";
import { useId, useState } from "react";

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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import {
  REPORT_NOTE_MAX,
  REPORT_REASON_LABELS,
  REPORT_REASONS,
  type ReportReason,
} from "@/lib/validations/moderation";

import type { ModerationResult } from "./actions";

// ReportProfileDialog (design.md 10.6, appflow.md 13a; step 5.1): a reason, an optional note,
// Send report; then "Thanks, an admin will review this." with Done.

export type ReportProfileDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  personName: string;
  onSubmit: (reason: ReportReason, note: string) => Promise<ModerationResult>;
  /** Called when the dialog closes after a report went through. */
  onReported?: () => void;
  /** Start on the thank-you screen (for /dev/design). */
  initialSent?: boolean;
};

export function ReportProfileDialog({
  open,
  onOpenChange,
  personName,
  onSubmit,
  onReported,
  initialSent = false,
}: ReportProfileDialogProps) {
  const id = useId();
  const [reason, setReason] = useState<ReportReason | "">("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(initialSent);

  function change(next: boolean) {
    if (busy) return;
    if (!next) {
      if (sent && !initialSent) onReported?.();
      setReason("");
      setNote("");
      setError(null);
      setSent(initialSent);
    }
    onOpenChange(next);
  }

  async function send() {
    if (!reason) {
      setError("Pick a reason.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await onSubmit(reason, note);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSent(true);
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        {sent ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold">Report sent</DialogTitle>
              <DialogDescription className="text-[15px]">
                Thanks, an admin will review this.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={() => change(false)}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold">
                Report {personName}&apos;s profile
              </DialogTitle>
              <DialogDescription className="text-[15px]">
                Only admins see reports. {personName} won&apos;t know who sent it.
              </DialogDescription>
            </DialogHeader>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">What&apos;s wrong?</legend>
              <RadioGroup
                value={reason}
                onValueChange={(value) => {
                  setReason(value as ReportReason);
                  setError(null);
                }}
                className="gap-1"
              >
                {REPORT_REASONS.map((value) => (
                  <Label
                    key={value}
                    htmlFor={`${id}-${value}`}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-border px-3 text-[15px] font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/10"
                  >
                    <RadioGroupItem id={`${id}-${value}`} value={value} />
                    {REPORT_REASON_LABELS[value]}
                  </Label>
                ))}
              </RadioGroup>
            </fieldset>

            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-note`}>Note (optional)</Label>
              <Textarea
                id={`${id}-note`}
                value={note}
                maxLength={REPORT_NOTE_MAX}
                onChange={(event) => setNote(event.target.value)}
                aria-describedby={`${id}-note-count`}
                className="min-h-24"
              />
              <p
                id={`${id}-note-count`}
                className="text-right text-xs text-text-muted tabular-nums"
              >
                {note.length} / {REPORT_NOTE_MAX}
              </p>
            </div>

            {error && (
              <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-[15px] text-loss">
                {error}
              </p>
            )}

            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => change(false)} disabled={busy}>
                Cancel
              </Button>
              <Button onClick={send} disabled={busy}>
                {busy && <Loader2 aria-hidden className="animate-spin" />}
                Send report
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
