"use client";

import { Flag, MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { reportProfile } from "./actions";
import { ReportProfileDialog } from "./report-profile-dialog";

// The ⋯ menu on someone else's player profile, for signed-in users (design.md 11.1, appflow.md
// 13a; step 5.1). One item: Report profile, or "Reported" (disabled) while the user's report on
// this profile is open.

export function ProfileOverflowMenu({
  personId,
  personName,
  alreadyReported,
}: {
  personId: string;
  personName: string;
  alreadyReported: boolean;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`More for ${personName}`}
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <MoreHorizontal aria-hidden className="size-5" strokeWidth={1.75} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          {alreadyReported ? (
            <DropdownMenuItem disabled className="min-h-11">
              <Flag aria-hidden strokeWidth={1.75} />
              Reported. An admin will review it.
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem className="min-h-11" onSelect={() => setOpen(true)}>
              <Flag aria-hidden strokeWidth={1.75} />
              Report profile
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ReportProfileDialog
        open={open}
        onOpenChange={setOpen}
        personName={personName}
        onSubmit={(reason, note) => reportProfile(personId, reason, note)}
        onReported={() => router.refresh()}
      />
    </>
  );
}
