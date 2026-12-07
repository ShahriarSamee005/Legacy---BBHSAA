"use client";

import { Flag, Info, Loader2, Play } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { stepHref } from "@/lib/validations/tournament";

import { startMatch, type ConsoleResult } from "./actions";
import { ConsoleHeader, useClockOffset } from "./console-header";
import { EventPad } from "./event-pad";
import { EventTimeline } from "./event-timeline";
import { FinishedSummary } from "./finished-summary";
import { FullTimeChecklist } from "./full-time-checklist";
import { JerseySheetInput } from "./jersey-sheet-input";
import type { ConsoleMatch, ConsoleTeam } from "./queries";

// The admin match console (appflow.md 8; design.md 10.7, 11.4; step 3.4). Full-screen, one body
// per state: Scheduled (the two team sheets, then Start), Live (event pad and timeline, then End
// match), Full time (the checklist; a screen, not a stored status: the match stays live until
// it's confirmed), Finished (summary and Reopen). The full-time screen is kept in the URL
// (?view=fulltime) so a refresh doesn't lose it.

/**
 * Runs a console action with a fresh operation key for this tap (schema.md 4.6), shows its error,
 * and refreshes the page from the server afterwards.
 */
export function useConsoleAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run<T extends ConsoleResult>(
    action: (operationKey: string) => Promise<T>,
    onOk?: (result: T & { ok: true }) => void,
  ) {
    setError(null);
    const operationKey = crypto.randomUUID();
    startTransition(async () => {
      const result = await action(operationKey);
      if (!result.ok) setError(result.error);
      else onOk?.(result as T & { ok: true });
      router.refresh();
    });
  }

  return { pending, error, setError, run };
}

/** A grey line of guidance in the console body. */
export function ConsoleNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-md border border-border bg-surface px-4 py-3 text-[15px] text-text-muted">
      <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function ConsoleError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-md border border-loss/40 bg-loss/10 px-4 py-3 text-[15px]">
      {error}
    </p>
  );
}

export function MatchConsole({ match }: { match: ConsoleMatch }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [offset, setOffset] = useClockOffset(match.id);
  const fullTime = match.status === "live" && searchParams.get("view") === "fulltime";

  const setView = (view: "fulltime" | null) =>
    router.replace(view ? `${pathname}?view=${view}` : pathname, { scroll: true });

  return (
    <div className="flex min-h-dvh flex-col">
      <ConsoleHeader
        match={match}
        offset={offset}
        onOffsetChange={setOffset}
        backHref={stepHref(match.tournament.id, "fixtures")}
      />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-5 pb-16 sm:px-6">
        {match.status === "scheduled" && <ScheduledView match={match} />}
        {match.status === "live" && !fullTime && (
          <LiveView match={match} offset={offset} onEnd={() => setView("fulltime")} />
        )}
        {fullTime && <FullTimeChecklist match={match} onBack={() => setView(null)} />}
        {match.status === "finished" && <FinishedSummary match={match} />}
        {match.status === "cancelled" && (
          <ConsoleNote>
            This match was cancelled. Fixtures are managed in the{" "}
            <Link
              href={stepHref(match.tournament.id, "fixtures")}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              tournament builder
            </Link>
            .
          </ConsoleNote>
        )}
      </main>
    </div>
  );
}

function SheetPanels({ match, teams }: { match: ConsoleMatch; teams: (ConsoleTeam | null)[] }) {
  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-2">
      {teams.map((team, index) =>
        team ? (
          <JerseySheetInput
            key={team.id}
            matchId={match.id}
            team={team}
            side={index === 0 ? "home" : "away"}
            playersOnField={match.tournament.playersOnField}
            squadSize={match.tournament.squadSize}
            events={match.events}
          />
        ) : (
          <ConsoleNote key={index}>
            The {index === 0 ? "home" : "away"} team isn&apos;t known yet (TBD). Place it in the
            builder, or wait for the match that sends its winner here.
          </ConsoleNote>
        ),
      )}
    </div>
  );
}

function ScheduledView({ match }: { match: ConsoleMatch }) {
  const { pending, error, run } = useConsoleAction();
  const draft = match.tournament.status === "draft";
  const ready = !draft && match.home?.sheetSaved === true && match.away?.sheetSaved === true;

  return (
    <>
      {draft && (
        <ConsoleNote>
          The tournament is still a draft. You can enter the team sheets now; publish the tournament
          before kickoff.
        </ConsoleNote>
      )}
      <SheetPanels match={match} teams={[match.home, match.away]} />
      <section
        aria-label="Kickoff"
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
      >
        <p className="text-[15px] text-text-muted">
          {ready
            ? "Both sheets are in. Start the match at kickoff."
            : "Start becomes available once both team sheets are saved."}
        </p>
        <ConsoleError error={error} />
        <Button
          type="button"
          size="lg"
          disabled={!ready || pending}
          onClick={() => run((operationKey) => startMatch(match.id, operationKey))}
        >
          {pending ? <Loader2 aria-hidden className="animate-spin" /> : <Play aria-hidden />}
          Start match
        </Button>
      </section>
    </>
  );
}

function LiveView({
  match,
  offset,
  onEnd,
}: {
  match: ConsoleMatch;
  offset: number;
  onEnd: () => void;
}) {
  if (!match.home || !match.away) return null;
  return (
    <>
      <EventPad match={match} home={match.home} away={match.away} offset={offset} />
      <EventTimeline match={match} editable />
      <section className="flex flex-col gap-3 border-t border-border pt-5">
        <Button type="button" size="lg" variant="secondary" onClick={onEnd}>
          <Flag aria-hidden />
          End match
        </Button>
        <details className="rounded-lg border border-border bg-surface p-4">
          <summary className="min-h-11 cursor-pointer content-center font-medium">
            Correct a team sheet
          </summary>
          <div className="mt-4">
            <SheetPanels match={match} teams={[match.home, match.away]} />
          </div>
        </details>
      </section>
    </>
  );
}
