"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { TeamFormValues } from "@/lib/validations/team";

import { updateTeamDetails } from "./actions";
import { RegisterTeamForm } from "./register-team-form";

// The manage page's Team tab (design.md 11.3, appflow.md 4a): the register form's fields, with the
// saved logo and jersey shown so they can be kept, replaced or removed. Owner and admin only.
type TeamDetailsFormProps = {
  teamId: string;
  defaultValues: TeamFormValues;
  currentLogoUrl: string | null;
  currentJerseyUrl: string | null;
  pending: boolean;
};

export function TeamDetailsForm({
  teamId,
  defaultValues,
  currentLogoUrl,
  currentJerseyUrl,
  pending,
}: TeamDetailsFormProps) {
  const router = useRouter();
  const [savedAt, setSavedAt] = useState<number | null>(null);

  return (
    <RegisterTeamForm
      // a fresh form once the saved values arrive, so the saved images become the "current" ones
      key={JSON.stringify([defaultValues, currentLogoUrl, currentJerseyUrl])}
      action={updateTeamDetails.bind(null, teamId)}
      defaultValues={defaultValues}
      currentLogoUrl={currentLogoUrl}
      currentJerseyUrl={currentJerseyUrl}
      submitLabel="Save changes"
      pendingLabel="Saving…"
      note={
        <p
          className={
            savedAt ? "text-[15px] font-medium text-success" : "text-[15px] text-text-muted"
          }
          role={savedAt ? "status" : undefined}
        >
          {savedAt
            ? "Saved ✓"
            : pending
              ? "Your team is still waiting for an admin; you can change these meanwhile."
              : "Changes show on the team page, scoreboards and your players' cards."}
        </p>
      }
      onSuccess={() => {
        setSavedAt(Date.now());
        router.refresh();
      }}
    />
  );
}
