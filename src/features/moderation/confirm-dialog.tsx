"use client";

import { Loader2 } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { REASON_MAX, reasonSchema } from "@/lib/validations/moderation";

import type { ModerationResult } from "./actions";

// ConfirmDialog (design.md 10.6, appflow.md 13b): lists exactly what will happen, needs a
// reason, and for delete a typed confirmation word. Destructive actions use a --loss button.

export type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** What will happen, one line each. */
  consequences: ReactNode[];
  confirmLabel: string;
  destructive?: boolean;
  /** The word to type before the confirm button works (design.md 10.6: delete). */
  confirmWord?: string;
  onConfirm: (reason: string, typed: string) => Promise<ModerationResult>;
  /** Called after a successful action, before the dialog closes. */
  onDone?: () => void;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  consequences,
  confirmLabel,
  destructive = false,
  confirmWord,
  onConfirm,
  onDone,
}: ConfirmDialogProps) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const wordOk = !confirmWord || typed.trim() === confirmWord;

  function change(next: boolean) {
    if (busy) return;
    if (!next) {
      setReason("");
      setTyped("");
      setError(null);
    }
    onOpenChange(next);
  }

  async function confirm() {
    const check = reasonSchema.safeParse(reason);
    if (!check.success) {
      setError(check.error.issues[0]!.message);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await onConfirm(check.data, typed);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onDone?.();
    setReason("");
    setTyped("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          <DialogDescription className="text-[15px]">What will happen:</DialogDescription>
        </DialogHeader>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px]">
          {consequences.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ul>

        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-reason`}>Reason</Label>
          <Textarea
            id={`${id}-reason`}
            value={reason}
            maxLength={REASON_MAX}
            onChange={(event) => setReason(event.target.value)}
            aria-describedby={`${id}-reason-hint`}
            className="min-h-24"
          />
          <p id={`${id}-reason-hint`} className="text-xs text-text-muted">
            Kept in the audit log. Only admins see it; the player never does.
          </p>
        </div>

        {confirmWord && (
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-word`}>Type {confirmWord} to confirm</Label>
            <Input
              id={`${id}-word`}
              value={typed}
              autoComplete="off"
              autoCapitalize="characters"
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-[15px] text-loss">
            {error}
          </p>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => change(false)} disabled={busy}>
            Cancel
          </Button>
          <Button
            onClick={confirm}
            disabled={busy || !wordOk}
            className={cn(destructive && "bg-loss text-white hover:bg-loss/90")}
          >
            {busy && <Loader2 aria-hidden className="animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
