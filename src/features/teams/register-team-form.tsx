"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import {
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeHex } from "@/lib/utilities/color";
import { TEAM_NAME_MAX, teamDetailsSchema, type TeamFormValues } from "@/lib/validations/team";

import type { AdminCreateTeamResult, RegisterTeamResult, TeamFieldErrors } from "./actions";
import { ImageUpload, type ImageUploadHandle, type TeamImage } from "./image-upload";
import { TeamColorPicker, type ColorSample } from "./team-color-picker";
import { TeamPreview } from "./team-preview";

// /teams/register (appflow.md 4a, design.md 11.3): name, short name, logo, jersey photo, team
// colour, a live preview, and the note that an admin reviews it. The images are optional and
// travel with the fields in one submit (features/teams/actions.ts). The admin's "Create team"
// sheet (appflow.md 4b) reuses it with the owner picker as extra fields.

type TeamFormResult = RegisterTeamResult | AdminCreateTeamResult;

type RegisterTeamFormProps = {
  /** Server action. Leave out for a non-submitting preview (/dev/design). */
  action?: (formData: FormData) => Promise<TeamFormResult>;
  defaultValues?: TeamFormValues;
  /** Extra fields shown after the preview (admin: the owner picker). */
  extraFields?: ReactNode;
  /**
   * Adds the extra fields to the submit. Also runs when the team fields are invalid, so the extra
   * fields can show their own errors; return false to stop the submit.
   */
  prepareSubmit?: (formData: FormData) => boolean;
  /** Server errors for fields this form doesn't own (e.g. `owner.fullName`). */
  onExtraFieldErrors?: (errors: Record<string, string>) => void;
  /** After a successful submit. Default: the Pending state on /teams/register. */
  onSuccess?: (result: { teamId: string; imagesFailed?: string }) => void;
  /** Text above the submit button. Default: the "An admin will review this" note. */
  note?: ReactNode;
  submitLabel?: string;
  pendingLabel?: string;
  /**
   * Edit mode (manage page, Team tab): the saved logo / jersey. Removing one sends
   * `removeLogo` / `removeJersey`; a new pick replaces it.
   */
  currentLogoUrl?: string | null;
  currentJerseyUrl?: string | null;
};

const TEAM_FIELDS = new Set<string>(["name", "shortName", "primaryColor"]);

const EMPTY: TeamFormValues = { name: "", shortName: "", primaryColor: "" };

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

const subscribeNothing = () => () => {};

