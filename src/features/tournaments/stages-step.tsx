"use client";

import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { TeamBadge } from "@/components/shared/team-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { groupSchema, stageSchema, type StageType } from "@/lib/validations/tournament";

import {
  addGroup,
  addStage,
  deleteGroup,
  deleteStage,
  moveStage,
  renameGroup,
  setGroupTeams,
  updateStage,
  type ActionResult,
} from "./actions";
import type { BuilderGroup, BuilderMatch, BuilderStage, BuilderTeam } from "./queries";

// Stages step (appflow.md 7 step 4; prd.md R3; step 3.3). Stages run in order; each is a league
// (one or more groups, teams assigned to each) or a knockout (its rounds come from the fixtures'
// round numbers). A new league stage starts with "Group A". Stages and groups that have fixtures
// can't be deleted, and a team with a fixture in a group stays in it.

type StagesStepProps = {
  tournamentId: string;
  stages: BuilderStage[];
  teams: BuilderTeam[];
  matches: BuilderMatch[];
};

/** Runs a builder action with a pending state, shows its error, refreshes the page after. */
function useBuilderAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function run(action: () => Promise<ActionResult>, onOk?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(
          result.error ?? Object.values(result.fieldErrors ?? {})[0] ?? "Something went wrong.",
        );
      } else {
        onOk?.();
      }
      router.refresh();
    });
  }
  return { pending, error, run, clearError: () => setError(null) };
}

const TYPE_LABEL: Record<StageType, string> = { league: "League", knockout: "Knockout" };

export function StagesStep({ tournamentId, stages, teams, matches }: StagesStepProps) {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <p className="text-[15px] text-text-muted">
        League only: one league stage with one group. Groups and knockouts: a league stage with
        groups, then a knockout stage. Straight knockout: one knockout stage.
      </p>
      {stages.length === 0 ? (
        <EmptyState message="No stages yet. Add the first one below." />
      ) : (
        <ol className="flex flex-col gap-4">
          {stages.map((stage, index) => (
            <li key={stage.id}>
              <StageCard
                tournamentId={tournamentId}
                stage={stage}
                position={index + 1}
                isFirst={index === 0}
                isLast={index === stages.length - 1}
                teams={teams}
                fixtureCount={matches.filter((match) => match.stageId === stage.id).length}
                matches={matches}
              />
            </li>
          ))}
        </ol>
      )}
      <AddStageForm tournamentId={tournamentId} suggestLeague={stages.length === 0} />
    </div>
  );
}

