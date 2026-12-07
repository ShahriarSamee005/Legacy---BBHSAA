"use client";

import { Ban, ClipboardList, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { TeamBadge } from "@/components/shared/team-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { reasonSchema } from "@/lib/validations/moderation";

import { cancelFixture, deleteFixture } from "./fixture-actions";
import { FixtureSheet, matchLabel, type FixturePreset } from "./fixture-sheet";
import type { BuilderMatch, BuilderStage, BuilderTeam } from "./queries";

// Fixtures step (appflow.md 7 step 5; design.md 11.4 "fixture editor"; step 3.3): fixtures by
// stage, then by group (league) or round (knockout). Scheduled fixtures can be edited, cancelled
// with a reason, or deleted; cancelled ones deleted. Played matches show their score and stay.
// Every fixture that isn't cancelled opens the match console (step 3.4).

type FixturesStepProps = {
  tournamentId: string;
  stages: BuilderStage[];
  teams: BuilderTeam[];
  matches: BuilderMatch[];
};

const KICKOFF = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Dhaka",
});

export function FixturesStep({ tournamentId, stages, teams, matches }: FixturesStepProps) {
  const [sheet, setSheet] = useState<{
    editing: BuilderMatch | null;
    preset: FixturePreset | null;
  } | null>(null);
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const matchById = new Map(matches.map((match) => [match.id, match]));

  if (stages.length === 0) {
    return <EmptyState message="Add a stage first (Stages step), then its fixtures." />;
  }

  const openNew = (preset: FixturePreset) => setSheet({ editing: null, preset });

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      {stages.map((stage) => {
        const stageMatches = matches.filter((match) => match.stageId === stage.id);
        const sections =
          stage.type === "league"
            ? stage.groups.map((group) => ({
                key: group.id,
                title: group.name,
                preset: { stageId: stage.id, groupId: group.id },
                items: stageMatches.filter((match) => match.groupId === group.id),
              }))
            : [...new Set(stageMatches.map((match) => match.roundNo ?? 0))]
                .sort((a, b) => a - b)
                .map((round) => ({
                  key: String(round),
                  title: `Round ${round}`,
                  preset: { stageId: stage.id, groupId: null },
                  items: stageMatches.filter((match) => (match.roundNo ?? 0) === round),
                }));

        return (
          <section
            key={stage.id}
            aria-labelledby={`fixtures-${stage.id}`}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 id={`fixtures-${stage.id}`} className="font-display text-xl font-bold">
                {stage.name}
              </h3>
              {stage.type === "knockout" && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openNew({ stageId: stage.id, groupId: null })}
                >
                  <Plus aria-hidden />
                  Add fixture
                </Button>
              )}
            </div>
            {stage.type === "league" && stage.groups.length === 0 && (
              <p className="text-[15px] text-text-muted">This league stage has no groups yet.</p>
            )}
            {stage.type === "knockout" && sections.length === 0 && (
              <p className="text-[15px] text-text-muted">
                No fixtures yet. Start with the last round (for example the final, both teams TBD),
                then add the earlier rounds and send their winners to it.
              </p>
            )}
            {sections.map((section) => (
              <div key={section.key} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display font-bold text-text-muted">{section.title}</h4>
                  {stage.type === "league" && (
                    <Button type="button" variant="ghost" onClick={() => openNew(section.preset)}>
                      <Plus aria-hidden />
                      Add fixture
                    </Button>
                  )}
                </div>
                {section.items.length === 0 ? (
                  <p className="text-[15px] text-text-muted">No fixtures in {section.title} yet.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {section.items.map((match) => (
                      <li key={match.id}>
                        <FixtureRow
                          tournamentId={tournamentId}
                          match={match}
                          teamById={teamById}
                          next={match.nextMatchId ? matchById.get(match.nextMatchId) : undefined}
                          onEdit={() => setSheet({ editing: match, preset: null })}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        );
      })}

      <FixtureSheet
        open={sheet !== null}
        onOpenChange={(open) => !open && setSheet(null)}
        tournamentId={tournamentId}
        stages={stages}
        teams={teams}
        matches={matches}
        editing={sheet?.editing ?? null}
        preset={sheet?.preset ?? null}
      />
    </div>
  );
}

function TeamSide({ team, align }: { team: BuilderTeam | undefined; align: "start" | "end" }) {
  return (
    <span
      className={cn(
        "flex min-w-0 flex-1 items-center gap-2",
        align === "end" && "flex-row-reverse text-right",
      )}
    >
      {team ? (
        <>
          <TeamBadge
            name={team.name}
            shortName={team.shortName}
            logoUrl={team.logoUrl}
            color={team.color}
            size={28}
          />
          <span className="min-w-0 font-medium break-words">{team.name}</span>
        </>
      ) : (
        <span className="font-medium text-text-subtle">TBD</span>
      )}
    </span>
  );
}

const STATUS_TEXT = { live: "Live", finished: "FT", cancelled: "Cancelled" } as const;

function FixtureRow({
  tournamentId,
  match,
  teamById,
  next,
  onEdit,
}: {
  tournamentId: string;
  match: BuilderMatch;
  teamById: Map<string, BuilderTeam>;
  next: BuilderMatch | undefined;
  onEdit: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<"idle" | "delete" | "cancel">("idle");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const home = match.homeTeamId ? teamById.get(match.homeTeamId) : undefined;
  const away = match.awayTeamId ? teamById.get(match.awayTeamId) : undefined;
  const played = match.status === "live" || match.status === "finished";
  const meta = [
    match.matchNo ? `Match ${match.matchNo}` : null,
    match.roundLabel,
    match.kickoffAt ? KICKOFF.format(new Date(match.kickoffAt)) : "Kickoff not set",
    match.venue,
  ].filter(Boolean);

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteFixture(tournamentId, match.id);
      if (!result.ok) setError(result.error ?? "Something went wrong.");
      else setMode("idle");
      router.refresh();
    });
  }

  function cancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const check = reasonSchema.safeParse(reason);
    if (!check.success) {
      setError(check.error.issues[0].message);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await cancelFixture(tournamentId, match.id, check.data);
      if (!result.ok) {
        setError(result.error ?? result.fieldErrors?.reason ?? "Something went wrong.");
      } else {
        setMode("idle");
        setReason("");
      }
      router.refresh();
    });
  }

  return (
    <article
      aria-label={`${home?.name ?? "TBD"} v ${away?.name ?? "TBD"}`}
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-border bg-surface p-3",
        match.status === "cancelled" && "opacity-70",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-text-muted">{meta.join(" · ")}</p>
        {match.status !== "scheduled" && (
          <span
            className={cn(
              "rounded-full border px-2 text-[13px] font-semibold",
              match.status === "live"
                ? "border-live/40 text-live"
                : "border-border text-text-muted",
            )}
          >
            {STATUS_TEXT[match.status]}
          </span>
        )}
      </div>
      <div
        className={cn("flex items-center gap-3", match.status === "cancelled" && "line-through")}
      >
        <TeamSide team={home} align="start" />
        <span className="shrink-0 font-display font-bold text-text-muted tabular-nums">
          {played ? `${match.homeScore} – ${match.awayScore}` : "v"}
        </span>
        <TeamSide team={away} align="end" />
      </div>
      {next && (
        <p className="text-[13px] text-text-muted">
          Winner goes to {matchLabel(next)} as the {match.nextMatchSide} team.
        </p>
      )}

      {mode === "delete" && (
        <div
          role="alertdialog"
          aria-label="Delete this fixture?"
          className="flex flex-wrap items-center gap-3 rounded-md border border-loss/40 bg-loss/10 px-3 py-2"
        >
          <p className="flex-1 text-[15px]">Delete this fixture?</p>
          <Button type="button" variant="destructive" disabled={pending} onClick={remove}>
            {pending && <Loader2 aria-hidden className="animate-spin" />}
            Delete
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => setMode("idle")}
          >
            Keep
          </Button>
        </div>
      )}
      {mode === "cancel" && (
        <form
          onSubmit={cancel}
          noValidate
          className="flex flex-col gap-2 rounded-md border border-border p-3"
        >
          <Label
            htmlFor={`cancel-${match.id}`}
            className="text-[13px] font-medium tracking-[0.04em] uppercase"
          >
            Why is it cancelled?
          </Label>
          <Input
            id={`cancel-${match.id}`}
            value={reason}
            maxLength={500}
            placeholder="e.g. Rained off"
            onChange={(event) => setReason(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending && <Loader2 aria-hidden className="animate-spin" />}
              Cancel match
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setMode("idle")}
            >
              Keep it
            </Button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="text-[15px] text-loss">
          {error}
        </p>
      )}

      {mode === "idle" && (
        <div className="flex flex-wrap gap-1">
          {match.status !== "cancelled" && (
            <Button asChild variant={match.status === "live" ? "default" : "ghost"}>
              <Link href={`/admin/matches/${match.id}`}>
                <ClipboardList aria-hidden />
                {match.status === "finished" ? "Result" : "Open console"}
              </Link>
            </Button>
          )}
          {match.status === "scheduled" && (
            <>
              <Button type="button" variant="ghost" onClick={onEdit}>
                <Pencil aria-hidden />
                Edit
              </Button>
              <Button type="button" variant="ghost" onClick={() => setMode("cancel")}>
                <Ban aria-hidden />
                Cancel
              </Button>
            </>
          )}
          {(match.status === "scheduled" || match.status === "cancelled") && (
            <Button type="button" variant="ghost" onClick={() => setMode("delete")}>
              <Trash2 aria-hidden />
              Delete
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
