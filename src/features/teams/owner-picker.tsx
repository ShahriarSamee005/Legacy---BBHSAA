"use client";

import { useId, type ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { searchPeople, type PersonSearchResult } from "@/features/people/actions";
import { PersonSearch, PersonSearchRow } from "@/features/people/person-search";
import { cn } from "@/lib/utils";
import type { NewOwnerFormValues } from "@/lib/validations/team";

// Owner for "Create team" (appflow.md 4b): search existing people, or create an unclaimed owner
// (name required; batch and phone optional) via admin_create_person. Controlled by the sheet.

export type OwnerChoice =
  { mode: "existing"; person: PersonSearchResult | null } | ({ mode: "new" } & NewOwnerFormValues);

export type OwnerErrors = Partial<Record<"owner" | `owner.${keyof NewOwnerFormValues}`, string>>;

export const EMPTY_NEW_OWNER: NewOwnerFormValues = { fullName: "", batchYear: "", phone: "" };

type OwnerPickerProps = {
  value: OwnerChoice;
  onChange: (next: OwnerChoice) => void;
  errors?: OwnerErrors;
  disabled?: boolean;
  /** Runs the person search; defaults to the searchPeople server action. */
  search?: (query: string) => Promise<PersonSearchResult[]>;
};

const MODES = [
  { mode: "existing", label: "Existing person" },
  { mode: "new", label: "New unclaimed owner" },
] as const;

export function OwnerPicker({
  value,
  onChange,
  errors = {},
  disabled,
  search = searchPeople,
}: OwnerPickerProps) {
  const id = useId();
  const ownerError = errors.owner;

  return (
    <fieldset className="flex min-w-0 flex-col gap-3" disabled={disabled}>
      <legend className="mb-2 text-[13px] font-medium tracking-[0.04em] uppercase">Owner</legend>

      <div
        role="radiogroup"
        aria-label="Owner"
        className="grid grid-cols-2 gap-1 rounded-md border border-border bg-surface p-1"
      >
        {MODES.map((option) => {
          const checked = value.mode === option.mode;
          return (
            <button
              key={option.mode}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => {
                if (checked) return;
                onChange(
                  option.mode === "existing"
                    ? { mode: "existing", person: null }
                    : { mode: "new", ...EMPTY_NEW_OWNER },
                );
              }}
              className={cn(
                "min-h-11 rounded-sm px-2 text-[15px] font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                checked ? "bg-primary text-primary-foreground" : "text-text-muted hover:text-text",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {value.mode === "existing" ? (
        value.person ? (
          <div className="flex items-center gap-2 rounded-lg border border-border bg-surface p-3">
            <PersonSearchRow person={value.person} />
            <Button
              type="button"
              variant="outline"
              onClick={() => onChange({ mode: "existing", person: null })}
            >
              Change
            </Button>
          </div>
        ) : (
          <PersonSearch
            search={search}
            label="Search for the owner"
            placeholder="Search people by name"
            onSelect={(person) => onChange({ mode: "existing", person })}
            invalid={!!ownerError}
            describedBy={ownerError ? `${id}-owner-error` : `${id}-owner-hint`}
            disabled={disabled}
          />
        )
      ) : (
        <div className="flex flex-col gap-4">
          <NewOwnerField
            id={`${id}-name`}
            label="Full name"
            error={errors["owner.fullName"]}
            value={value.fullName}
            onChange={(fullName) => onChange({ ...value, fullName })}
            autoComplete="off"
          />
          <NewOwnerField
            id={`${id}-batch`}
            label="Batch (optional)"
            error={errors["owner.batchYear"]}
            value={value.batchYear}
            onChange={(batchYear) => onChange({ ...value, batchYear })}
            inputMode="numeric"
            maxLength={4}
            placeholder="e.g. 1998"
            className="w-32"
          />
          <NewOwnerField
            id={`${id}-phone`}
            label="Phone (optional)"
            hint="Private: only admins see it."
            error={errors["owner.phone"]}
            value={value.phone}
            onChange={(phone) => onChange({ ...value, phone })}
            type="tel"
            inputMode="tel"
            autoComplete="off"
          />
        </div>
      )}

      {ownerError ? (
        <p id={`${id}-owner-error`} className="text-[13px] text-loss">
          {ownerError}
        </p>
      ) : (
        <p id={`${id}-owner-hint`} className="text-xs text-text-muted">
          {value.mode === "existing"
            ? "Owning a team doesn't put them in the squad."
            : "Creates an unclaimed profile for an owner who won't use the app."}
        </p>
      )}
    </fieldset>
  );
}

function NewOwnerField({
  id,
  label,
  hint,
  error,
  value,
  onChange,
  className,
  ...inputProps
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
} & Omit<ComponentProps<"input">, "id" | "value" | "onChange">) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={className}
        {...inputProps}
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
