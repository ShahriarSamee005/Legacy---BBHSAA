"use client";

import { ArrowLeft, Check, CircleAlert, Loader2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  cleanSheetFor,
  cleanSheetOverrides,
  conceded,
  earnsCleanSheet,
  type CleanSheetPlayer,
} from "@/lib/utilities/clean-sheets";
import {
  finishPayload,
  fullTimeProblems,
  parsePens,
  parseSaves,
  type FullTimeState,
} from "@/lib/validations/match";

import { finishMatch } from "./actions";
import { ConsoleError, useConsoleAction } from "./match-console";
import type { ConsoleMatch, ConsoleTeam, LineupLine } from "./queries";

// FullTimeChecklist (design.md 10.7; appflow.md 8d; prd.md M8, 6.2, 6.3; step 3.4): score check,
// penalties (level knockout matches only), goalkeepers' saves, subs who didn't come on, clean
// sheets (the 6.3 rule, with toggles to override), Man of the Match, Best Defender. Required to
// confirm: the score check, the shootout when needed, and both awards. Confirm full time saves it
// all in one go (finish_match) and moves the winner on in a knockout.

type Player = LineupLine & { team: ConsoleTeam };

function Step({
  number,
  title,
  done,
  children,
}: {
  number: number;
  title: string;
  done: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`ft-step-${number}`}
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
    >
      <h2
        id={`ft-step-${number}`}
        className="flex items-center gap-3 font-display text-lg font-bold"
      >
        <span
          aria-hidden
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] tabular-nums",
            done ? "bg-success/15 text-success" : "bg-surface-raised",
          )}
        >
          {done ? <Check className="size-4" strokeWidth={2.5} /> : number}
        </span>
        {title}
        <span className="sr-only">{done ? " (done)" : " (to do)"}</span>
      </h2>
      {children}
    </section>
  );
}

