"use client";

import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  emptyDetails,
  tournamentDetailsSchema,
  type TournamentDetailsValues,
} from "@/lib/validations/tournament";

import { createTournament, type FieldErrors } from "./actions";
import { DetailsFields } from "./details-form";

// "Create tournament" on /admin/tournaments (appflow.md 7 step 1; step 3.3): name, season and
// dates make a draft; the web address is suggested from the name. Then the builder opens on its
// Details step, where the logo and banner are added.

export function CreateTournamentSheet() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<TournamentDetailsValues>(() => emptyDetails());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    startTransition(async () => {
      const result = await createTournament(formData);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error ?? null);
        return;
      }
      router.push(`/admin/tournaments/${result.tournamentId}?step=details`);
    });
  }

  return (
    <>
      <Button
        onClick={() => {
          setValues(emptyDetails());
          setErrors({});
          setFormError(null);
          setOpen(true);
        }}
      >
        <Plus aria-hidden />
        Create tournament
      </Button>
      <Sheet open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <SheetContent
          side="bottom"
          className="overflow-y-auto p-4 pb-8 data-[side=bottom]:max-h-dvh"
          aria-describedby="create-tournament-description"
        >
          <form
            onSubmit={submit}
            noValidate
            className="mx-auto flex w-full max-w-xl flex-col gap-6"
          >
            <SheetHeader className="p-0 pr-12">
              <SheetTitle className="font-display text-2xl font-bold">Create tournament</SheetTitle>
              <SheetDescription id="create-tournament-description" className="text-[15px]">
                It starts as a draft that only admins can see. You publish it at the end.
              </SheetDescription>
            </SheetHeader>
            <DetailsFields
              idPrefix="create"
              values={values}
              errors={errors}
              onChange={(next) => setValues(next)}
              showSlug={false}
            />
            {formError && (
              <p role="alert" className="text-[15px] text-loss">
                {formError}
              </p>
            )}
            <Button type="submit" size="lg" disabled={pending}>
              {pending && <Loader2 aria-hidden className="animate-spin" />}
              {pending ? "Creating…" : "Create draft"}
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
