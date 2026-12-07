"use client";

import { Loader2, Undo2 } from "lucide-react";
import { useState } from "react";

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
import { needsOutlineOnNavy, readableTextOn } from "@/lib/utilities/color";
import { matchMinute, MINUTE_MAX } from "@/lib/utilities/match-clock";
import { EVENT_LABELS, type EventType } from "@/lib/validations/match";

import { deleteEvent, recordEvent } from "./actions";
import { useNow } from "./console-header";
import { describeEvent } from "./event-timeline";
import { ConsoleError, useConsoleAction } from "./match-console";
import { PlayerPicker } from "./player-picker";
import type { ConsoleMatch, ConsoleTeam } from "./queries";

// EventPad (design.md 10.7; appflow.md 8c; prd.md M6; step 3.4). Two columns in the team colours
// (text colour per design.md 3.4), each acting on that team's players: Goal (scorer, then an
// optional assist), Own goal (the player who put it in his own net; the other team scores),
// Yellow, Red. The minute comes from the match clock and can be changed before saving. Undo
// removes the last event after a confirm.

type Flow = {
  team: ConsoleTeam;
  type: EventType;
  step: "player" | "assist" | "confirm";
  personId: string | null;
  assistId: string | null;
  minute: string;
};

const BUTTONS: { type: EventType; label: string }[] = [
  { type: "goal", label: "Goal" },
  { type: "own_goal", label: "Own goal" },
  { type: "yellow_card", label: "Yellow" },
  { type: "red_card", label: "Red" },
];

type EventPadProps = {
  match: ConsoleMatch;
  home: ConsoleTeam;
  away: ConsoleTeam;
  offset: number;
};