function StageCard({
  tournamentId,
  stage,
  position,
  isFirst,
  isLast,
  teams,
  fixtureCount,
  matches,
}: {
  tournamentId: string;
  stage: BuilderStage;
  position: number;
  isFirst: boolean;
  isLast: boolean;
  teams: BuilderTeam[];
  fixtureCount: number;
  matches: BuilderMatch[];
}) {
  const { pending, error, run } = useBuilderAction();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [name, setName] = useState(stage.name);
  const [type, setType] = useState<StageType>(stage.type);
  const [fieldError, setFieldError] = useState<string | null>(null);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = stageSchema.safeParse({ name, type });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0].message);
      return;
    }
    setFieldError(null);
    run(
      () => updateStage(tournamentId, stage.id, parsed.data),
      () => setEditing(false),
    );
  }

  const headingId = `stage-${stage.id}`;
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-raised font-display font-bold tabular-nums"
          >
            {position}
          </span>
          <div className="min-w-0">
            <h3 id={headingId} className="font-display text-lg leading-6 font-bold break-words">
              <span className="sr-only">Stage {position}: </span>
              {stage.name}
            </h3>
            <p className="text-[13px] text-text-muted">
              {TYPE_LABEL[stage.type]}
              {stage.type === "league" &&
                ` · ${stage.groups.length} group${stage.groups.length === 1 ? "" : "s"}`}
              {fixtureCount > 0 && ` · ${fixtureCount} fixture${fixtureCount === 1 ? "" : "s"}`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Move ${stage.name} up`}
            disabled={pending || isFirst}
            onClick={() => run(() => moveStage(tournamentId, stage.id, "up"))}
          >
            <ArrowUp aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Move ${stage.name} down`}
            disabled={pending || isLast}
            onClick={() => run(() => moveStage(tournamentId, stage.id, "down"))}
          >
            <ArrowDown aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Edit ${stage.name}`}
            aria-expanded={editing}
            disabled={pending}
            onClick={() => {
              setEditing((open) => !open);
              setName(stage.name);
              setType(stage.type);
              setFieldError(null);
            }}
          >
            <Pencil aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete ${stage.name}`}
            disabled={pending || fixtureCount > 0}
            title={fixtureCount > 0 ? "Delete its fixtures first" : undefined}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      </div>

      {confirmDelete && (
        <div
          role="alertdialog"
          aria-label={`Delete ${stage.name}?`}
          className="flex flex-wrap items-center gap-3 rounded-md border border-loss/40 bg-loss/10 px-4 py-3"
        >
          <p className="flex-1 text-[15px]">
            Delete {stage.name}
            {stage.groups.length > 0 && " and its groups"}?
          </p>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() =>
              run(
                () => deleteStage(tournamentId, stage.id),
                () => setConfirmDelete(false),
              )
            }
          >
            Delete
          </Button>
          <Button type="button" variant="outline" onClick={() => setConfirmDelete(false)}>
            Keep
          </Button>
        </div>
      )}

      {editing && (
        <form
          onSubmit={save}
          noValidate
          className="flex flex-col gap-4 rounded-md bg-surface-raised p-3"
        >
          <StageFields
            idPrefix={`edit-${stage.id}`}
            name={name}
            type={type}
            onName={setName}
            onType={setType}
            error={fieldError}
            knockoutLocked={stage.type === "league" && stage.groups.length > 0}
            disabled={pending}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 aria-hidden className="animate-spin" />}
              Save stage
            </Button>
            <Button type="button" variant="outline" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="text-[15px] text-loss">
          {error}
        </p>
      )}

      {stage.type === "league" ? (
        <div className="flex flex-col gap-3">
          {stage.groups.map((group) => (
            <GroupBlock
              key={group.id}
              tournamentId={tournamentId}
              group={group}
              stage={stage}
              teams={teams}
              fixtureCount={matches.filter((match) => match.groupId === group.id).length}
            />
          ))}
          <div>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => run(() => addGroup(tournamentId, stage.id))}
            >
              <Plus aria-hidden />
              Add group
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-[15px] text-text-muted">
          Knockout rounds come from the fixtures: give each one a round number (1 = first round) and
          a label such as Semi-final 1. Fixtures can leave teams TBD and send their winner on.
        </p>
      )}
    </section>
  );
}

