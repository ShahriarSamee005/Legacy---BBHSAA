"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { fixtureSchema, isoToDhakaLocal, type FixtureValues } from "@/lib/validations/tournament";

import type { FieldErrors } from "./actions";
import { BuilderField, describedBy } from "./details-form";
import { saveFixture } from "./fixture-actions";
import type { BuilderMatch, BuilderStage, BuilderTeam } from "./queries";

// Add or edit a fixture (appflow.md 7 step 5; prd.md R4, R5; step 3.3): stage, group (league),
// round label and number (knockout), match number, home and away team, kickoff (Bangladesh time),
// venue, and for knockout matches where the winner goes next. A knockout fixture can leave a team
// TBD; group winners are placed into those slots by hand later.

export type FixturePreset = { stageId: string; groupId: string | null };

type FixtureSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tournamentId: string;
  stages: BuilderStage[];
  teams: BuilderTeam[];
  matches: BuilderMatch[];
  /** The fixture being edited, or where a new one goes. */
  editing: BuilderMatch | null;
  preset: FixturePreset | null;
};

function valuesFor(
  editing: BuilderMatch | null,
  preset: FixturePreset | null,
  stages: BuilderStage[],
): FixtureValues {
  const stageId = editing?.stageId ?? preset?.stageId ?? stages[0]?.id ?? "";
  const stage = stages.find((item) => item.id === stageId);
  return {
    stageId,
    stageType: stage?.type ?? "league",
    groupId:
      editing?.groupId ??
      preset?.groupId ??
      (stage?.type === "league" ? (stage.groups[0]?.id ?? "") : ""),
    roundLabel: editing?.roundLabel ?? "",
    roundNo:
      editing?.roundNo != null ? String(editing.roundNo) : stage?.type === "knockout" ? "1" : "",
    matchNo: editing?.matchNo != null ? String(editing.matchNo) : "",
    homeTeamId: editing?.homeTeamId ?? "",
    awayTeamId: editing?.awayTeamId ?? "",
    kickoff: isoToDhakaLocal(editing?.kickoffAt ?? null),
    venue: editing?.venue ?? "",
    nextMatchId: editing?.nextMatchId ?? "",
    nextMatchSide: editing?.nextMatchSide ?? "",
  };
}

/** "Semi-final 1 (match 3)", "Round 2 (match 5)" … for the "winner goes to" list. */
export function matchLabel(match: BuilderMatch): string {
  const round = match.roundLabel ?? (match.roundNo ? `Round ${match.roundNo}` : "Match");
  return match.matchNo ? `${round} (match ${match.matchNo})` : round;
}

const SELECT =
  "h-11 w-full min-w-0 rounded-md border border-border bg-surface px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 aria-invalid:border-loss";

function Select({
  id,
  value,
  onChange,
  error,
  disabled,
  children,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <select
      id={id}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className={SELECT}
      {...describedBy(id, error)}
    >
      {children}
    </select>
  );
}

