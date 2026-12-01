"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { newOwnerSchema } from "@/lib/validations/team";

import { adminCreateTeam } from "./actions";
import { OwnerPicker, type OwnerChoice, type OwnerErrors } from "./owner-picker";
import { RegisterTeamForm } from "./register-team-form";

// "Create team" on /admin/teams (appflow.md 4b, design.md 11.4): the register form's fields plus
// the owner (existing person or a new unclaimed owner). The team is active at once.

const START: OwnerChoice = { mode: "existing", person: null };

type CreatedNotice = { ownerName: string; imagesFailed?: string };

export function AdminCreateTeamSheet() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<CreatedNotice | null>(null);
  // remounts the form after a create, so the next one starts empty
  const [formKey, setFormKey] = useState(0);
  const [owner, setOwner] = useState<OwnerChoice>(START);
  const [ownerErrors, setOwnerErrors] = useState<OwnerErrors>({});

  function changeOwner(next: OwnerChoice) {
    setOwner(next);
    setOwnerErrors({});
  }

  function prepareSubmit(formData: FormData): boolean {
    if (owner.mode === "existing") {
      if (!owner.person) {
        setOwnerErrors({ owner: "Pick the owner." });
        return false;
      }
      formData.set("ownerMode", "existing");
      formData.set("ownerPersonId", owner.person.id);
      return true;
    }
    const parsed = newOwnerSchema.safeParse(owner);
    if (!parsed.success) {
      const errors: OwnerErrors = {};
      for (const issue of parsed.error.issues) {
        const key = `owner.${String(issue.path[0])}` as keyof OwnerErrors;
        errors[key] ??= issue.message;
      }
      setOwnerErrors(errors);
      return false;
    }
    formData.set("ownerMode", "new");
    formData.set("ownerFullName", owner.fullName);
    formData.set("ownerBatchYear", owner.batchYear);
    formData.set("ownerPhone", owner.phone);
    return true;
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Button
        onClick={() => {
          setNotice(null);
          setOpen(true);
        }}
      >
        <Plus aria-hidden />
        Create team
      </Button>
      <div role="status" className="w-full empty:hidden">
        {notice && (
          <p className="rounded-md border border-success/40 bg-success/10 px-4 py-3 text-[15px]">
            Team created{notice.ownerName ? ` for ${notice.ownerName}` : ""}. It&apos;s active now.
            {notice.imagesFailed && (
              <span className="mt-1 block text-warning">{notice.imagesFailed}</span>
            )}
          </p>
        )}
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="overflow-y-auto p-4 pb-8 data-[side=bottom]:h-dvh"
          aria-describedby="create-team-description"
        >
          <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
            <SheetHeader className="p-0 pr-12">
              <SheetTitle className="font-display text-2xl font-bold">Create team</SheetTitle>
              <SheetDescription id="create-team-description" className="text-[15px]">
                For an owner who won&apos;t register it in the app. The team is active straight
                away.
              </SheetDescription>
            </SheetHeader>
            <RegisterTeamForm
              key={formKey}
              action={adminCreateTeam}
              extraFields={
                <OwnerPicker value={owner} onChange={changeOwner} errors={ownerErrors} />
              }
              prepareSubmit={prepareSubmit}
              onExtraFieldErrors={(errors) => setOwnerErrors(errors as OwnerErrors)}
              onSuccess={({ imagesFailed }) => {
                const ownerName =
                  owner.mode === "existing" ? owner.person?.fullName : owner.fullName;
                setOpen(false);
                setFormKey((key) => key + 1);
                setOwner(START);
                setOwnerErrors({});
                setNotice({ ownerName: ownerName ?? "", imagesFailed });
                router.refresh();
              }}
              note={
                <p className="text-[15px] text-text-muted">
                  No approval needed. Next, add the first players and appoint a captain, or hand
                  that to the captain.
                </p>
              }
              submitLabel="Create team"
              pendingLabel="Creating…"
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
