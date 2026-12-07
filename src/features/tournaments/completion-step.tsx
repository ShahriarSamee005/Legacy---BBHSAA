"use client";

import { CheckCircle2, Loader2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import { AwardIcon } from "@/components/brand/icons/football-icons";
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
import {
  AWARD_NOTE_MAX,
  TOURNAMENT_AWARD_LABELS,
  TOURNAMENT_AWARDS,
  type TournamentAward,
} from "@/lib/validations/tournament";

import type { CompletionResult } from "./completion-actions";
import type { CompletionData } from "./queries";

// The builder's Status tab for a live or completed tournament (appflow.md 7 "Complete", design.md
// 11.4; step 5.3): the four awards, each saved on its own, then Mark complete. Awards are
// optional and stay editable once completed; completed is final (no reopening).

type Actions = {
  saveAward: (award: TournamentAward, personId: string, note: string) => Promise<CompletionResult>;
  complete: () => Promise<CompletionResult>;
};

function AwardRowForm({
  award,
  data,
  saveAward,
}: {
  award: TournamentAward;
  data: CompletionData;
  saveAward?: Actions["saveAward"];
}) {
  const id = useId();
  const router = useRouter();
  const current = data.awards[award];
  // Golden Boot starts on the goals leader (prd.md 10, decided in step 5.3)
  const initial =
    current?.personId ?? (award === "golden_boot" ? (data.topScorer?.personId ?? "") : "");
  const [personId, setPersonId] = useState(initial);
  const [note, setNote] = useState(current?.note ?? "");
  const [status, setStatus] = useState<"idle" | "saved" | string>("idle");
  const [pending, startTransition] = useTransition();
  const dirty = personId !== (current?.personId ?? "") || note !== (current?.note ?? "");

  function save() {
    if (!saveAward) return;
    startTransition(async () => {
      const result = await saveAward(award, personId, note);
      setStatus(result.ok ? "saved" : result.error);
      if (result.ok) router.refresh();
    });
  }

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center gap-2">
        <AwardIcon aria-hidden className="size-5 shrink-0 text-primary" />
        <h3 className="font-semibold">{TOURNAMENT_AWARD_LABELS[award]}</h3>
        {current && !dirty && (
          <span className="ml-auto inline-flex items-center gap-1 text-[13px] text-success">
            <CheckCircle2 aria-hidden className="size-4" strokeWidth={1.75} />
            Picked
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-player`}>Player</Label>
        <select
          id={`${id}-player`}
          value={personId}
          onChange={(event) => {
            setPersonId(event.target.value);
            setStatus("idle");
          }}
          aria-describedby={award === "golden_boot" ? `${id}-hint` : undefined}
          className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <option value="">No one yet</option>
          {data.candidates.map((candidate) => (
            <option key={candidate.personId} value={candidate.personId}>
              {[
                candidate.fullName,
                candidate.teamName,
                `${candidate.appearances} ${candidate.appearances === 1 ? "app" : "apps"}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </option>
          ))}
        </select>
        {award === "golden_boot" && (
          <p id={`${id}-hint`} className="text-xs text-text-muted">
            {data.topScorer
              ? `Top scorer: ${data.topScorer.fullName}, ${data.topScorer.goals} ${data.topScorer.goals === 1 ? "goal" : "goals"}`
              : "No goals yet."}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-note`}>Note (optional)</Label>
        <Input
          id={`${id}-note`}
          value={note}
          maxLength={AWARD_NOTE_MAX}
          placeholder="e.g. 7 goals in 4 matches"
          onChange={(event) => {
            setNote(event.target.value);
            setStatus("idle");
          }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={pending || !dirty}
          onClick={save}
          aria-label={`Save ${TOURNAMENT_AWARD_LABELS[award]}`}
        >
          {pending && <Loader2 aria-hidden className="animate-spin" />}
          Save
        </Button>
        <p role="status" className="text-[13px]">
          {status === "saved" ? (
            <span className="text-success">Saved</span>
          ) : status !== "idle" ? (
            <span className="text-loss">{status}</span>
          ) : null}
        </p>
      </div>
    </li>
  );
}

export function CompletionStep({
  status,
  data,
  actions,
}: {
  status: "live" | "completed";
  data: CompletionData;
  /** Server actions bound to the tournament; leave out on /dev/design. */
  actions?: Actions;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function complete() {
    if (!actions) return;
    setError(null);
    startTransition(async () => {
      const result = await actions.complete();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setConfirming(false);
      router.refresh();
    });
  }

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <p className="rounded-md border border-border bg-surface px-4 py-3 text-[15px]">
        {status === "live"
          ? "Live. When the last match is done, pick the awards and mark it complete."
          : "Completed. Matches can't be reopened. The awards can still be changed."}
      </p>

      <section aria-labelledby="awards-heading" className="flex flex-col gap-3">
        <h2 id="awards-heading" className="font-display text-xl font-bold">
          Awards
        </h2>
        {data.candidates.length === 0 ? (
          <p className="text-[15px] text-text-muted">
            Awards go to players who appeared in a finished match. None has finished yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {TOURNAMENT_AWARDS.map((award) => (
              <AwardRowForm key={award} award={award} data={data} saveAward={actions?.saveAward} />
            ))}
          </ul>
        )}
      </section>

      {status === "live" && (
        <section aria-labelledby="complete-heading" className="flex flex-col gap-3">
          <h2 id="complete-heading" className="font-display text-xl font-bold">
            Finish the tournament
          </h2>
          {data.liveMatches > 0 && (
            <p className="text-[15px] text-text-muted">
              {data.liveMatches === 1 ? "A match is" : `${data.liveMatches} matches are`} still
              live. Finish {data.liveMatches === 1 ? "it" : "them"} first.
            </p>
          )}
          <div>
            <Button
              type="button"
              disabled={data.liveMatches > 0}
              onClick={() => setConfirming(true)}
            >
              Mark complete
            </Button>
          </div>
        </section>
      )}

      <Dialog open={confirming} onOpenChange={(open) => !pending && setConfirming(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              Mark the tournament complete?
            </DialogTitle>
            <DialogDescription className="text-[15px]">What will happen:</DialogDescription>
          </DialogHeader>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px]">
            <li>Everyone sees it as finished, with its awards.</li>
            <li>
              Its matches can&apos;t be reopened after this, and it can&apos;t go back to live.
            </li>
            <li>Awards can still be picked or changed.</li>
          </ul>
          {data.unplayedMatches > 0 && (
            <p className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-[15px]">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
              {data.unplayedMatches === 1
                ? "1 fixture was never played; it stays on the fixture list."
                : `${data.unplayedMatches} fixtures were never played; they stay on the fixture list.`}
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-[15px] text-loss">
              {error}
            </p>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirming(false)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={complete} disabled={pending}>
              {pending && <Loader2 aria-hidden className="animate-spin" />}
              Mark complete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
