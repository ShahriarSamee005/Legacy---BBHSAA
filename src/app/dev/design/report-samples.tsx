"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ProfileOverflowMenu } from "@/features/moderation/profile-overflow-menu";
import { ReportQueue } from "@/features/moderation/report-drawer";
import { ReportProfileDialog } from "@/features/moderation/report-profile-dialog";
import type { ReportedProfile } from "@/features/moderation/queries";

// Profile report samples for /dev/design (step 5.1). Sample data: the dialog's Send pretends to
// succeed; the menu and the drawer's actions call the real server actions, which refuse here.

const PROFILES: ReportedProfile[] = [
  {
    personId: "00000000-0000-4000-8000-0000000000e1",
    fullName: "Rahim Chowdhury",
    batchYear: 2012,
    photoUrl: null,
    hasPhoto: true,
    account: { email: "rahim.c@example.com", isAdmin: false },
    hasMatchHistory: false,
    reports: [
      {
        id: "r1",
        reason: "fake_or_impersonation",
        note: "This isn't Rahim, he never played for us. The photo is from his brother's profile.",
        createdAt: "2026-12-07T09:30:00Z",
        reporter: { name: "Karim Ahmed", email: "karim@example.com" },
      },
      {
        id: "r2",
        reason: "fake_or_impersonation",
        note: null,
        createdAt: "2026-12-06T15:10:00Z",
        reporter: { name: "Sumon Das", email: "sumon@example.com" },
      },
      {
        id: "r3",
        reason: "inappropriate_photo",
        note: "Rude gesture",
        createdAt: "2026-12-06T08:00:00Z",
        reporter: { name: null, email: "anon.player@example.com" },
      },
    ],
    reasonCounts: { fake_or_impersonation: 2, inappropriate_photo: 1 },
    latestAt: "2026-12-07T09:30:00Z",
    latestNote:
      "This isn't Rahim, he never played for us. The photo is from his brother's profile.",
  },
  {
    personId: "00000000-0000-4000-8000-0000000000e2",
    fullName: "Abdulmuhaiminulislamchowdhurykhan",
    batchYear: 2004,
    photoUrl: null,
    hasPhoto: false,
    account: null,
    hasMatchHistory: true,
    reports: [
      {
        id: "r4",
        reason: "other",
        note: null,
        createdAt: "2026-12-05T12:00:00Z",
        reporter: { name: "Karim Ahmed", email: "karim@example.com" },
      },
    ],
    reasonCounts: { other: 1 },
    latestAt: "2026-12-05T12:00:00Z",
    latestNote: null,
  },
  {
    personId: "00000000-0000-4000-8000-0000000000e3",
    fullName: "Admin Tanvir",
    batchYear: 1999,
    photoUrl: null,
    hasPhoto: true,
    account: { email: "tanvir@example.com", isAdmin: true },
    hasMatchHistory: true,
    reports: [
      {
        id: "r5",
        reason: "inappropriate_photo",
        note: "Blurry",
        createdAt: "2026-12-04T18:45:00Z",
        reporter: { name: "Sumon Das", email: "sumon@example.com" },
      },
    ],
    reasonCounts: { inappropriate_photo: 1 },
    latestAt: "2026-12-04T18:45:00Z",
    latestNote: "Blurry",
  },
];

export function ReportDialogSamples() {
  const [open, setOpen] = useState<"form" | "sent" | null>(null);
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => setOpen("form")}>
        Report dialog
      </Button>
      <Button variant="outline" onClick={() => setOpen("sent")}>
        Thank-you screen
      </Button>
      <ReportProfileDialog
        open={open === "form"}
        onOpenChange={(next) => setOpen(next ? "form" : null)}
        personName="Rahim Chowdhury"
        onSubmit={async () => {
          await new Promise((resolve) => setTimeout(resolve, 600));
          return { ok: true };
        }}
      />
      <ReportProfileDialog
        open={open === "sent"}
        onOpenChange={(next) => setOpen(next ? "sent" : null)}
        personName="Rahim Chowdhury"
        onSubmit={async () => ({ ok: true })}
        initialSent
      />
    </div>
  );
}

export function ProfileMenuSamples() {
  return (
    <div className="flex gap-4">
      <ProfileOverflowMenu
        personId="00000000-0000-4000-8000-0000000000e1"
        personName="Rahim Chowdhury"
        alreadyReported={false}
      />
      <ProfileOverflowMenu
        personId="00000000-0000-4000-8000-0000000000e1"
        personName="Rahim Chowdhury"
        alreadyReported
      />
    </div>
  );
}

export function ReportQueueSamples() {
  return <ReportQueue profiles={PROFILES} />;
}
