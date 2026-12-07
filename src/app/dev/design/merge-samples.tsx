"use client";

import { EditPersonForm } from "@/features/administration/edit-person-form";
import { MergePeopleForm, PersonCompareCard } from "@/features/administration/merge-people-form";
import type { AdminPersonCard, MergePreview } from "@/features/administration/merge-queries";
import { ModerationActions } from "@/features/moderation/moderation-actions";

// Edit and merge samples for /dev/design (step 5.2). Sample data: nothing is saved; choosing which
// profile to keep or changing the second one navigates to the real merge page.

const CLAIMED: AdminPersonCard = {
  id: "00000000-0000-4000-8000-0000000000f1",
  fullName: "Rahim Chowdhury",
  nickname: null,
  batchYear: null,
  photoUrl: null,
  hasFootballId: true,
  position: "MID",
  bio: null,
  phone: "+880 1700-000001",
  account: { email: "rahim.c@example.com", isAdmin: false },
  currentTeam: null,
  appearances: 0,
};

const UNCLAIMED: AdminPersonCard = {
  id: "00000000-0000-4000-8000-0000000000f2",
  fullName: "Rahim C.",
  nickname: "Rahim",
  batchYear: 2012,
  photoUrl: null,
  hasFootballId: true,
  position: "DEF",
  bio: null,
  phone: null,
  account: null,
  currentTeam: { name: "Blue Birds United", shortName: "BBU", color: "#2460A8", logoUrl: null },
  appearances: 7,
};

const PREVIEW: MergePreview = {
  lineups: 7,
  goals_and_cards: 3,
  assists: 2,
  match_awards: 1,
  tournament_awards: 0,
  memberships: 2,
  current_team_moves: true,
  same_team: false,
  teams_owned: 0,
  teams_captained: 1,
  reports: 0,
  pending_invites: 0,
  pending_claims: 1,
  account_moves: false,
  blockers: [],
};

export function PersonCompareSamples() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <PersonCompareCard person={CLAIMED} kept />
      <PersonCompareCard person={UNCLAIMED} kept={false} />
    </div>
  );
}

export function MergeFormSamples() {
  return (
    <div className="flex flex-col gap-10">
      <MergePeopleForm rowPerson={UNCLAIMED} other={null} keepId={null} preview={null} />
      <MergePeopleForm
        rowPerson={UNCLAIMED}
        other={CLAIMED}
        keepId={CLAIMED.id}
        preview={PREVIEW}
      />
      <MergePeopleForm
        rowPerson={UNCLAIMED}
        other={{ ...CLAIMED, currentTeam: { ...UNCLAIMED.currentTeam!, name: "Night Owls FC" } }}
        keepId={CLAIMED.id}
        preview={{
          ...PREVIEW,
          current_team_moves: false,
          blockers: [
            "Both are in a squad right now (Night Owls FC and Blue Birds United). Remove one from his team first.",
          ],
        }}
      />
    </div>
  );
}

export function EditPersonSamples() {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <EditPersonForm
        hasFootballId
        defaultValues={{
          fullName: "Rahim C.",
          nickname: "Rahim",
          batchYear: "2012",
          position: "DEF",
          bio: "",
          phone: "",
          reason: "",
        }}
      />
      <EditPersonForm
        hasFootballId={false}
        defaultValues={{
          fullName: "Abdul Karim (owner)",
          nickname: "",
          batchYear: "1990",
          position: "",
          bio: "",
          phone: "01811-333333",
          reason: "",
        }}
      />
    </div>
  );
}

export function PeopleRowMenuSamples() {
  return (
    <div className="flex gap-4">
      <ModerationActions
        person={{
          id: UNCLAIMED.id,
          fullName: UNCLAIMED.fullName,
          hasPhoto: false,
          claimedBy: null,
          hasMatchHistory: true,
        }}
        editHref={`/admin/people/${UNCLAIMED.id}/edit`}
        mergeHref={`/admin/people/merge?drop=${UNCLAIMED.id}`}
      />
      <ModerationActions
        person={{
          id: CLAIMED.id,
          fullName: "Admin Tanvir",
          hasPhoto: true,
          claimedBy: { email: "tanvir@example.com" },
          hasMatchHistory: false,
          isAdmin: true,
        }}
        editHref={`/admin/people/${CLAIMED.id}/edit`}
        mergeHref={`/admin/people/merge?drop=${CLAIMED.id}`}
      />
    </div>
  );
}