const SELECT =
  "h-14 w-full min-w-0 rounded-md border border-border bg-surface px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function FullTimeChecklist({ match, onBack }: { match: ConsoleMatch; onBack: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { pending, error, retry, run } = useConsoleAction();
  const home = match.home!;
  const away = match.away!;

  const players: Player[] = useMemo(
    () => [
      ...home.lineup.map((line) => ({ ...line, team: home })),
      ...away.lineup.map((line) => ({ ...line, team: away })),
    ],
    [home, away],
  );
  const withEvents = useMemo(
    () =>
      new Set(
        match.events.flatMap(
          (event) => [event.personId, event.assistPersonId].filter(Boolean) as string[],
        ),
      ),
    [match.events],
  );
  const needsPens = match.stage.type === "knockout" && match.homeScore === match.awayScore;

  const [scoreConfirmed, setScoreConfirmed] = useState(false);
  const [homePens, setHomePens] = useState(match.homePens !== null ? String(match.homePens) : "");
  const [awayPens, setAwayPens] = useState(match.awayPens !== null ? String(match.awayPens) : "");
  const [saves, setSaves] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      players
        .filter((player) => player.position === "GK")
        .map((player) => [
          player.personId,
          match.stats[player.personId]?.saves ? String(match.stats[player.personId]!.saves) : "",
        ]),
    ),
  );
  const [notAppeared, setNotAppeared] = useState<string[]>(() =>
    players
      .filter((player) => !player.isStarter && !player.appeared)
      .map((player) => player.personId),
  );
  const [chosen, setChosen] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      Object.entries(match.stats)
        .filter(([, stat]) => stat.cleanSheetOverride !== null)
        .map(([personId, stat]) => [personId, stat.cleanSheetOverride!]),
    ),
  );
  const [motm, setMotm] = useState<string | null>(match.awards.motm);
  const [bestDefender, setBestDefender] = useState<string | null>(match.awards.bestDefender);

  const appeared = (player: Player) => player.isStarter || !notAppeared.includes(player.personId);
  const sheetPlayers: CleanSheetPlayer[] = players.map((player) => ({
    personId: player.personId,
    teamId: player.team.id,
    isStarter: player.isStarter,
    appeared: appeared(player),
    position: player.position,
  }));
  const concededFor = (teamId: string) =>
    conceded(
      {
        homeTeamId: home.id,
        awayTeamId: away.id,
        homeScore: match.homeScore,
        awayScore: match.awayScore,
      },
      teamId,
    );
  const cleanSheetRows = sheetPlayers.filter(
    (player) =>
      player.appeared &&
      (earnsCleanSheet(player, concededFor(player.teamId)) || player.personId in chosen),
  );
  const addable = sheetPlayers.filter(
    (player) => player.appeared && !cleanSheetRows.some((row) => row.personId === player.personId),
  );
  const byId = new Map(players.map((player) => [player.personId, player]));
  const appearedPlayers = players.filter(appeared);

  const state: FullTimeState = {
    scoreConfirmed,
    needsPens,
    homePens,
    awayPens,
    saves: Object.fromEntries(
      Object.entries(saves).filter(([personId]) => {
        const player = byId.get(personId);
        return player && appeared(player);
      }),
    ),
    notAppeared,
    cleanSheetOverrides: cleanSheetOverrides(sheetPlayers, concededFor, chosen),
    motm,
    bestDefender,
  };
  const problems = fullTimeProblems(state);

  function toggleAppeared(player: Player, played: boolean) {
    setNotAppeared((current) =>
      played ? current.filter((id) => id !== player.personId) : [...current, player.personId],
    );
    if (!played) {
      if (motm === player.personId) setMotm(null);
      if (bestDefender === player.personId) setBestDefender(null);
    }
  }

  function confirm() {
    if (problems.length) return;
    const payload = finishPayload(state);
    run(
      (operationKey) => finishMatch(match.id, payload, operationKey),
      () => router.replace(pathname, { scroll: true }),
    );
  }

  const playerLabel = (player: Player) =>
    `${player.jerseyNumber ?? "–"} · ${player.fullName} (${player.team.shortName})`;

  let step = 0;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl font-bold">Full time</h1>
        <Button type="button" variant="ghost" onClick={onBack} disabled={pending}>
          <ArrowLeft aria-hidden />
          Back to the match
        </Button>
      </div>

      <Step number={++step} title="Score check" done={scoreConfirmed}>
        <p className="text-[15px]">
          {home.name}{" "}
          <strong className="font-display text-xl tabular-nums">
            {match.homeScore} – {match.awayScore}
          </strong>{" "}
          {away.name}
        </p>
        <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border border-border px-3">
          <input
            type="checkbox"
            className="size-5 accent-[var(--primary)]"
            checked={scoreConfirmed}
            onChange={(event) => setScoreConfirmed(event.target.checked)}
          />
          <span className="text-[15px]">The score matches the paper sheet</span>
        </label>
        <p className="text-[13px] text-text-muted">
          If it doesn&apos;t, go back and fix the events: the score can&apos;t be typed.
        </p>
      </Step>

      {needsPens && (
        <Step
          number={++step}
          title="Penalties"
          done={
            parsePens(homePens) !== null && parsePens(awayPens) !== null && homePens !== awayPens
          }
        >
          <p className="text-[15px] text-text-muted">
            A level knockout match is decided on penalties.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { team: home, value: homePens, set: setHomePens },
              { team: away, value: awayPens, set: setAwayPens },
            ].map(({ team, value, set }) => (
              <div key={team.id} className="flex flex-col gap-2">
                <label
                  htmlFor={`pens-${team.id}`}
                  className="truncate text-[13px] font-medium tracking-[0.04em] uppercase"
                >
                  {team.shortName} penalties
                </label>
                <Input
                  id={`pens-${team.id}`}
                  inputMode="numeric"
                  maxLength={2}
                  className="h-14 text-lg"
                  value={value}
                  onChange={(event) => set(event.target.value)}
                />
              </div>
            ))}
          </div>
        </Step>
      )}

      <Step
        number={++step}
        title="Saves"
        done={Object.values(state.saves).every((value) => parseSaves(value) !== null)}
      >
        {Object.keys(saves).length === 0 ? (
          <p className="text-[15px] text-text-muted">No goalkeeper on either sheet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {Object.keys(saves).map((personId) => {
              const player = byId.get(personId)!;
              const played = appeared(player);
              return (
                <li key={personId} className="flex items-center gap-3">
                  <label
                    htmlFor={`saves-${personId}`}
                    className={cn("min-w-0 flex-1 text-[15px]", !played && "text-text-subtle")}
                  >
                    {playerLabel(player)}
                    {!played && " · didn't play"}
                  </label>
                  <Input
                    id={`saves-${personId}`}
                    inputMode="numeric"
                    maxLength={2}
                    placeholder="0"
                    className="h-14 w-20 text-center text-lg"
                    disabled={!played}
                    value={saves[personId]}
                    onChange={(event) => setSaves({ ...saves, [personId]: event.target.value })}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </Step>

      <Step number={++step} title="Who played" done>
        <p className="text-[15px] text-text-muted">
          Starters always count. Untick any sub who didn&apos;t come on.
        </p>
        {players.filter((player) => !player.isStarter).length === 0 ? (
          <p className="text-[15px] text-text-muted">No subs on either sheet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {players
              .filter((player) => !player.isStarter)
              .map((player) => {
                const locked = withEvents.has(player.personId);
                return (
                  <li key={player.personId}>
                    <label className="flex min-h-14 items-center gap-3 rounded-md border border-border px-3">
                      <span className="min-w-0 flex-1 text-[15px]">
                        {playerLabel(player)}
                        {locked && <span className="text-text-muted"> · has events</span>}
                      </span>
                      <Switch
                        checked={appeared(player)}
                        disabled={locked}
                        onCheckedChange={(played) => toggleAppeared(player, played)}
                        aria-label={`${player.fullName} played`}
                      />
                    </label>
                  </li>
                );
              })}
          </ul>
        )}
      </Step>

      <Step number={++step} title="Clean sheets" done>
        <p className="text-[15px] text-text-muted">
          Starting goalkeepers and defenders whose team conceded nothing. Switch one off (e.g.
          injured early) or add another player.
        </p>
        {cleanSheetRows.length === 0 ? (
          <p className="text-[15px]">No clean sheets in this match.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {cleanSheetRows.map((row) => {
              const player = byId.get(row.personId)!;
              const value = cleanSheetFor(row, concededFor(row.teamId), chosen[row.personId]);
              return (
                <li key={row.personId}>
                  <label className="flex min-h-14 items-center gap-3 rounded-md border border-border px-3">
                    <span className="min-w-0 flex-1 text-[15px]">
                      {playerLabel(player)} · {player.position}
                    </span>
                    <Switch
                      checked={value}
                      onCheckedChange={(next) => setChosen({ ...chosen, [row.personId]: next })}
                      aria-label={`Clean sheet for ${player.fullName}`}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        {addable.length > 0 && (
          <div className="flex flex-col gap-2">
            <label
              htmlFor="add-clean-sheet"
              className="text-[13px] font-medium tracking-[0.04em] uppercase"
            >
              Add a clean sheet
            </label>
            <select
              id="add-clean-sheet"
              className={SELECT}
              value=""
              onChange={(event) =>
                event.target.value && setChosen({ ...chosen, [event.target.value]: true })
              }
            >
              <option value="">Pick a player</option>
              {addable.map((row) => (
                <option key={row.personId} value={row.personId}>
                  {playerLabel(byId.get(row.personId)!)}
                </option>
              ))}
            </select>
          </div>
        )}
      </Step>

      {(
        [
          { title: "Man of the Match", value: motm, set: setMotm, id: "motm" },
          {
            title: "Best Defender of the Match",
            value: bestDefender,
            set: setBestDefender,
            id: "best-defender",
          },
        ] as const
      ).map(({ title, value, set, id }) => (
        <Step key={id} number={++step} title={title} done={value !== null}>
          <label htmlFor={id} className="sr-only">
            {title}
          </label>
          <select
            id={id}
            className={SELECT}
            value={value ?? ""}
            onChange={(event) => set(event.target.value || null)}
          >
            <option value="">Pick a player from either team</option>
            {appearedPlayers.map((player) => (
              <option key={player.personId} value={player.personId}>
                {playerLabel(player)}
              </option>
            ))}
          </select>
        </Step>
      ))}

      <section
        aria-label="Confirm full time"
        className="flex flex-col gap-3 border-t border-border pt-5"
      >
        {problems.length > 0 && (
          <ul className="flex flex-col gap-1">
            {problems.map((problem) => (
              <li key={problem} className="flex items-start gap-2 text-[15px] text-warning">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {problem}
              </li>
            ))}
          </ul>
        )}
        {match.next && (
          <p className="text-[15px] text-text-muted">
            The winner goes to {match.next.label} as the {match.next.side} team.
          </p>
        )}
        <ConsoleError error={error} onRetry={retry} />
        <Button type="button" size="lg" disabled={pending || problems.length > 0} onClick={confirm}>
          {pending ? <Loader2 aria-hidden className="animate-spin" /> : <Check aria-hidden />}
          Confirm full time
        </Button>
      </section>
    </div>
  );
}
