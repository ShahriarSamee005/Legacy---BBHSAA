"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  BUILDER_STEPS,
  STEP_LABELS,
  stepHref,
  type BuilderStep,
} from "@/lib/validations/tournament";

// Builder navigation (design.md 11.4; step 3.3). While the tournament is a draft: a numbered
// stepper Details → Settings → Teams → Stages → Fixtures → Publish, with a tick on the steps that
// are done. Once published: the same sections as tabs, the last one called Status. Scrolls
// sideways inside itself on a phone, never the page (design.md 11.5): the strips are `relative`
// so the screen-reader-only "(done)" labels stay inside them instead of widening the page.

type TournamentStepperProps = {
  tournamentId: string;
  current: BuilderStep;
  mode: "stepper" | "tabs";
  /** Stepper only: steps shown with a tick. */
  done?: Partial<Record<BuilderStep, boolean>>;
};

export function TournamentStepper({
  tournamentId,
  current,
  mode,
  done = {},
}: TournamentStepperProps) {
  // On a phone the strip scrolls sideways: bring the current step or tab into view.
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    navRef.current
      ?.querySelector("[aria-current]")
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [current, mode]);

  if (mode === "tabs") {
    return (
      <nav ref={navRef} aria-label="Tournament sections">
        <ul className="relative flex gap-1 overflow-x-auto border-b border-border">
          {BUILDER_STEPS.map((step) => (
            <li key={step}>
              <Link
                href={stepHref(tournamentId, step)}
                scroll={false}
                aria-current={step === current ? "page" : undefined}
                className={cn(
                  "-mb-px flex min-h-11 items-center border-b-2 px-3 text-[15px] font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  step === current
                    ? "border-primary text-primary"
                    : "border-transparent text-text-muted hover:text-text",
                )}
              >
                {step === "publish" ? "Status" : STEP_LABELS[step]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  return (
    <nav ref={navRef} aria-label="Tournament setup steps">
      <ol className="relative flex gap-1 overflow-x-auto pb-1">
        {BUILDER_STEPS.map((step, index) => {
          const active = step === current;
          const complete = done[step] && !active;
          return (
            <li key={step} className="shrink-0">
              <Link
                href={stepHref(tournamentId, step)}
                scroll={false}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-full border px-3 pr-4 text-[15px] font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-text-muted hover:text-text",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-[13px] font-bold tabular-nums",
                    active
                      ? "bg-primary text-primary-foreground"
                      : complete
                        ? "bg-success/15 text-success"
                        : "bg-surface-raised",
                  )}
                >
                  {complete ? <Check className="size-4" strokeWidth={2.5} /> : index + 1}
                </span>
                {STEP_LABELS[step]}
                {complete && <span className="sr-only"> (done)</span>}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Back / Next under a draft's step (the steps that save as you go). */
export function StepFooter({
  tournamentId,
  current,
}: {
  tournamentId: string;
  current: BuilderStep;
}) {
  const index = BUILDER_STEPS.indexOf(current);
  const previous = BUILDER_STEPS[index - 1];
  const next = BUILDER_STEPS[index + 1];
  return (
    <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-5">
      {previous ? (
        <Button asChild variant="outline">
          <Link href={stepHref(tournamentId, previous)}>
            <ArrowLeft aria-hidden />
            {STEP_LABELS[previous]}
          </Link>
        </Button>
      ) : (
        <span />
      )}
      {next && (
        <Button asChild>
          <Link href={stepHref(tournamentId, next)}>
            Next: {STEP_LABELS[next]}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      )}
    </div>
  );
}
