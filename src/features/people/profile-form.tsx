"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";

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
import { Textarea } from "@/components/ui/textarea";
import {
  createFootballIdSchema,
  updateProfileSchema,
  type ProfileFormValues,
} from "@/lib/validations/profile";

import type { ProfileActionResult } from "./actions";
import { PositionPicker } from "./position-picker";

// The football ID fields, shared by onboarding ("create") and /me ("edit"), appflow.md 2.
type ProfileFormProps = {
  mode: "create" | "edit";
  defaultValues: ProfileFormValues;
  /** Server action. Leave out for a non-submitting preview (/dev/design). */
  action?: (values: ProfileFormValues) => Promise<ProfileActionResult>;
  /**
   * Create mode with a pending claim: the name of the claimed profile. Saving first asks to
   * confirm, since creating the ID cancels the claim (appflow.md 2, design.md 11.2).
   */
  pendingClaimFor?: string;
};

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-[13px] font-medium tracking-[0.04em] uppercase">
        {label}
      </Label>
      {children}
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

/** false while server-rendered / before the page is ready, true once it runs in the browser. */
const subscribeNothing = () => () => {};

export function ProfileForm({ mode, defaultValues, action, pendingClaimFor }: ProfileFormProps) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // Fields and button stay disabled until the page is ready: typing earlier would be reset when the
  // form starts, and a click would submit the plain HTML way.
  const ready = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const schema = mode === "create" ? createFootballIdSchema : updateProfileSchema;

  const form = useForm<ProfileFormValues>({
    defaultValues,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- zod's output type differs from the raw form values on purpose
    resolver: zodResolver(schema as any) as any,
    mode: "onTouched",
  });
  const { register, control, handleSubmit, formState, setError } = form;
  const errors = formState.errors;

  const describe = (field: keyof ProfileFormValues, hasHint = false) =>
    errors[field] ? `${field}-error` : hasHint ? `${field}-hint` : undefined;

  function save() {
    if (!action) return;
    setConfirming(false);
    setFormError(null);
    setSaved(false);
    // send the raw values: the server action validates them again
    const values = form.getValues();
    startTransition(async () => {
      const result = await action(values);
      if (result.ok) {
        form.reset(values); // the saved values become the new "clean" state
        setSaved(true);
        return;
      }
      if (result.formError) setFormError(result.formError);
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        setError(field as keyof ProfileFormValues, { type: "server", message });
      }
    });
  }

  const onSubmit = handleSubmit(() => {
    if (mode === "create" && pendingClaimFor) setConfirming(true);
    else save();
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate>
      <fieldset disabled={!ready} className="flex min-w-0 flex-col gap-5">
        {formError && (
          <p
            role="alert"
            className="rounded-md border border-loss/40 bg-loss/10 px-4 py-3 text-[15px] text-loss"
          >
            {formError}
          </p>
        )}

        <Field id="fullName" label="Full name" error={errors.fullName?.message}>
          <Input
            id="fullName"
            autoComplete="name"
            aria-invalid={!!errors.fullName}
            aria-describedby={describe("fullName")}
            {...register("fullName")}
          />
        </Field>

        <Field id="nickname" label="Nickname" hint="Optional" error={errors.nickname?.message}>
          <Input
            id="nickname"
            autoComplete="nickname"
            aria-invalid={!!errors.nickname}
            aria-describedby={describe("nickname", true)}
            {...register("nickname")}
          />
        </Field>

        <Field
          id="batchYear"
          label="Batch"
          hint="Your school batch year. Optional"
          error={errors.batchYear?.message}
        >
          <Input
            id="batchYear"
            inputMode="numeric"
            maxLength={4}
            placeholder="e.g. 2012"
            aria-invalid={!!errors.batchYear}
            aria-describedby={describe("batchYear", true)}
            {...register("batchYear")}
          />
        </Field>

        <div className="flex flex-col gap-2">
          <span id="position-label" className="text-[13px] font-medium tracking-[0.04em] uppercase">
            Position
          </span>
          <Controller
            control={control}
            name="position"
            render={({ field }) => (
              <PositionPicker
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  field.onBlur();
                }}
                invalid={!!errors.position}
                describedBy={errors.position ? "position-error" : undefined}
              />
            )}
          />
          {errors.position && (
            <p id="position-error" className="text-[13px] text-loss">
              {errors.position.message}
            </p>
          )}
        </div>

        {mode === "edit" && (
          <Field
            id="bio"
            label="Bio"
            hint="Optional, up to 300 characters"
            error={errors.bio?.message}
          >
            <Textarea
              id="bio"
              maxLength={300}
              aria-invalid={!!errors.bio}
              aria-describedby={describe("bio", true)}
              {...register("bio")}
            />
          </Field>
        )}

        <Field
          id="phone"
          label="Phone"
          hint="Optional. Only you and the admins can see it."
          error={errors.phone?.message}
        >
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            placeholder="e.g. +880 1712-345678"
            aria-invalid={!!errors.phone}
            aria-describedby={describe("phone", true)}
            {...register("phone")}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button type="submit" size="lg" disabled={!ready || pending} className="w-full sm:w-auto">
            {pending ? "Saving…" : mode === "create" ? "Create my football ID" : "Save changes"}
          </Button>
          <p role="status" className="text-[15px] text-success">
            {saved && !formState.isDirty ? "Saved ✓" : ""}
          </p>
        </div>
      </fieldset>

      {pendingClaimFor && (
        <Dialog open={confirming} onOpenChange={setConfirming}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold">Create your own ID?</DialogTitle>
              <DialogDescription className="text-[15px]">
                This cancels your claim for {pendingClaimFor}. If you really are that player, an
                admin can merge the two profiles later.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
                Keep my claim
              </Button>
              <Button type="button" onClick={save}>
                Create my ID
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </form>
  );
}
