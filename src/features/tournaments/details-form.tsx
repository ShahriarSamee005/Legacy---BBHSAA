"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ImageUpload, type ImageUploadHandle, type TeamImage } from "@/features/teams/image-upload";
import { tournamentSlug } from "@/lib/utilities/slug";
import {
  FIRST_SEASON,
  LAST_SEASON,
  TOURNAMENT_NAME_MAX,
  tournamentDetailsSchema,
  type TournamentDetailsValues,
} from "@/lib/validations/tournament";

import { updateTournamentDetails, type FieldErrors } from "./actions";

// Details step of the builder (appflow.md 7 step 1; design.md 11.4; step 3.3): name, season,
// dates, web address, and the optional logo (square) and banner (16:9). The create sheet reuses
// the text fields. The address is fixed once the tournament is published.

/** Label, control, hint or error: the same field layout as the team forms. */
export function BuilderField({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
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

/** aria props for an input inside a BuilderField. */
export function describedBy(id: string, error?: string, hint?: boolean) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  } as const;
}

type DetailsFieldsProps = {
  idPrefix: string;
  values: TournamentDetailsValues;
  errors: FieldErrors;
  onChange: (values: TournamentDetailsValues) => void;
  showSlug: boolean;
  /** Published: the address can't change any more. */
  slugLocked?: boolean;
  disabled?: boolean;
};

export function DetailsFields({
  idPrefix,
  values,
  errors,
  onChange,
  showSlug,
  slugLocked = false,
  disabled,
}: DetailsFieldsProps) {
  const set = (key: keyof TournamentDetailsValues) => (value: string) =>
    onChange({ ...values, [key]: value });
  const id = (key: string) => `${idPrefix}-${key}`;
  const suggestion = tournamentSlug(values.name, Number(values.seasonYear) || null);

  return (
    <div className="flex flex-col gap-5">
      <BuilderField id={id("name")} label="Name" error={errors.name}>
        <Input
          id={id("name")}
          value={values.name}
          maxLength={TOURNAMENT_NAME_MAX}
          autoComplete="off"
          placeholder="Alumni Cup"
          disabled={disabled}
          onChange={(event) => set("name")(event.target.value)}
          {...describedBy(id("name"), errors.name)}
        />
      </BuilderField>
      <BuilderField id={id("seasonYear")} label="Season" error={errors.seasonYear}>
        <Input
          id={id("seasonYear")}
          value={values.seasonYear}
          inputMode="numeric"
          min={FIRST_SEASON}
          max={LAST_SEASON}
          maxLength={4}
          className="w-32"
          disabled={disabled}
          onChange={(event) => set("seasonYear")(event.target.value)}
          {...describedBy(id("seasonYear"), errors.seasonYear)}
        />
      </BuilderField>
      <div className="grid gap-5 sm:grid-cols-2">
        <BuilderField
          id={id("startDate")}
          label="Start date"
          hint="Optional"
          error={errors.startDate}
        >
          <Input
            id={id("startDate")}
            type="date"
            value={values.startDate}
            disabled={disabled}
            onChange={(event) => set("startDate")(event.target.value)}
            {...describedBy(id("startDate"), errors.startDate, true)}
          />
        </BuilderField>
        <BuilderField id={id("endDate")} label="End date" hint="Optional" error={errors.endDate}>
          <Input
            id={id("endDate")}
            type="date"
            value={values.endDate}
            min={values.startDate || undefined}
            disabled={disabled}
            onChange={(event) => set("endDate")(event.target.value)}
            {...describedBy(id("endDate"), errors.endDate, true)}
          />
        </BuilderField>
      </div>
      {showSlug && (
        <BuilderField
          id={id("slug")}
          label="Web address"
          error={errors.slug}
          hint={
            slugLocked ? (
              "Fixed now that the tournament is published, so shared links keep working."
            ) : (
              <>
                The tournament page will be at /tournaments/{values.slug || suggestion || "…"}.
                {values.slug !== suggestion && suggestion && (
                  <>
                    {" "}
                    <button
                      type="button"
                      className="font-medium text-primary underline-offset-4 hover:underline"
                      onClick={() => set("slug")(suggestion)}
                      disabled={disabled}
                    >
                      Use {suggestion}
                    </button>
                  </>
                )}
              </>
            )
          }
        >
          <Input
            id={id("slug")}
            value={values.slug}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            readOnly={slugLocked}
            disabled={disabled}
            onChange={(event) => set("slug")(event.target.value.toLowerCase())}
            {...describedBy(id("slug"), errors.slug, true)}
          />
        </BuilderField>
      )}
    </div>
  );
}

type DetailsFormProps = {
  tournamentId: string;
  defaultValues: TournamentDetailsValues;
  published: boolean;
  logoUrl: string | null;
  bannerUrl: string | null;
  /** Draft: where "Save and continue" goes. */
  nextHref?: string;
};

export function DetailsForm({
  tournamentId,
  defaultValues,
  published,
  logoUrl,
  bannerUrl,
  nextHref,
}: DetailsFormProps) {
  const router = useRouter();
  const [values, setValues] = useState(defaultValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [logo, setLogo] = useState<TeamImage | null>(null);
  const [banner, setBanner] = useState<TeamImage | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [removeBanner, setRemoveBanner] = useState(false);
  const [pending, startTransition] = useTransition();
  const logoRef = useRef<ImageUploadHandle>(null);
  const bannerRef = useRef<ImageUploadHandle>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    // a crop that is still open counts as chosen (design.md 10.6, step 2.9)
    const pickedLogo = (await logoRef.current?.commitPending()) ?? logo;
    const pickedBanner = (await bannerRef.current?.commitPending()) ?? banner;

    const parsed = tournamentDetailsSchema.safeParse(values);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setFormError(null);

    const formData = new FormData();
    for (const [key, value] of Object.entries(values)) formData.set(key, value);
    if (pickedLogo) formData.set("logo", pickedLogo.blob, "logo.webp");
    else if (removeLogo) formData.set("removeLogo", "1");
    if (pickedBanner) formData.set("banner", pickedBanner.blob, "banner.webp");
    else if (removeBanner) formData.set("removeBanner", "1");

    startTransition(async () => {
      const result = await updateTournamentDetails(tournamentId, formData);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error ?? null);
        return;
      }
      setLogo(null);
      setBanner(null);
      setRemoveLogo(false);
      setRemoveBanner(false);
      if (nextHref) {
        router.push(nextHref, { scroll: true });
      } else {
        setSaved(true);
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex max-w-xl flex-col gap-6">
      <DetailsFields
        idPrefix="details"
        values={values}
        errors={errors}
        onChange={(next) => {
          setValues(next);
          setSaved(false);
        }}
        showSlug
        slugLocked={published}
        disabled={pending}
      />
      <ImageUpload
        ref={logoRef}
        kind="tournamentLogo"
        label="Logo"
        hint="Optional. Square, shown beside the tournament name."
        error={errors.logo}
        value={logo}
        onChange={(image) => {
          setLogo(image);
          setSaved(false);
        }}
        currentUrl={removeLogo ? null : logoUrl}
        onRemoveCurrent={() => setRemoveLogo(true)}
        disabled={pending}
      />
      <ImageUpload
        ref={bannerRef}
        kind="banner"
        label="Banner"
        hint="Optional. A wide 16:9 picture for the top of the tournament page."
        error={errors.banner}
        value={banner}
        onChange={(image) => {
          setBanner(image);
          setSaved(false);
        }}
        currentUrl={removeBanner ? null : bannerUrl}
        onRemoveCurrent={() => setRemoveBanner(true)}
        disabled={pending}
      />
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
