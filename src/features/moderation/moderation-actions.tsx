"use client";

import { ImageOff, Link2Off, MoreVertical, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DELETE_CONFIRM_WORD } from "@/lib/validations/moderation";

import { deleteProfile, removePhoto, unlinkAndBlock } from "./actions";
import { ConfirmDialog } from "./confirm-dialog";

// ModerationActions (design.md 10.6, prd.md 6.5): the /admin/people row menu. Phase 1: Remove
// photo · Delete profile + block email · Unlink + block email. (Dismiss arrives with reports in
// 5.1; "Delete disabled with match history" with 3.2.)

export type ModeratedPerson = {
  id: string;
  fullName: string;
  hasPhoto: boolean;
  /** The linked account's email; null for an unclaimed profile. */
  claimedBy: { email: string | null } | null;
};

type Action = "photo" | "delete" | "unlink";

export function ModerationActions({ person }: { person: ModeratedPerson }) {
  const [action, setAction] = useState<Action | null>(null);
  const router = useRouter();
  const who = person.claimedBy?.email ?? "this account";

  const dialogs: Record<Action, Parameters<typeof ConfirmDialog>[0]> = {
    photo: {
      open: action === "photo",
      onOpenChange: (open) => setAction(open ? "photo" : null),
      title: `Remove ${person.fullName}'s photo?`,
      consequences: [
        "The photo and its cut-out are deleted.",
        "The profile stays; the card shows the silhouette.",
      ],
      confirmLabel: "Remove photo",
      destructive: true,
      onConfirm: (reason) => removePhoto(person.id, reason),
    },
    delete: {
      open: action === "delete",
      onOpenChange: (open) => setAction(open ? "delete" : null),
      title: `Delete ${person.fullName}'s profile?`,
      consequences: [
        "The profile is hidden everywhere: the player list, the profile page and search.",
        "Its photos are deleted.",
        person.claimedBy
          ? `The account is blocked: ${who} can't sign in again until an admin unblocks it.`
          : "It's unclaimed, so no account is blocked.",
        "The profile doesn't come back. If the email is unblocked later, they start fresh.",
      ],
      confirmLabel: "Delete profile",
      destructive: true,
      confirmWord: DELETE_CONFIRM_WORD,
      onConfirm: (reason, typed) => deleteProfile(person.id, reason, typed),
    },
    unlink: {
      open: action === "unlink",
      onOpenChange: (open) => setAction(open ? "unlink" : null),
      title: `Unlink ${person.fullName}'s profile?`,
      consequences: [
        `The account is blocked: ${who} can't sign in again until an admin unblocks it.`,
        "The profile stays, back to unclaimed, so the real player can claim it.",
        "Its photos are deleted.",
      ],
      confirmLabel: "Unlink and block",
      destructive: true,
      onConfirm: (reason) => unlinkAndBlock(person.id, reason),
    },
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Moderate ${person.fullName}`}
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <MoreVertical aria-hidden className="size-5" strokeWidth={1.75} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-60">
          <DropdownMenuLabel>Moderate</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="min-h-11"
            disabled={!person.hasPhoto}
            onSelect={() => setAction("photo")}
          >
            <ImageOff aria-hidden strokeWidth={1.75} />
            Remove photo
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 text-loss focus:text-loss"
            onSelect={() => setAction("delete")}
          >
            <Trash2 aria-hidden strokeWidth={1.75} />
            Delete profile + block email
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 text-loss focus:text-loss"
            disabled={!person.claimedBy}
            onSelect={() => setAction("unlink")}
          >
            <Link2Off aria-hidden strokeWidth={1.75} />
            Unlink + block email
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {(Object.keys(dialogs) as Action[]).map((key) => (
        <ConfirmDialog key={key} {...dialogs[key]} onDone={() => router.refresh()} />
      ))}
    </>
  );
}