export function RegisterTeamForm({
  action,
  defaultValues = EMPTY,
  extraFields,
  prepareSubmit,
  onExtraFieldErrors,
  onSuccess,
  note,
  submitLabel = "Register team",
  pendingLabel = "Registering…",
  currentLogoUrl = null,
  currentJerseyUrl = null,
}: RegisterTeamFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [logo, setLogo] = useState<TeamImage | null>(null);
  const [jersey, setJersey] = useState<TeamImage | null>(null);
  // an open crop is used on submit, so a picked picture is never dropped (design.md 10.6, 2.9)
  const logoUpload = useRef<ImageUploadHandle>(null);
  const jerseyUpload = useRef<ImageUploadHandle>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [removeJersey, setRemoveJersey] = useState(false);
  const savedLogo = removeLogo ? null : currentLogoUrl;
  const savedJersey = removeJersey ? null : currentJerseyUrl;
  const [imageErrors, setImageErrors] = useState<Pick<TeamFieldErrors, "logo" | "jersey">>({});
  const ready = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

  const form = useForm<TeamFormValues>({
    defaultValues,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- zod's output type differs from the raw form values on purpose
    resolver: zodResolver(teamDetailsSchema as any) as any,
    mode: "onTouched",
  });
  const { register, control, handleSubmit, formState, setError } = form;
  const errors = formState.errors;
  const [name, shortName, primaryColor] = useWatch({
    control,
    name: ["name", "shortName", "primaryColor"],
  });

  const samples: ColorSample[] = [
    ...(logo ? [{ label: "Logo", image: logo }] : []),
    ...(jersey ? [{ label: "Jersey", image: jersey }] : []),
  ];

  type Images = { logo: TeamImage | null; jersey: TeamImage | null };

  // The submit event: first use any crop that's still open (design.md 10.6), then validate and send
  // exactly the pictures on screen.
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const [openLogo, openJersey] = await Promise.all([
      logoUpload.current?.commitPending(),
      jerseyUpload.current?.commitPending(),
    ]);
    const images: Images = { logo: openLogo ?? logo, jersey: openJersey ?? jersey };
    await handleSubmit(
      (values) => {
        if (!action) return;
        setFormError(null);
        setImageErrors({});
        const formData = new FormData();
        if (prepareSubmit && !prepareSubmit(formData)) return;
        submit(formData, values, images);
      },
      () => {
        prepareSubmit?.(new FormData());
      },
    )();
  }

  function submit(formData: FormData, values: TeamFormValues, images: Images) {
    if (!action) return;
    formData.set("name", values.name);
    formData.set("shortName", values.shortName);
    formData.set("primaryColor", values.primaryColor);

    startTransition(async () => {
      const { logo: logoImage, jersey: jerseyImage } = images;
      if (logoImage) formData.set("logo", logoImage.blob, "logo.webp");
      if (jerseyImage) formData.set("jersey", jerseyImage.blob, "jersey.webp");
      if (removeLogo && !logoImage) formData.set("removeLogo", "1");
      if (removeJersey && !jerseyImage) formData.set("removeJersey", "1");

      const result = await action(formData);
      if (result.ok) {
        if (onSuccess) {
          onSuccess({
            teamId: result.teamId,
            imagesFailed: "imagesFailed" in result ? result.imagesFailed : undefined,
          });
        } else {
          router.push(`/teams/register?submitted=${result.teamId}`);
        }
        return;
      }
      if (result.formError) setFormError(result.formError);
      const {
        logo: logoError,
        jersey: jerseyError,
        ...fieldErrors
      } = (result.fieldErrors ?? {}) as TeamFieldErrors & Record<string, string | undefined>;
      setImageErrors({ logo: logoError, jersey: jerseyError });
      const extra: Record<string, string> = {};
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (!message) continue;
        if (TEAM_FIELDS.has(field)) {
          setError(field as keyof TeamFormValues, { type: "server", message });
        } else {
          extra[field] = message;
        }
      }
      if (Object.keys(extra).length) onExtraFieldErrors?.(extra);
    });
  }

  const describe = (field: keyof TeamFormValues, hasHint = false) =>
    errors[field] ? `${field}-error` : hasHint ? `${field}-hint` : undefined;

  return (
    <form method="post" onSubmit={(event) => void onSubmit(event)} noValidate>
      <fieldset disabled={!ready} className="flex min-w-0 flex-col gap-6">
        {formError && (
          <p
            role="alert"
            className="rounded-md border border-loss/40 bg-loss/10 px-4 py-3 text-[15px] text-loss"
          >
            {formError}
          </p>
        )}

        <Field id="name" label="Team name" error={errors.name?.message}>
          <Input
            id="name"
            autoComplete="off"
            maxLength={TEAM_NAME_MAX}
            placeholder="e.g. Blue Bird Old Boys"
            aria-invalid={!!errors.name}
            aria-describedby={describe("name")}
            {...register("name")}
          />
        </Field>

        <Field
          id="shortName"
          label="Short name"
          hint="3–4 letters for scoreboards, e.g. BBOB"
          error={errors.shortName?.message}
        >
          <Input
            id="shortName"
            autoComplete="off"
            autoCapitalize="characters"
            maxLength={4}
            placeholder="e.g. BBOB"
            aria-invalid={!!errors.shortName}
            aria-describedby={describe("shortName", true)}
            className="w-32 uppercase"
            {...register("shortName")}
          />
        </Field>

        <ImageUpload
          ref={logoUpload}
          kind="logo"
          label="Logo"
          hint="Optional. Square; you can add or change it later."
          value={logo}
          onChange={setLogo}
          currentUrl={savedLogo}
          onRemoveCurrent={currentLogoUrl ? () => setRemoveLogo(true) : undefined}
          error={imageErrors.logo}
          disabled={pending}
        />

        <ImageUpload
          ref={jerseyUpload}
          kind="jersey"
          label="Jersey photo"
          hint="Optional. A photo of the match jersey; pick the team colour from it below."
          value={jersey}
          onChange={setJersey}
          currentUrl={savedJersey}
          onRemoveCurrent={currentJerseyUrl ? () => setRemoveJersey(true) : undefined}
          error={imageErrors.jersey}
          disabled={pending}
        />

        <Controller
          control={control}
          name="primaryColor"
          render={({ field }) => (
            <TeamColorPicker
              value={field.value}
              onChange={(next) => {
                field.onChange(next);
              }}
              samples={samples}
              error={errors.primaryColor?.message}
              disabled={pending}
            />
          )}
        />

        <TeamPreview
          name={name}
          shortName={shortName}
          color={normalizeHex(primaryColor)}
          logoUrl={logo?.url ?? savedLogo}
        />

        {extraFields}

        {note ?? (
          <p className="text-[15px] text-text-muted">
            An admin will review this. Your team stays pending until it&apos;s approved; then you
            can add players and appoint a captain.
          </p>
        )}

        <Button type="submit" size="lg" disabled={!ready || pending} className="w-full sm:w-auto">
          {pending ? pendingLabel : submitLabel}
        </Button>
      </fieldset>
    </form>
  );
}