export function EventPad({ match, home, away, offset }: EventPadProps) {
  const { pending, error, run } = useConsoleAction();
  const [flow, setFlow] = useState<Flow | null>(null);
  const [undoOpen, setUndoOpen] = useState(false);
  const last = match.events[match.events.length - 1];
  // the clock's current time (ticks every few seconds), for the minute of a new event
  const now = useNow();

  function begin(team: ConsoleTeam, type: EventType) {
    const minute = now === null ? null : matchMinute(match.startedAt, now, offset);
    setFlow({
      team,
      type,
      step: "player",
      personId: null,
      assistId: null,
      minute: minute ? String(minute) : "",
    });
  }

  function pick(personId: string | null) {
    if (!flow) return;
    if (flow.step === "player") {
      setFlow({ ...flow, personId, step: flow.type === "goal" ? "assist" : "confirm" });
    } else if (flow.step === "assist") {
      setFlow({ ...flow, assistId: personId, step: "confirm" });
    }
  }

  const minuteValue = flow ? Number(flow.minute) : NaN;
  const minuteOk =
    !flow ||
    flow.minute.trim() === "" ||
    (/^\d{1,3}$/.test(flow.minute.trim()) && minuteValue <= MINUTE_MAX);

  function save() {
    if (!flow?.personId || !minuteOk) return;
    const current = flow;
    run(
      (operationKey) =>
        recordEvent(
          match.id,
          current.team.id,
          {
            type: current.type,
            personId: current.personId!,
            assistPersonId: current.assistId,
            minute: current.minute.trim() === "" ? null : Number(current.minute),
          },
          operationKey,
        ),
      () => setFlow(null),
    );
  }

  const nameOf = (personId: string | null) =>
    flow?.team.lineup.find((line) => line.personId === personId)?.fullName ?? "";

  return (
    <section aria-label="Record an event" className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        {[home, away].map((team) => {
          const text = readableTextOn(team.color);
          const outline = needsOutlineOnNavy(team.color);
          return (
            <div key={team.id} className="flex flex-col gap-2" role="group" aria-label={team.name}>
              <p className="truncate text-center text-[13px] font-semibold text-text-muted">
                {team.shortName}
              </p>
              {BUTTONS.map((button) => (
                <button
                  key={button.type}
                  type="button"
                  disabled={pending}
                  onClick={() => begin(team, button.type)}
                  aria-label={`${button.label}, ${team.name}`}
                  className="flex min-h-14 items-center justify-center gap-2 rounded-md px-2 font-display text-lg font-bold focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none active:translate-y-px disabled:opacity-50"
                  style={{
                    background: team.color,
                    color: text,
                    boxShadow: outline ? "inset 0 0 0 1px rgba(255,255,255,.35)" : undefined,
                  }}
                >
                  {button.type === "yellow_card" && (
                    <span aria-hidden className="h-5 w-3.5 rounded-[2px] bg-yellow-card" />
                  )}
                  {button.type === "red_card" && (
                    <span aria-hidden className="h-5 w-3.5 rounded-[2px] bg-red-card" />
                  )}
                  {button.label}
                </button>
              ))}
            </div>
          );
        })}
      </div>

      <ConsoleError error={error} />
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={pending || !last}
        onClick={() => setUndoOpen(true)}
      >
        {pending ? <Loader2 aria-hidden className="animate-spin" /> : <Undo2 aria-hidden />}
        Undo last event
      </Button>

      <PlayerPicker
        open={flow !== null}
        onOpenChange={(open) => !open && !pending && setFlow(null)}
        title={
          flow
            ? flow.step === "assist"
              ? "Who assisted?"
              : flow.step === "confirm"
                ? `${EVENT_LABELS[flow.type]}, ${flow.team.shortName}`
                : flow.type === "own_goal"
                  ? `Own goal: which ${flow.team.shortName} player?`
                  : `${EVENT_LABELS[flow.type]}: which ${flow.team.shortName} player?`
            : ""
        }
        description={
          flow?.type === "own_goal" && flow.step === "player" ? "The other team scores." : undefined
        }
        players={flow?.team.lineup ?? []}
        exclude={flow?.step === "assist" && flow.personId ? [flow.personId] : []}
        noneLabel={flow?.step === "assist" ? "No assist" : undefined}
        onPick={pick}
      >
        {flow?.step === "confirm" ? (
          <div className="flex flex-col gap-4">
            <p className="text-[15px]">
              {flow.type === "goal" ? "Scorer" : "Player"}: <strong>{nameOf(flow.personId)}</strong>
              {flow.type === "goal" && (
                <>
                  <br />
                  Assist: <strong>{flow.assistId ? nameOf(flow.assistId) : "none"}</strong>
                </>
              )}
            </p>
            <div className="flex flex-col gap-2">
              <Label
                htmlFor="event-minute"
                className="text-[13px] font-medium tracking-[0.04em] uppercase"
              >
                Minute
              </Label>
              <Input
                id="event-minute"
                inputMode="numeric"
                maxLength={3}
                className="h-14 w-28 text-lg"
                value={flow.minute}
                onChange={(event) => setFlow({ ...flow, minute: event.target.value })}
                aria-invalid={minuteOk ? undefined : true}
              />
              <p className="text-xs text-text-muted">
                From the match clock. Leave empty if you don&apos;t know.
              </p>
            </div>
            <ConsoleError error={error} />
            <div className="flex flex-wrap gap-3">
              <Button type="button" size="lg" disabled={pending || !minuteOk} onClick={save}>
                {pending && <Loader2 aria-hidden className="animate-spin" />}
                Save {EVENT_LABELS[flow.type].toLowerCase()}
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={pending}
                onClick={() => setFlow({ ...flow, step: "player", personId: null, assistId: null })}
              >
                Change player
              </Button>
            </div>
          </div>
        ) : undefined}
      </PlayerPicker>

      <Dialog open={undoOpen} onOpenChange={(open) => !pending && setUndoOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Undo the last event?</DialogTitle>
            <DialogDescription>
              {last ? describeEvent(last, match) : "There's nothing to undo."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setUndoOpen(false)}>
              Keep it
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending || !last}
              onClick={() =>
                last &&
                run(
                  (operationKey) => deleteEvent(match.id, last.id, operationKey),
                  () => setUndoOpen(false),
                )
              }
            >
              {pending && <Loader2 aria-hidden className="animate-spin" />}
              Undo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
