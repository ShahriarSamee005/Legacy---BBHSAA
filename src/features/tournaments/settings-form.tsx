"use client";

import { Loader2, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  tournamentSettingsSchema,
  type TournamentSettingsValues,
} from "@/lib/validations/tournament";

import { updateTournamentSettings, type FieldErrors } from "./actions";
import { BuilderField, describedBy } from "./details-form";

// Settings step (appflow.md 7 step 2; step 3.3): players on field (the first N lines of a team
// sheet start), squad size (most lines on a sheet), match length and points for a win, draw and
// loss. Players on field and squad size lock once a match has started (team sheets depend on them).

type Key = keyof TournamentSettingsValues;

const FIELDS: { key: Key; label: string; hint: string; lockable?: boolean }[] = [
  {
    key: "playersOnField",
    label: "Players on the field",
    hint: "Starters per team, e.g. 6 for futsal.",
    lockable: true,
  },
  {
    key: "squadSize",
    label: "Squad size",
    hint: "Most players on one team sheet.",
    lockable: true,
  },
  { key: "matchMinutes", label: "Match length", hint: "Minutes, for the match clock." },
  { key: "pointsWin", label: "Points for a win", hint: "Usually 3." },
  { key: "pointsDraw", label: "Points for a draw", hint: "Usually 1." },
  { key: "pointsLoss", label: "Points for a loss", hint: "Usually 0." },
];

type SettingsFormProps = {
  tournamentId: string;
  defaultValues: TournamentSettingsValues;
  locked: boolean;
  nextHref?: string;
};

export function SettingsForm({ tournamentId, defaultValues, locked, nextHref }: SettingsFormProps) {
  const router = useRouter();
  const [values, setValues] = useState(defaultValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const parsed = tournamentSettingsSchema.safeParse(values);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setFormError(null);
    startTransition(async () => {
      const result = await updateTournamentSettings(tournamentId, values);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error ?? null);
        return;
      }
      if (nextHref) router.push(nextHref);
      else {
        setSaved(true);
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex max-w-xl flex-col gap-6">
      {locked && (
        <p className="flex items-start gap-2 rounded-md border border-border bg-surface px-4 py-3 text-[15px] text-text-muted">
          <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />A match has started, so players on
          the field and squad size are fixed.
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        {FIELDS.map(({ key, label, hint, lockable }) => {
          const id = `settings-${key}`;
          return (
            <BuilderField key={key} id={id} label={label} hint={hint} error={errors[key]}>
              <Input
                id={id}
                inputMode="numeric"
                maxLength={3}
                className="w-28"
                value={values[key]}
                disabled={pending || (locked && lockable)}
                onChange={(event) => {
                  setValues({ ...values, [key]: event.target.value });
                  setSaved(false);
                }}
                {...describedBy(id, errors[key], true)}
              />
            </BuilderField>
          );
        })}
      </div>
      {formError && (
        <p role="alert" className="text-[15px] text-loss">
          {formError}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 aria-hidden className="animate-spin" />}
          {pending ? "Saving…" : nextHref ? "Save and continue" : "Save changes"}
        </Button>
        {saved && (
          <p role="status" className="text-[15px] font-medium text-success">
            Saved ✓
          </p>
        )}
      </div>
    </form>
  );
}