export function FixtureSheet(props: FixtureSheetProps) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent
        side="bottom"
        className="overflow-y-auto p-4 pb-8 data-[side=bottom]:max-h-dvh"
        aria-describedby="fixture-sheet-description"
      >
        {props.open && (
          <FixtureForm
            key={props.editing?.id ?? `${props.preset?.stageId}-${props.preset?.groupId}`}
            {...props}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function FixtureForm({
  onOpenChange,
  tournamentId,
  stages,
  teams,
  matches,
  editing,
  preset,
}: FixtureSheetProps) {
  const router = useRouter();
  const [values, setValues] = useState<FixtureValues>(() => valuesFor(editing, preset, stages));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const stage = stages.find((item) => item.id === values.stageId);
  const league = stage?.type === "league";
  const group = stage?.groups.find((item) => item.id === values.groupId);
  const teamOptions = league ? teams.filter((team) => group?.teamIds.includes(team.id)) : teams;
  const roundNo = Number(values.roundNo) || 0;
  const nextOptions = matches.filter((match) => {
    if (match.id === editing?.id || match.roundNo === null) return false;
    const matchStage = stages.find((item) => item.id === match.stageId);
    return matchStage?.type === "knockout" && match.roundNo > roundNo;
  });

  const set = (patch: Partial<FixtureValues>) => setValues((current) => ({ ...current, ...patch }));

  function changeStage(stageId: string) {
    const next = stages.find((item) => item.id === stageId);
    set({
      stageId,
      stageType: next?.type ?? "league",
      groupId: next?.type === "league" ? (next.groups[0]?.id ?? "") : "",
      roundNo: next?.type === "knockout" ? values.roundNo || "1" : "",
      homeTeamId: "",
      awayTeamId: "",
      nextMatchId: "",
      nextMatchSide: "",
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = fixtureSchema.safeParse(values);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setFormError(null);
    startTransition(async () => {
      const result = await saveFixture(tournamentId, editing?.id ?? null, values);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error ?? null);
        return;
      }
      onOpenChange(false);
      router.refresh();
    });
  }

  const id = (key: string) => `fixture-${key}`;
  return (
    <form onSubmit={submit} noValidate className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <SheetHeader className="p-0 pr-12">
        <SheetTitle className="font-display text-2xl font-bold">
          {editing ? "Edit fixture" : "Add fixture"}
        </SheetTitle>
        <SheetDescription id="fixture-sheet-description" className="text-[15px]">
          {league
            ? "Both teams come from the group."
            : "Leave a team as TBD until it's known, and say where the winner goes."}
        </SheetDescription>
      </SheetHeader>

      <div className="grid gap-5 sm:grid-cols-2">
        <BuilderField id={id("stageId")} label="Stage" error={errors.stageId}>
          <Select
            id={id("stageId")}
            value={values.stageId}
            onChange={changeStage}
            disabled={pending}
            error={errors.stageId}
          >
            {stages.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </BuilderField>
        {league ? (
          <BuilderField id={id("groupId")} label="Group" error={errors.groupId}>
            <Select
              id={id("groupId")}
              value={values.groupId}
              onChange={(groupId) => set({ groupId, homeTeamId: "", awayTeamId: "" })}
              disabled={pending}
              error={errors.groupId}
            >
              <option value="">Pick a group</option>
              {stage?.groups.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </BuilderField>
        ) : (
          <BuilderField
            id={id("roundNo")}
            label="Round number"
            hint="1 = first knockout round"
            error={errors.roundNo}
          >
            <Input
              id={id("roundNo")}
              inputMode="numeric"
              maxLength={2}
              className="w-24"
              value={values.roundNo}
              disabled={pending}
              onChange={(event) => set({ roundNo: event.target.value })}
              {...describedBy(id("roundNo"), errors.roundNo, true)}
            />
          </BuilderField>
        )}
        <BuilderField
          id={id("roundLabel")}
          label="Round label"
          hint={league ? "e.g. Matchday 1" : "e.g. Semi-final 1"}
          error={errors.roundLabel}
        >
          <Input
            id={id("roundLabel")}
            value={values.roundLabel}
            maxLength={60}
            disabled={pending}
            onChange={(event) => set({ roundLabel: event.target.value })}
            {...describedBy(id("roundLabel"), errors.roundLabel, true)}
          />
        </BuilderField>
        <BuilderField
          id={id("matchNo")}
          label="Match number"
          hint="Optional, for the order"
          error={errors.matchNo}
        >
          <Input
            id={id("matchNo")}
            inputMode="numeric"
            maxLength={3}
            className="w-24"
            value={values.matchNo}
            disabled={pending}
            onChange={(event) => set({ matchNo: event.target.value })}
            {...describedBy(id("matchNo"), errors.matchNo, true)}
          />
        </BuilderField>
        {(["homeTeamId", "awayTeamId"] as const).map((key) => (
          <BuilderField
            key={key}
            id={id(key)}
            label={key === "homeTeamId" ? "Home team" : "Away team"}
            error={errors[key]}
          >
            <Select
              id={id(key)}
              value={values[key]}
              onChange={(teamId) => set({ [key]: teamId })}
              disabled={pending}
              error={errors[key]}
            >
              <option value="">{league ? "Pick a team" : "TBD"}</option>
              {teamOptions.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </Select>
          </BuilderField>
        ))}
        <BuilderField
          id={id("kickoff")}
          label="Kickoff"
          hint="Bangladesh time. Optional."
          error={errors.kickoff}
        >
          <Input
            id={id("kickoff")}
            type="datetime-local"
            value={values.kickoff}
            disabled={pending}
            onChange={(event) => set({ kickoff: event.target.value })}
            {...describedBy(id("kickoff"), errors.kickoff, true)}
          />
        </BuilderField>
        <BuilderField id={id("venue")} label="Venue" hint="Optional" error={errors.venue}>
          <Input
            id={id("venue")}
            value={values.venue}
            maxLength={120}
            disabled={pending}
            onChange={(event) => set({ venue: event.target.value })}
            {...describedBy(id("venue"), errors.venue, true)}
          />
        </BuilderField>
      </div>

      {!league && (
        <fieldset className="flex flex-col gap-4 rounded-md border border-border p-4">
          <legend className="px-1 text-[13px] font-medium tracking-[0.04em] uppercase">
            Winner goes to
          </legend>
          <BuilderField id={id("nextMatchId")} label="Next match" error={errors.nextMatchId}>
            <Select
              id={id("nextMatchId")}
              value={values.nextMatchId}
              onChange={(nextMatchId) =>
                set({
                  nextMatchId,
                  nextMatchSide: nextMatchId ? values.nextMatchSide || "home" : "",
                })
              }
              disabled={pending}
              error={errors.nextMatchId}
            >
              <option value="">Nowhere (a final, or placed by hand)</option>
              {nextOptions.map((match) => (
                <option key={match.id} value={match.id}>
                  {matchLabel(match)}
                </option>
              ))}
            </Select>
          </BuilderField>
          {nextOptions.length === 0 && (
            <p className="text-xs text-text-muted">
              Add the later-round fixture first (for example the final, with both teams TBD).
            </p>
          )}
          {values.nextMatchId && (
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="As the">
              <span className="text-[13px] font-medium tracking-[0.04em] uppercase">As the</span>
              <div className="flex flex-wrap gap-2">
                {(["home", "away"] as const).map((side) => (
                  <label
                    key={side}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[15px] font-medium has-focus-visible:ring-2 has-focus-visible:ring-ring",
                      values.nextMatchSide === side
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-text-muted",
                    )}
                  >
                    <input
                      type="radio"
                      name="nextMatchSide"
                      value={side}
                      className="sr-only"
                      checked={values.nextMatchSide === side}
                      disabled={pending}
                      onChange={() => set({ nextMatchSide: side })}
                    />
                    {side === "home" ? "Home team" : "Away team"}
                  </label>
                ))}
              </div>
              {errors.nextMatchSide && (
                <p className="text-[13px] text-loss">{errors.nextMatchSide}</p>
              )}
            </div>
          )}
        </fieldset>
      )}

      {formError && (
        <p role="alert" className="text-[15px] text-loss">
          {formError}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader2 aria-hidden className="animate-spin" />}
          {pending ? "Saving…" : editing ? "Save fixture" : "Add fixture"}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={pending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
