"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { BatchTag } from "@/components/shared/batch-tag";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { Button } from "@/components/ui/button";

import { cancelInvite } from "./squad-actions";

// The Invites tab (appflow.md 6a, design.md 11.3): pending invites, each with Cancel.
export type PendingInviteRow = {
  id: string;
  createdAt: string;
  person: { id: string; fullName: string; batchYear: number | null; photoUrl: string | null };
};

const sentOn = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Dhaka",
});

export function PendingInvites({
  teamId,
  invites,
}: {
  teamId: string;
  invites: PendingInviteRow[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [, startTransition] = useTransition();

  function cancel(inviteId: string) {
    setBusyId(inviteId);
    setError(null);
    startTransition(async () => {
      const result = await cancelInvite(teamId, inviteId);
      setBusyId(null);
      if (result.ok) router.refresh();
      else setError({ id: inviteId, message: result.error });
    });
  }

  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {invites.map((invite) => (
        <li key={invite.id} className="flex flex-col gap-1 px-3 py-3 sm:px-4">
          <div className="flex items-center gap-3">
            <PlayerAvatar
              name={invite.person.fullName}
              photoUrl={invite.person.photoUrl}
              size={40}
            />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-semibold">{invite.person.fullName}</span>
              <span className="text-[13px] text-text-muted">
                Sent {sentOn.format(new Date(invite.createdAt))} · waiting for him
              </span>
            </span>
            <BatchTag year={invite.person.batchYear} className="hidden min-[380px]:inline-flex" />
            <Button
              variant="outline"
              size="sm"
              disabled={busyId !== null}
              onClick={() => cancel(invite.id)}
              aria-label={`Cancel the invite to ${invite.person.fullName}`}
            >
              {busyId === invite.id && <Loader2 aria-hidden className="animate-spin" />}
              Cancel
            </Button>
          </div>
          {error?.id === invite.id && (
            <p role="alert" className="text-[13px] text-loss">
              {error.message}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
