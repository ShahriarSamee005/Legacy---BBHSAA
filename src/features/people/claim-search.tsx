"use client";

import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useId, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CLAIM_MESSAGE_MAX } from "@/lib/validations/claim";
import { currentYear, type Position } from "@/lib/validations/profile";

import type { PersonSearchOptions, PersonSearchResult } from "./actions";
import { submitClaim, type ClaimFieldErrors } from "./claim-actions";
import { PersonSearch, PersonSearchRow } from "./person-search";
import { PositionPicker } from "./position-picker";

// Onboarding step 1 (appflow.md 2 "claim an existing profile", design.md 11.2): "Has someone
// already added you?" Search unclaimed profiles by name with an optional batch filter → This is
// me → optional message (+ position when the profile has none) → Send claim request.

type ClaimSearchProps = {
  /** Runs the search; normally searchPeople (the dev gallery passes sample data). */
  search: (query: string, options: PersonSearchOptions) => Promise<PersonSearchResult[]>;
  /** Where "Create my football ID" goes. */
  createHref: string;
  /** false in the /dev/design gallery */
  canSubmit?: boolean;
};

const FIRST_BATCH = 1961;

export function ClaimSearch({ search, createHref, canSubmit = true }: ClaimSearchProps) {
  const id = useId();
  const router = useRouter();
  const [batch, setBatch] = useState<number | null>(null);
  const [picked, setPicked] = useState<PersonSearchResult | null>(null);
  const [message, setMessage] = useState("");
  const [position, setPosition] = useState<Position | "">("");
  const [fieldErrors, setFieldErrors] = useState<ClaimFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, startSend] = useTransition();

  const runSearch = useCallback(
    (query: string) => search(query, { unclaimedOnly: true, batch }),
    [search, batch],
  );
  const years = Array.from(
    { length: currentYear() - FIRST_BATCH + 1 },
    (_, index) => currentYear() - index,
  );
  const needsPosition = picked !== null && !picked.hasFootballProfile;

  function back() {
    setPicked(null);
    setMessage("");
    setPosition("");
    setFieldErrors({});
    setFormError(null);
  }

  function send() {
    if (!picked) return;
    if (needsPosition && position === "") {
      setFieldErrors({ position: "Pick your position." });
      return;
    }
    setFieldErrors({});
    setFormError(null);
    if (!canSubmit) return;
    startSend(async () => {
      const result = await submitClaim({
        personId: picked.id,
        message,
        position: needsPosition && position !== "" ? position : null,
      });
      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(result.error ?? null);
        return;
      }
      router.refresh(); // the page now shows the wait screen
    });
  }

  if (picked) {
    return (
      <section aria-labelledby={`${id}-claim`} className="flex flex-col gap-5">
        <button
          type="button"
          onClick={back}
          disabled={sending}
          className="flex min-h-11 items-center gap-1 self-start text-[15px] text-primary hover:underline disabled:opacity-50"
        >
          <ArrowLeft aria-hidden className="size-4" /> Back to search
        </button>
        <h2 id={`${id}-claim`} className="font-display text-xl font-bold">
          Is this you?
        </h2>
        <div className="flex rounded-lg border border-border bg-surface p-3">
          <PersonSearchRow person={picked} />
        </div>

        <div className="flex flex-col gap-2">
          <Label
            htmlFor={`${id}-message`}
            className="text-[13px] font-medium tracking-[0.04em] uppercase"
          >
            Message (optional)
          </Label>
          <Textarea
            id={`${id}-message`}
            value={message}
            maxLength={CLAIM_MESSAGE_MAX}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="e.g. I'm Rahim from batch 2012, I play left back"
            aria-invalid={!!fieldErrors.message}
            aria-describedby={`${id}-message-hint`}
            className="min-h-24"
            disabled={sending}
          />
          <p
            id={`${id}-message-hint`}
            className={fieldErrors.message ? "text-[13px] text-loss" : "text-xs text-text-muted"}
          >
            {fieldErrors.message ?? "Helps the captain or admin know it's really you."}
          </p>
        </div>

        {needsPosition && (
          <div className="flex flex-col gap-2">
            <p
              id={`${id}-position-label`}
              className="text-[13px] font-medium tracking-[0.04em] uppercase"
            >
              Your position
            </p>
            <PositionPicker
              value={position}
              onChange={setPosition}
              invalid={!!fieldErrors.position}
              describedBy={`${id}-position-hint`}
              disabled={sending}
            />
            <p
              id={`${id}-position-hint`}
              className={fieldErrors.position ? "text-[13px] text-loss" : "text-xs text-text-muted"}
            >
              {fieldErrors.position ?? "This profile has no position yet. You can change it later."}
            </p>
          </div>
        )}

        {formError && (
          <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-[15px] text-loss">
            {formError}
          </p>
        )}

        <Button
          size="lg"
          onClick={send}
          disabled={sending}
          className="w-full sm:w-auto sm:self-start"
        >
          {sending && <Loader2 aria-hidden className="animate-spin" />}
          {sending ? "Sending…" : "Send claim request"}
        </Button>
        <p className="text-[13px] text-text-muted">
          The team&apos;s captain or owner, or an admin, checks it. Once approved, the profile and
          its stats are yours.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby={`${id}-search`} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-search`} className="font-display text-xl font-bold">
          Has someone already added you?
        </h2>
        <p className="text-[15px] text-text-muted">
          A captain or admin may have added you to a team before you signed up. Find your name and
          claim the profile to keep its history.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-batch`} className="sr-only">
          Batch
        </label>
        <select
          id={`${id}-batch`}
          value={batch ?? ""}
          onChange={(event) => setBatch(event.target.value ? Number(event.target.value) : null)}
          className="h-11 self-start rounded-full border border-border bg-surface px-4 font-display text-[15px] font-bold text-text-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <option value="">All batches</option>
          {years.map((year) => (
            <option key={year} value={year}>
              Batch {year}
            </option>
          ))}
        </select>
        <PersonSearch
          search={runSearch}
          onSelect={setPicked}
          label="Search people who haven't claimed their profile"
          placeholder="Search your name"
        />
        <p className="text-xs text-text-muted">
          Only profiles nobody has claimed yet are listed. Pick yours to send a claim.
        </p>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <p className="text-[15px] text-text-muted">Not listed, or none of these are you?</p>
        <Button asChild size="lg" variant="outline" className="w-full sm:w-auto sm:self-start">
          <Link href={createHref}>Create my football ID</Link>
        </Button>
      </div>
    </section>
  );
}
