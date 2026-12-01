"use client";

import { Loader2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";

import { BatchTag } from "@/components/shared/batch-tag";
import { ClaimedBadge } from "@/components/shared/claimed-badge";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { PositionPicker } from "@/features/people/position-picker";
import { CardPhotoStep, type CardPhotoStepProps } from "@/features/player-cards/card-photo-step";
import { addPlayerSchema, type AddPlayerValues } from "@/lib/validations/squad";
import type { Position } from "@/lib/validations/profile";

import {
  addUnclaimedPlayer,
  findPossibleDuplicates,
  type AddPlayerFieldErrors,
  type PossibleDuplicate,
} from "./squad-actions";

// "Add player not on app" (appflow.md 6b, design.md 9 + 11.3): name, batch, position, jersey →
// "Is this one of these?" (people in the same batch with a shared name word) → added → optional
// card photo (the same step as onboarding, in the new player's folder).

const DESKTOP = "(min-width: 768px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useIsDesktop() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

/** A full-screen sheet on phones and a dialog on desktop (like CardPhotoSheet). */
export function ResponsivePanel({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  const isDesktop = useIsDesktop();
  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-bold">{title}</DialogTitle>
            {description && (
              <DialogDescription className="text-[15px]">{description}</DialogDescription>
            )}
          </DialogHeader>
          {open && children}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="overflow-y-auto p-4 pb-8 data-[side=bottom]:h-dvh">
        <SheetHeader className="p-0 pr-12">
          <SheetTitle className="font-display text-2xl font-bold">{title}</SheetTitle>
          {description && (
            <SheetDescription className="text-[15px]">{description}</SheetDescription>
          )}
        </SheetHeader>
        {open && children}
      </SheetContent>
    </Sheet>
  );
}

type CardBase = CardPhotoStepProps["card"];

/** Card photo for an unclaimed squad player, added by a captain / owner / admin (schema.md 8). */
export function UnclaimedPhotoPanel({
  open,
  onOpenChange,
  personId,
  card,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  personId: string;
  card: CardBase;
}) {
  const router = useRouter();
  return (
    <ResponsivePanel
      open={open}
      onOpenChange={onOpenChange}
      title="Card photo"
      description={`A photo for ${card.name}'s card. He keeps it when he claims his profile.`}
    >
      <CardPhotoStep
        personId={personId}
        card={card}
        onSaved={() => {
          onOpenChange(false);
          router.refresh();
        }}
      />
    </ResponsivePanel>
  );
}

type Stage =
  | { name: "form" }
  | { name: "duplicates"; matches: PossibleDuplicate[] }
  | { name: "added"; personId: string }
  | { name: "photo"; personId: string };

const EMPTY: AddPlayerValues = { fullName: "", batchYear: "", position: "", jerseyNumber: "" };

export type AddPlayerSheetProps = {
  teamId: string;
  team: { name: string; shortName: string; logoUrl: string | null; color: string };
};

export function AddPlayerSheet({ teamId, team }: AddPlayerSheetProps) {
  const id = useId();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>({ name: "form" });
  const [values, setValues] = useState<AddPlayerValues>(EMPTY);
  const [errors, setErrors] = useState<AddPlayerFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  // Only the requests count as busy. Not a transition: that stays pending until the server's page
  // refresh lands, which blocked closing the panel ("Done") on a slow connection.
  const [busy, setBusy] = useState(false);

  function change(next: boolean) {
    if (busy) return;
    setOpen(next);
    if (!next) {
      if (stage.name !== "form") router.refresh();
      setStage({ name: "form" });
      setValues(EMPTY);
      setErrors({});
      setFormError(null);
    }
  }

  const set = (field: keyof AddPlayerValues) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  /** Step 1 → check the fields, then look for possible duplicates. */
  function check() {
    const parsed = addPlayerSchema.safeParse(values);
    if (!parsed.success) {
      const next: AddPlayerFieldErrors = {};
      for (const issue of parsed.error.issues) {
        next[issue.path[0] as keyof AddPlayerValues] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setFormError(null);
    setBusy(true);
    (async () => {
      let matches: PossibleDuplicate[] = [];
      try {
        matches = await findPossibleDuplicates(parsed.data.fullName, parsed.data.batchYear);
      } catch {
        // the check is a help, not a gate: add anyway
      }
      if (matches.length > 0) setStage({ name: "duplicates", matches });
      else await add();
      setBusy(false);
    })();
  }

  /** Adds the player; the caller handles `busy`. */
  async function add() {
    let result: Awaited<ReturnType<typeof addUnclaimedPlayer>>;
    try {
      result = await addUnclaimedPlayer(teamId, values);
    } catch {
      result = { ok: false, formError: "Something went wrong. Please try again." };
    }
    if (result.ok) {
      setStage({ name: "added", personId: result.personId });
      return;
    }
    setStage({ name: "form" });
    if (result.fieldErrors) setErrors(result.fieldErrors);
    if (result.formError) setFormError(result.formError);
  }

  const card: CardBase = {
    name: values.fullName.trim(),
    teamName: team.name,
    teamLogoUrl: team.logoUrl,
    teamShortName: team.shortName,
    teamColor: team.color,
    position: (values.position || "MID") as Position,
    rating: null,
    batchYear: /^\d{4}$/.test(values.batchYear.trim()) ? Number(values.batchYear) : null,
    stats: null,
  };

  const title =
    stage.name === "duplicates"
      ? "Is this one of these?"
      : stage.name === "photo"
        ? "Card photo"
        : "Add player not on app";

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <UserPlus aria-hidden strokeWidth={1.75} />
        Add player not on app
      </Button>
      <ResponsivePanel
        open={open}
        onOpenChange={change}
        title={title}
        description={
          stage.name === "form"
            ? "He joins the squad now as an unclaimed profile. He can claim it when he signs up."
            : undefined
        }
      >
        {stage.name === "form" && (
          <form
            noValidate
            className="flex flex-col gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              check();
            }}
          >
            {formError && (
              <p
                role="alert"
                className="rounded-md border border-loss/40 bg-loss/10 px-4 py-3 text-[15px] text-loss"
              >
                {formError}
              </p>
            )}
            <TextField
              id={`${id}-name`}
              label="Full name"
              value={values.fullName}
              onChange={set("fullName")}
              error={errors.fullName}
              autoComplete="off"
              maxLength={80}
            />
            <div className="grid grid-cols-2 gap-4">
              <TextField
                id={`${id}-batch`}
                label="Batch"
                hint="Optional, e.g. 2012"
                value={values.batchYear}
                onChange={set("batchYear")}
                error={errors.batchYear}
                inputMode="numeric"
                maxLength={4}
              />
              <TextField
                id={`${id}-jersey`}
                label="Jersey number"
                hint="Optional, 0–99"
                value={values.jerseyNumber}
                onChange={(value) => set("jerseyNumber")(value.replace(/\D/g, ""))}
                error={errors.jerseyNumber}
                inputMode="numeric"
                maxLength={2}
              />
            </div>
            <div className="flex flex-col gap-2">
              <span
                id={`${id}-position`}
                className="text-[13px] font-medium tracking-[0.04em] uppercase"
              >
                Position
              </span>
              <PositionPicker
                value={values.position as Position | ""}
                onChange={set("position")}
                invalid={!!errors.position}
                describedBy={errors.position ? `${id}-position-error` : undefined}
              />
              {errors.position && (
                <p id={`${id}-position-error`} className="text-[13px] text-loss">
                  {errors.position}
                </p>
              )}
            </div>
            <Button type="submit" size="lg" disabled={busy} className="w-full sm:w-auto">
              {busy && <Loader2 aria-hidden className="animate-spin" />}
              Add to squad
            </Button>
          </form>
        )}

        {stage.name === "duplicates" && (
          <div className="flex flex-col gap-4">
            <p className="text-[15px] text-text-muted">
              These people are already in the app. If he&apos;s one of them, don&apos;t add him
              again: invite him if he has signed up, or ask an admin.
            </p>
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
              {stage.matches.map((person) => (
                <li key={person.id} className="flex items-center gap-3 px-3 py-3">
                  <PlayerAvatar name={person.fullName} photoUrl={person.photoUrl} size={40} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{person.fullName}</span>
                    <span className="truncate text-[13px] text-text-muted">
                      {person.teamName ?? "No team"}
                    </span>
                  </span>
                  <BatchTag year={person.batchYear} />
                  <ClaimedBadge claimed={person.claimed} />
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                size="lg"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await add();
                  setBusy(false);
                }}
                className="w-full sm:w-auto"
              >
                {busy && <Loader2 aria-hidden className="animate-spin" />}
                None of these, add {values.fullName.trim().split(/\s+/)[0]}
              </Button>
              <Button
                size="lg"
                variant="outline"
                disabled={busy}
                onClick={() => setStage({ name: "form" })}
              >
                Back
              </Button>
            </div>
          </div>
        )}

        {stage.name === "added" && (
          <div className="flex flex-col gap-4">
            <p role="status" className="text-[15px]">
              <strong>{values.fullName.trim()}</strong> is in the squad.
            </p>
            <p className="text-[15px] text-text-muted">
              Add a card photo now? You can also do it later from his row.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                size="lg"
                onClick={() => setStage({ name: "photo", personId: stage.personId })}
              >
                Add card photo
              </Button>
              <Button size="lg" variant="outline" onClick={() => change(false)}>
                Done
              </Button>
            </div>
          </div>
        )}

        {stage.name === "photo" && (
          <CardPhotoStep
            personId={stage.personId}
            card={card}
            onSaved={() => change(false)}
            onSkip={() => change(false)}
          />
        )}
      </ResponsivePanel>
    </>
  );
}

function TextField({
  id,
  label,
  hint,
  error,
  value,
  onChange,
  ...input
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
} & Omit<ComponentProps<typeof Input>, "id" | "value" | "onChange">) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-[13px] font-medium tracking-[0.04em] uppercase">
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        {...input}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-[13px] text-loss">
          {error}
        </p>
      )}
    </div>
  );
}
