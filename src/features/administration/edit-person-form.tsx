"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PositionPicker } from "@/features/people/position-picker";
import { REASON_MAX } from "@/lib/validations/moderation";
import { adminPersonSchema, type AdminPersonFormValues } from "@/lib/validations/profile";

import type { EditPersonResult } from "./edit-person-actions";

// Admin Edit person (appflow.md 13e, design.md 11.4; step 5.2): the /me fields (position and bio
// only with a football ID), phone, and a reason for the audit log. Save returns to /admin/people.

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

export function EditPersonForm({
  hasFootballId,
  defaultValues,
  action,
}: {
  hasFootballId: boolean;
  defaultValues: AdminPersonFormValues;
  /** The bound server action; leave out on /dev/design. Redirects on success. */
  action?: (values: AdminPersonFormValues) => Promise<EditPersonResult>;
}) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<AdminPersonFormValues>({
    defaultValues,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- zod's output type differs from the raw form values on purpose
    resolver: zodResolver(adminPersonSchema(hasFootballId) as any) as any,
    mode: "onTouched",
  });
  const { register, control, handleSubmit, formState, setError } = form;
  const errors = formState.errors;
  const describe = (field: keyof AdminPersonFormValues, hasHint = false) =>
    errors[field] ? `${field}-error` : hasHint ? `${field}-hint` : undefined;

  const onSubmit = handleSubmit(() => {
    if (!action) return;
    setFormError(null);
    const values = form.getValues();
    startTransition(async () => {
      const result = await action(values);
      if (!result) return; // redirected
      if (result.formError) setFormError(result.formError);
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        setError(field as keyof AdminPersonFormValues, { type: "server", message });
      }
    });
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-5">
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
          aria-invalid={!!errors.fullName}
          aria-describedby={describe("fullName")}
          {...register("fullName")}
        />
      </Field>

      <Field id="nickname" label="Nickname" hint="Optional" error={errors.nickname?.message}>
        <Input
          id="nickname"
          aria-invalid={!!errors.nickname}
          aria-describedby={describe("nickname", true)}
          {...register("nickname")}
        />
      </Field>

      <Field
        id="batchYear"
        label="Batch"
        hint="School batch year. Optional"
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

      {hasFootballId ? (
        <>
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium tracking-[0.04em] uppercase">Position</span>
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
        </>
      ) : (
        <p className="rounded-md bg-muted px-3 py-2 text-[13px] text-text-muted">
          No football ID, so no position or bio. He gets one when he claims this profile.
        </p>
      )}

      <Field
        id="phone"
        label="Phone"
        hint="Optional. Only the player and admins see it."
        error={errors.phone?.message}
      >
        <Input
          id="phone"
          type="tel"
          placeholder="e.g. +880 1712-345678"
          aria-invalid={!!errors.phone}
          aria-describedby={describe("phone", true)}
          {...register("phone")}
        />
      </Field>

      <Field
        id="reason"
        label="Reason"
        hint="Kept in the audit log. Only admins see it."
        error={errors.reason?.message}
      >
        <Textarea
          id="reason"
          maxLength={REASON_MAX}
          aria-invalid={!!errors.reason}
          aria-describedby={describe("reason", true)}
          className="min-h-20"
          {...register("reason")}
        />
      </Field>

      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto sm:self-start">
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
