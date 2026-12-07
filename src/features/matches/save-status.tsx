"use client";

import { AlertTriangle, Check, CloudOff, Loader2, RotateCcw } from "lucide-react";
import { useShallow } from "zustand/react/shallow";

import { cn } from "@/lib/utils";

import { retryAll, sendNowTapped, useConsoleSync } from "./offline/console-sync";
import { saveState, type SaveState } from "./offline/operations";

// SaveStatus (design.md 10.6; teckstack.md 6.2; step 3.5), fixed in the console header:
// Saving… · Saved ✓ · Pending sync (amber, the count of queued writes; tap to try now) ·
// Failed — Retry (red; tap to send the failed writes again). OfflineBar is the thin amber bar
// at the top while the phone is offline (design.md 11.5).

const PILL =
  "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function SaveStatus({
  state,
  onRetry,
  onSendNow,
}: {
  state: SaveState;
  onRetry?: () => void;
  onSendNow?: () => void;
}) {
  return (
    <span aria-live="polite" className="contents">
      {state.kind === "saved" && (
        <span className={cn(PILL, "px-2 text-success")}>
          Saved
          <Check aria-hidden className="size-4" />
          <span className="sr-only">: everything is on the server</span>
        </span>
      )}
      {state.kind === "saving" && (
        <span className={cn(PILL, "px-2 text-text-muted")}>
          <Loader2 aria-hidden className="size-4 animate-spin" />
          Saving…
        </span>
      )}
      {state.kind === "pending" && (
        <button
          type="button"
          onClick={onSendNow}
          aria-label={`Pending sync: ${state.count} waiting on this phone. Try sending now`}
          className={cn(PILL, "border border-warning/50 bg-warning/10 text-warning")}
        >
          <CloudOff aria-hidden className="size-4" />
          Pending sync
          <span className="rounded-full bg-warning px-1.5 text-[12px] leading-5 text-background tabular-nums">
            {state.count}
          </span>
        </button>
      )}
      {state.kind === "failed" && (
        <button
          type="button"
          onClick={onRetry}
          aria-label={`Failed: ${state.count} not saved. Retry`}
          className={cn(PILL, "border border-loss/50 bg-loss/10 text-loss")}
        >
          <RotateCcw aria-hidden className="size-4" />
          Failed — Retry
        </button>
      )}
    </span>
  );
}

/** The header's save status for this match, from the console's sync state. */
export function ConsoleSaveStatus({ matchId }: { matchId: string }) {
  const state = useConsoleSync(
    useShallow((sync) =>
      saveState({
        entries: sync.entries.filter((entry) => entry.matchId === matchId),
        sending: sync.sendingKey !== null,
        directSaving: sync.directSaving > 0,
        directFailed: sync.directRetry !== null,
      }),
    ),
  );
  return <SaveStatus state={state} onRetry={() => void retryAll()} onSendNow={sendNowTapped} />;
}

export function OfflineBar({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-warning px-3 py-1 text-center text-[13px] font-semibold text-background"
    >
      <AlertTriangle aria-hidden className="size-4 shrink-0" />
      Offline. Events wait on this phone and send when you&apos;re back.
    </div>
  );
}
