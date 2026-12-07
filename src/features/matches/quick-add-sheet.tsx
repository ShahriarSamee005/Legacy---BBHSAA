"use client";

import { Loader2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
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
import {
  addUnclaimedPlayer,
  findPossibleDuplicates,
  type AddPlayerFieldErrors,
} from "@/features/teams/squad-actions";
import { addPlayerSchema, type AddPlayerValues } from "@/lib/validations/squad";

// Quick add (prd.md M4; appflow.md 8b step 3; step 3.4): a jersey number on the sheet that isn't
// in the squad. Name and position (batch optional) create an unclaimed player in the squad with
// that number, through the same action as "Add player not on app" (appflow.md 6b), including its
// duplicate check: possible matches are shown once, then "Add anyway".

type QuickAddSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamId: string;
  teamName: string;
  jerseyNumber: number | null;
};

type Duplicate = {
  id: string;
  fullName: string;
  batchYear: number | null;
  teamName: string | null;
};

export function QuickAddSheet(props: QuickAddSheetProps) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent
        side="bottom"
        className="overflow-y-auto p-4 pb-8 data-[side=bottom]:max-h-dvh"
        aria-describedby="quick-add-description"
      >
        {props.open && props.jerseyNumber !== null && (
          <QuickAddForm key={props.jerseyNumber} {...props} jerseyNumber={props.jerseyNumber} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function QuickAddForm({
  onOpenChange,
  teamId,
  teamName,
  jerseyNumber,
}: QuickAddSheetProps & { jerseyNumber: number }) {
  const router = useRouter();
  const [values, setValues] = useState<AddPlayerValues>({
    fullName: "",
    batchYear: "",
    position: "",
    jerseyNumber: String(jerseyNumber),
  });
  const [errors, setErrors] = useState<AddPlayerFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<Duplicate[] | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = addPlayerSchema.safeParse(values);
    if (!parsed.success) {
      const next: AddPlayerFieldErrors = {};
      for (const issue of parsed.error.issues) {
        next[issue.path[0] as keyof AddPlayerValues] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setFormError(null);
    startTransition(async () => {
      if (duplicates === null) {
        const found = await findPossibleDuplicates(parsed.data.fullName, parsed.data.batchYear);
        if (found.length) {
          setDuplicates(found);
          return;
        }
      }
      const result = await addUnclaimedPlayer(teamId, values);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.formError ?? null);
        return;
      }
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <SheetHeader className="p-0 pr-12">
        <SheetTitle className="font-display text-2xl font-bold">
          Quick add number {jerseyNumber}
        </SheetTitle>
        <SheetDescription id="quick-add-description" className="text-[15px]">
          Adds a player who isn&apos;t on the app to {teamName}, wearing {jerseyNumber}. He can
          claim the profile later.
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-2">
        <Label
          htmlFor="quick-add-name"
          className="text-[13px] font-medium tracking-[0.04em] uppercase"
        >
          Full name
        </Label>
        <Input
          id="quick-add-name"
          autoComplete="off"
          value={values.fullName}
          disabled={pending}
          onChange={(event) => {
            setValues({ ...values, fullName: event.target.value });
            setDuplicates(null);
          }}
          aria-invalid={errors.fullName ? true : undefined}
          aria-describedby={errors.fullName ? "quick-add-name-error" : undefined}
        />
        {errors.fullName && (
          <p id="quick-add-name-error" className="text-[13px] text-loss">
            {errors.fullName}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <span
          id="quick-add-position"
          className="text-[13px] font-medium tracking-[0.04em] uppercase"
        >
          Position
        </span>
        <PositionPicker
          value={values.position}
          onChange={(position) => setValues({ ...values, position })}
          invalid={Boolean(errors.position)}
          describedBy={errors.position ? "quick-add-position-error" : "quick-add-position"}
          disabled={pending}
        />
        {errors.position && (
          <p id="quick-add-position-error" className="text-[13px] text-loss">
            {errors.position}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label
          htmlFor="quick-add-batch"
          className="text-[13px] font-medium tracking-[0.04em] uppercase"
        >
          Batch
        </Label>
        <Input
          id="quick-add-batch"
          inputMode="numeric"
          maxLength={4}
          className="w-32"
          placeholder="Optional"
          value={values.batchYear}
          disabled={pending}
          onChange={(event) => {
            setValues({ ...values, batchYear: event.target.value });
            setDuplicates(null);
          }}
          aria-invalid={errors.batchYear ? true : undefined}
        />
        {errors.batchYear && <p className="text-[13px] text-loss">{errors.batchYear}</p>}
      </div>

      {duplicates && duplicates.length > 0 && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-md border border-warning/40 bg-warning/10 p-3"
        >
          <p className="text-[15px] font-medium">
            Is it one of these? They&apos;re already on the app:
          </p>
          <ul className="list-disc pl-5 text-[15px]">
            {duplicates.map((person) => (
              <li key={person.id}>
                {person.fullName}
                {person.batchYear ? ` (batch ${person.batchYear})` : ""}
                {person.teamName ? `, plays for ${person.teamName}` : ", no team"}
              </li>
            ))}
          </ul>
          <p className="text-[13px] text-text-muted">
            If so, don&apos;t add him again: he joins the squad by invite from the team&apos;s
            manage page. Otherwise, add him anyway.
          </p>
        </div>
      )}
      {formError && (
        <p role="alert" className="text-[15px] text-loss">
          {formError}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? <Loader2 aria-hidden className="animate-spin" /> : <UserPlus aria-hidden />}
        {duplicates?.length ? "Add anyway" : "Add to the squad"}
      </Button>
    </form>
  );
}
