"use client";

import { Check, CircleAlert, EyeOff, Loader2, Rocket, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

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
import { cn } from "@/lib/utils";
import { stepHref, type BuilderStep, type TournamentStatus } from "@/lib/validations/tournament";

import { deleteTournament, setTournamentPublished } from "./actions";

// Publish step, and Status once published (appflow.md 7 steps 6–7; step 3.3). A draft shows what
// the database still needs before it can be published (the same list the publish trigger
// checks), then Publish. Published: Unpublish until the first match starts. A draft can also be
// deleted, with a typed confirmation (design.md 10.6).

/** The rules behind schema.md 4.3 "publish checks", with the step that fixes each. */
const RULES: { label: string; problem: string; step: BuilderStep }[] = [
  { label: "At least 2 teams", problem: "Add at least 2 teams.", step: "teams" },
  { label: "At least one stage", problem: "Add at least one stage.", step: "stages" },
  {
    label: "Every league stage has a group",
    problem: "Every league stage needs a group.",
    step: "stages",
  },
  {
    label: "Every group has at least 2 teams",
    problem: "Every group needs at least 2 teams.",
    step: "stages",
  },
  { label: "At least one fixture", problem: "Add at least one fixture.", step: "fixtures" },
];

const CONFIRM_WORD = "DELETE";

type PublishStepProps = {
  tournamentId: string;
  name: string;
  status: TournamentStatus;
  problems: string[];
  hasStartedMatch: boolean;
};

export function PublishStep({
  tournamentId,
  name,
  status,
  problems,
  hasStartedMatch,
}: PublishStepProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function publish(next: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await setTournamentPublished(tournamentId, next);
      if (!result.ok) setError(result.error ?? "Something went wrong.");
      router.refresh();
    });
  }

  if (status !== "draft") {
    return (
      <div className="flex max-w-xl flex-col gap-4">
        <p className="rounded-md border border-border bg-surface px-4 py-3 text-[15px]">
          {status === "upcoming" &&
            "Published. Everyone can see this tournament, its teams and its fixtures."}
          {status === "live" &&
            "Live. The first match has started, so the tournament can't go back to draft."}
          {status === "completed" && "Completed."}
        </p>
        {status === "upcoming" && (
          <div className="flex flex-col gap-2">
            <p className="text-[15px] text-text-muted">
              Unpublishing hides it again. That works until the first match starts.
            </p>
            <div>
              <Button
                type="button"
                variant="outline"
                disabled={pending || hasStartedMatch}
                onClick={() => publish(false)}
              >
                {pending ? (
                  <Loader2 aria-hidden className="animate-spin" />
                ) : (
                  <EyeOff aria-hidden />
                )}
                Unpublish
              </Button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="text-[15px] text-loss">
            {error}
          </p>
        )}
      </div>
    );
  }

  const known = new Set(RULES.map((rule) => rule.problem));
  const other = problems.filter((problem) => !known.has(problem));
  const ready = problems.length === 0;

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <section aria-labelledby="publish-checklist" className="flex flex-col gap-3">
        <h3 id="publish-checklist" className="font-display text-lg font-bold">
          Before publishing
        </h3>
        <ul className="flex flex-col gap-2">
          {RULES.map((rule) => {
            const ok = !problems.includes(rule.problem);
            return (
              <li
                key={rule.problem}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-md border px-3",
                  ok ? "border-success/40 bg-success/10" : "border-warning/40 bg-warning/10",
                )}
              >
                {ok ? (
                  <Check aria-hidden className="size-5 shrink-0 text-success" strokeWidth={2.5} />
                ) : (
                  <CircleAlert aria-hidden className="size-5 shrink-0 text-warning" />
                )}
                <span className="flex-1 text-[15px]">
                  {rule.label}
                  <span className="sr-only">{ok ? " (done)" : " (still needed)"}</span>
                </span>
                {!ok && (
                  <Link
                    href={stepHref(tournamentId, rule.step)}
                    className="text-[15px] font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Fix
                  </Link>
                )}
              </li>
            );
          })}
          {other.map((problem) => (
            <li
              key={problem}
              className="flex min-h-11 items-center gap-3 rounded-md border border-warning/40 bg-warning/10 px-3 text-[15px]"
            >
              <CircleAlert aria-hidden className="size-5 shrink-0 text-warning" />
              {problem}
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-2">
        <p className="text-[15px] text-text-muted">
          Publishing makes the tournament public. The web address is fixed from then on.
        </p>
        <div>
          <Button
            type="button"
            size="lg"
            disabled={pending || !ready}
            onClick={() => publish(true)}
          >
            {pending ? <Loader2 aria-hidden className="animate-spin" /> : <Rocket aria-hidden />}
            Publish tournament
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-[15px] text-loss">
          {error}
        </p>
      )}

      <DeleteDraft tournamentId={tournamentId} name={name} />
    </div>
  );
}

function DeleteDraft({ tournamentId, name }: { tournamentId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await deleteTournament(tournamentId);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }
      router.push("/admin/tournaments");
    });
  }

  return (
    <section
      aria-labelledby="delete-draft"
      className="flex flex-col gap-2 border-t border-border pt-6"
    >
      <h3 id="delete-draft" className="font-display text-lg font-bold">
        Delete this draft
      </h3>
      <p className="text-[15px] text-text-muted">
        Removes the draft with its stages, groups, fixtures and pictures. The teams stay.
      </p>
      <div>
        <Button type="button" variant="destructive" onClick={() => setOpen(true)}>
          <Trash2 aria-hidden />
          Delete draft
        </Button>
      </div>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          setOpen(next);
          if (!next) {
            setTyped("");
            setError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {name}?</DialogTitle>
            <DialogDescription>
              This can&apos;t be undone. Type {CONFIRM_WORD} to confirm.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="delete-draft-confirm">Type {CONFIRM_WORD}</Label>
            <Input
              id="delete-draft-confirm"
              value={typed}
              autoComplete="off"
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-[15px] text-loss">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              Keep it
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending || typed.trim() !== CONFIRM_WORD}
              onClick={confirm}
            >
              {pending && <Loader2 aria-hidden className="animate-spin" />}
              Delete draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
