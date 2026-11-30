"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { unblockEmail } from "./actions";
import { ConfirmDialog } from "./confirm-dialog";

// Unblock on /admin/blocked (appflow.md 13d): reason required.
export function UnblockButton({
  email,
  hadDeletedProfile,
}: {
  email: string;
  /** The block came with a profile deletion: that profile doesn't come back. */
  hadDeletedProfile: boolean;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} aria-label={`Unblock ${email}`}>
        Unblock
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Unblock ${email}?`}
        consequences={[
          `${email} can sign in again.`,
          hadDeletedProfile
            ? "Their deleted profile doesn't come back; they can create a new football ID."
            : "If their account was blocked, it becomes active again.",
        ]}
        confirmLabel="Unblock"
        onConfirm={(reason) => unblockEmail(email, reason)}
        onDone={() => router.refresh()}
      />
    </>
  );
}