function GroupBlock({
  tournamentId,
  group,
  stage,
  teams,
  fixtureCount,
}: {
  tournamentId: string;
  group: BuilderGroup;
  stage: BuilderStage;
  teams: BuilderTeam[];
  fixtureCount: number;
}) {
  const { pending, error, run } = useBuilderAction();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(group.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const inGroup = new Set(group.teamIds);
  const otherGroup = new Map<string, string>();
  for (const other of stage.groups) {
    if (other.id === group.id) continue;
    for (const teamId of other.teamIds) otherGroup.set(teamId, other.name);
  }

  function toggle(teamId: string) {
    const next = inGroup.has(teamId)
      ? group.teamIds.filter((id) => id !== teamId)
      : [...group.teamIds, teamId];
    run(() => setGroupTeams(tournamentId, group.id, next));
  }

  function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = groupSchema.safeParse({ name });
    if (!parsed.success) {
      setNameError(parsed.error.issues[0].message);
      return;
    }
    setNameError(null);
    run(
      () => renameGroup(tournamentId, group.id, parsed.data.name),
      () => setRenaming(false),
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-border p-3" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {renaming ? (
          <form onSubmit={rename} noValidate className="flex flex-wrap items-end gap-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor={`group-${group.id}`} className="sr-only">
                Group name
              </Label>
              <Input
                id={`group-${group.id}`}
                value={name}
                maxLength={40}
                className="w-44"
                onChange={(event) => setName(event.target.value)}
                aria-invalid={nameError ? true : undefined}
              />
            </div>
            <Button type="submit" disabled={pending}>
              Save
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Cancel"
              onClick={() => setRenaming(false)}
            >
              <X aria-hidden />
            </Button>
            {nameError && <p className="w-full text-[13px] text-loss">{nameError}</p>}
          </form>
        ) : (
          <h4 className="font-display font-bold">
            {group.name}{" "}
            <span className="font-sans text-[13px] font-normal text-text-muted">
              {group.teamIds.length} team{group.teamIds.length === 1 ? "" : "s"}
              {fixtureCount > 0 && ` · ${fixtureCount} fixture${fixtureCount === 1 ? "" : "s"}`}
            </span>
          </h4>
        )}
        {!renaming && (
          <div className="flex gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Rename ${group.name}`}
              disabled={pending}
              onClick={() => {
                setName(group.name);
                setRenaming(true);
              }}
            >
              <Pencil aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Delete ${group.name}`}
              disabled={pending || fixtureCount > 0}
              title={fixtureCount > 0 ? "Delete its fixtures first" : undefined}
              onClick={() => run(() => deleteGroup(tournamentId, group.id))}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        )}
      </div>
      {teams.length === 0 ? (
        <p className="text-[15px] text-text-muted">
          Add teams to the tournament first (Teams step).
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2" aria-label={`Teams in ${group.name}`}>
          {teams.map((team) => {
            const pressed = inGroup.has(team.id);
            const elsewhere = otherGroup.get(team.id);
            return (
              <li key={team.id}>
                <button
                  type="button"
                  aria-pressed={pressed}
                  disabled={pending || Boolean(elsewhere)}
                  onClick={() => toggle(team.id)}
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-full border px-3 pr-4 text-[15px] font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50",
                    pressed
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-text-muted hover:text-text",
                  )}
                >
                  <TeamBadge
                    name={team.name}
                    shortName={team.shortName}
                    logoUrl={team.logoUrl}
                    color={team.color}
                    size={20}
                  />
                  {team.name}
                  {elsewhere && <span className="text-[13px] font-normal">({elsewhere})</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {pending && (
        <p role="status" className="flex items-center gap-2 text-[13px] text-text-muted">
          <Loader2 aria-hidden className="size-4 animate-spin" /> Saving…
        </p>
      )}
      {error && (
        <p role="alert" className="text-[15px] text-loss">
          {error}
        </p>
      )}
    </div>
  );
}

function StageFields({
  idPrefix,
  name,
  type,
  onName,
  onType,
  error,
  knockoutLocked = false,
  disabled,
}: {
  idPrefix: string;
  name: string;
  type: StageType;
  onName: (value: string) => void;
  onType: (value: StageType) => void;
  error: string | null;
  knockoutLocked?: boolean;
  disabled?: boolean;
}) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label
          htmlFor={`${idPrefix}-name`}
          className="text-[13px] font-medium tracking-[0.04em] uppercase"
        >
          Stage name
        </Label>
        <Input
          id={`${idPrefix}-name`}
          value={name}
          maxLength={60}
          placeholder="Group stage"
          disabled={disabled}
          onChange={(event) => onName(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${idPrefix}-error` : undefined}
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[13px] font-medium tracking-[0.04em] uppercase">Format</legend>
        <div className="flex flex-wrap gap-2">
          {(["league", "knockout"] as const).map((option) => {
            const locked = option === "knockout" && knockoutLocked;
            return (
              <label
                key={option}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-[15px] font-medium has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  type === option
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-text-muted",
                  locked && "cursor-not-allowed opacity-50",
                )}
              >
                <input
                  type="radio"
                  name={`${idPrefix}-type`}
                  value={option}
                  className="sr-only"
                  checked={type === option}
                  disabled={disabled || locked}
                  onChange={() => onType(option)}
                />
                {TYPE_LABEL[option]}
              </label>
            );
          })}
        </div>
        {knockoutLocked && (
          <p className="text-xs text-text-muted">
            Delete the groups to make this a knockout stage.
          </p>
        )}
      </fieldset>
      {error && (
        <p id={`${idPrefix}-error`} className="text-[13px] text-loss">
          {error}
        </p>
      )}
    </>
  );
}

function AddStageForm({
  tournamentId,
  suggestLeague,
}: {
  tournamentId: string;
  suggestLeague: boolean;
}) {
  const { pending, error, run } = useBuilderAction();
  const [name, setName] = useState(suggestLeague ? "Group stage" : "");
  const [type, setType] = useState<StageType>(suggestLeague ? "league" : "knockout");
  const [fieldError, setFieldError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = stageSchema.safeParse({ name, type });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0].message);
      return;
    }
    setFieldError(null);
    run(
      () => addStage(tournamentId, parsed.data),
      () => {
        setName("");
        setType("knockout");
      },
    );
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-labelledby="add-stage-heading"
      className="flex flex-col gap-4 rounded-lg border border-dashed border-border p-4"
    >
      <h3 id="add-stage-heading" className="font-display text-lg font-bold">
        Add a stage
      </h3>
      <StageFields
        idPrefix="new-stage"
        name={name}
        type={type}
        onName={setName}
        onType={setType}
        error={fieldError}
        disabled={pending}
      />
      {error && (
        <p role="alert" className="text-[15px] text-loss">
          {error}
        </p>
      )}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 aria-hidden className="animate-spin" /> : <Plus aria-hidden />}
          Add stage
        </Button>
      </div>
    </form>
  );
}
