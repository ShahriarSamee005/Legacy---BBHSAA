"use client";

import { History, Loader2, RotateCcw, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  AwardIcon,
  GloveIcon,
  ShieldIcon,
  StarIcon,
} from "@/components/brand/icons/football-icons";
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
import { cleanSheetFor, conceded } from "@/lib/utilities/clean-sheets";
import { REASON_MAX, reasonSchema } from "@/lib/validations/moderation";

import { reopenMatch } from "./actions";
import { EventTimeline } from "./event-timeline";
import { ConsoleError, ConsoleNote, useConsoleAction } from "./match-console";
import type { ConsoleMatch, ConsoleTeam, LineupLine } from "./queries";

// Finished match (design.md 11.4 "Finished (summary + Reopen with reason)"; appflow.md 8e;
// prd.md M10; step 3.4): result, awards, saves, clean sheets, the events. Reopen asks for a reason
// (kept in the audit log) and is refused once the match the winner went to has started. After a
// reopen the full-time entries stay, ready to correct and confirm again.

type Row = { line: LineupLine; team: ConsoleTeam };

export function FinishedSummary({ match }: { match: ConsoleMatch }) {
  const { pending, error, setError, retry, run } = useConsoleAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const home = match.home;
  const away = match.away;
  if (!home || !away) return null;

  const rows: Row[] = [
    ...home.lineup.map((line) => ({ line, team: home })),
    ...away.lineup.map((line) => ({ line, team: away })),
  ];
  const byId = new Map(rows.map((row) => [row.line.personId, row]));
  const label = (personId: string | null) => {
    const row = personId ? byId.get(personId) : undefined;
    return row ? `${row.line.fullName} (${row.team.shortName})` : "Not picked";
  };
  const winner =
    match.winnerTeamId === home.id ? home : match.winnerTeamId === away.id ? away : null;
  const side = {
    homeTeamId: home.id,
    awayTeamId: away.id,
    homeScore: match.homeScore,
    awayScore: match.awayScore,
  };
  const cleanSheets = rows.filter(({ line, team }) =>
    cleanSheetFor(
      {
        personId: line.personId,
        teamId: team.id,
        isStarter: line.isStarter,
        appeared: line.appeared,
        position: line.position,
      },
      conceded(side, team.id),
      match.stats[line.personId]?.cleanSheetOverride,
    ),
  );
  const saves = rows.filter(({ line }) => (match.stats[line.personId]?.saves ?? 0) > 0);
  const notPlayed = rows.filter(({ line }) => !line.appeared);

  function reopen() {
    const check = reasonSchema.safeParse(reason);
    if (!check.success) {
      setError(check.error.issues[0]!.message);
      return;
    }
    run(
      (operationKey) => reopenMatch(match.id, check.data, operationKey),
      () => {
        setOpen(false);
        setReason("");
      },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="result-heading"
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
      >
        <h1 id="result-heading" className="font-display text-2xl font-bold">
          Full time
        </h1>
        <p className="flex items-center gap-2 text-[15px]">
          <Trophy aria-hidden className="size-5 shrink-0 text-primary" strokeWidth={1.75} />
          {winner
            ? `${winner.name} won${match.homePens !== null ? " on penalties" : ""}.`
            : "A draw."}
          {match.next &&
            winner &&
            ` They go to ${match.next.label} as the ${match.next.side} team.`}
        </p>
        <dl className="grid gap-3 text-[15px] sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <StarIcon aria-hidden className="mt-0.5 size-5 shrink-0 text-sky-400" />
            <div>
              <dt className="text-[13px] text-text-muted">Man of the Match</dt>
              <dd className="font-medium">{label(match.awards.motm)}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <AwardIcon aria-hidden className="mt-0.5 size-5 shrink-0 text-sky-400" />
            <div>
              <dt className="text-[13px] text-text-muted">Best Defender</dt>
              <dd className="font-medium">{label(match.awards.bestDefender)}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <GloveIcon aria-hidden className="mt-0.5 size-5 shrink-0 text-sky-400" />
            <div>
              <dt className="text-[13px] text-text-muted">Saves</dt>
              <dd className="font-medium">
                {saves.length
                  ? saves
                      .map(
                        ({ line, team }) =>
                          `${line.fullName} (${team.shortName}) ${match.stats[line.personId]!.saves}`,
                      )
                      .join(", ")
                  : "None entered"}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <ShieldIcon aria-hidden className="mt-0.5 size-5 shrink-0 text-sky-400" />
            <div>
              <dt className="text-[13px] text-text-muted">Clean sheets</dt>
              <dd className="font-medium">
                {cleanSheets.length
                  ? cleanSheets
                      .map(({ line, team }) => `${line.fullName} (${team.shortName})`)
                      .join(", ")
                  : "None"}
              </dd>
            </div>
          </div>
        </dl>
        {notPlayed.length > 0 && (
          <p className="text-[13px] text-text-muted">
            Didn&apos;t come on: {notPlayed.map(({ line }) => line.fullName).join(", ")}.
          </p>
        )}
      </section>

      <EventTimeline match={match} editable={false} />

      <section className="flex flex-col gap-3 border-t border-border pt-5">
        {match.tournament.status === "completed" ? (
          <ConsoleNote>
            {match.tournament.name} is completed, so its matches can&apos;t be reopened.
          </ConsoleNote>
        ) : match.next?.started ? (
          <ConsoleNote>
            {match.next.label} has started, so this result can&apos;t be reopened.
          </ConsoleNote>
        ) : (
          <p className="text-[15px] text-text-muted">
            Found a mistake? Reopen the match, correct it, and confirm full time again.
          </p>
        )}
        <Link
          href={`/admin/audit?match=${match.id}`}
          className="inline-flex min-h-11 items-center gap-1.5 self-start text-[15px] font-medium text-primary hover:underline"
        >
          <History aria-hidden className="size-4" strokeWidth={1.75} />
          History
        </Link>
        <ConsoleError error={open ? null : error} onRetry={open ? null : retry} />
        <Button
          type="button"
          size="lg"
          variant="outline"
          disabled={
            pending || match.next?.started === true || match.tournament.status === "completed"
          }
          onClick={() => setOpen(true)}
        >
          <RotateCcw aria-hidden />
          Reopen match
        </Button>
      </section>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          setOpen(next);
          if (!next) setError(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reopen this match?</DialogTitle>
            <DialogDescription>
              It goes back to live. The winner
              {match.next ? ` comes out of ${match.next.label} again` : " is cleared"} until you
              confirm full time again. The reason is kept in the log.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="reopen-reason">Reason</Label>
            <Textarea
              id="reopen-reason"
              value={reason}
              maxLength={REASON_MAX}
              placeholder="e.g. Wrong goal scorer"
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
          <ConsoleError error={error} onRetry={retry} />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              Keep it finished
            </Button>
            <Button type="button" disabled={pending} onClick={reopen}>
              {pending && <Loader2 aria-hidden className="animate-spin" />}
              Reopen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
