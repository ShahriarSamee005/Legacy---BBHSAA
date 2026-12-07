"use client";

import {
  CircleCheck,
  GitMerge,
  History,
  ImageOff,
  Link2Off,
  MoreVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ComponentType } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { DELETE_CONFIRM_WORD } from "@/lib/validations/moderation";

import { deleteProfile, dismissReports, removePhoto, unlinkAndBlock } from "./actions";
import { ConfirmDialog } from "./confirm-dialog";

// ModerationActions (design.md 10.6, prd.md 6.5, appflow.md 13b): Remove photo · Delete profile +
// block email · Unlink + block email · Dismiss. As the /admin/people row menu (layout "menu") or
// as full-width buttons in the reports drawer (layout "buttons", step 5.1). Dismiss shows only
// with open reports; on an admin's profile only Dismiss does. Delete is disabled with a note when
// the profile has match history (the database refuses it too). Step 5.2: the row menu also links to
// Edit and Merge (editHref / mergeHref); an admin's row gets only those, as "More for {name}".

export type ModeratedPerson = {
  id: string;
  fullName: string;
  hasPhoto: boolean;
  /** The linked account's email; null for an unclaimed profile. */
  claimedBy: { email: string | null } | null;
  hasMatchHistory: boolean;
  /** An admin's profile: only reports on it can be dismissed (schema.md 6). */
  isAdmin?: boolean;
  /** Open reports on the profile (the reports drawer). */
  openReports?: { total: number; photo: number };
};

type Action = "photo" | "delete" | "unlink" | "dismiss";

const HISTORY_NOTE = "Has match history: use Unlink and block";

function reportsLine(count: number) {
  return count === 1 ? "Its open report is closed." : `Its ${count} open reports are closed.`;
}

export function ModerationActions({
  person,
  layout = "menu",
  editHref,
  mergeHref,
  historyHref,
}: {
  person: ModeratedPerson;
  layout?: "menu" | "buttons";
  /** Row menu only: /admin/people/[id]/edit (left out on the admin's own row). */
  editHref?: string;
  /** Row menu only: /admin/people/merge?drop=[id]. */
  mergeHref?: string;
  /** Row menu only: /admin/audit?person=[id] (step 5.4). */
  historyHref?: string;
}) {
  const [action, setAction] = useState<Action | null>(null);
  const router = useRouter();
  const who = person.claimedBy?.email ?? "this account";
  const reports = person.openReports ?? { total: 0, photo: 0 };
  const otherReports = reports.total - reports.photo;

  const dialogs: Record<Action, Parameters<typeof ConfirmDialog>[0]> = {
    photo: {
      open: action === "photo",
      onOpenChange: (open) => setAction(open ? "photo" : null),
      title: `Remove ${person.fullName}'s photo?`,
      consequences: [
        "The photo and its cut-out are deleted.",
        "The profile stays; the card shows the silhouette.",
        ...(reports.photo > 0
          ? [
              reports.photo === 1
                ? "The open photo report is closed."
                : `The ${reports.photo} open photo reports are closed.`,
            ]
          : []),
        ...(otherReports > 0 ? ["Reports for other reasons stay open."] : []),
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
        ...(reports.total > 0 ? [reportsLine(reports.total)] : []),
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
        ...(reports.total > 0 ? [reportsLine(reports.total)] : []),
      ],
      confirmLabel: "Unlink and block",
      destructive: true,
      onConfirm: (reason) => unlinkAndBlock(person.id, reason),
    },
    dismiss: {
      open: action === "dismiss",
      onOpenChange: (open) => setAction(open ? "dismiss" : null),
      title: `Dismiss the reports on ${person.fullName}?`,
      consequences: [
        reports.total === 1
          ? "The open report is closed as not a problem."
          : `All ${reports.total} open reports are closed as not a problem.`,
        "Nothing changes on the profile.",
        "Anyone can report it again later.",
      ],
      confirmLabel: "Dismiss reports",
      onConfirm: (reason) => dismissReports(person.id, reason),
    },
  };

  type Item = {
    key: Action;
    label: string;
    icon: ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>;
    destructive: boolean;
    disabled: boolean;
    note?: string;
  };
  const moderable = !person.isAdmin;
  const items: Item[] = [
    ...(reports.total > 0
      ? [
          {
            key: "dismiss" as const,
            label: "Dismiss reports",
            icon: CircleCheck,
            destructive: false,
            disabled: false,
          },
        ]
      : []),
    ...(moderable
      ? [
          {
            key: "photo" as const,
            label: "Remove photo",
            icon: ImageOff,
            destructive: true,
            disabled: !person.hasPhoto,
            note: person.hasPhoto ? undefined : "No photo",
          },
          {
            key: "delete" as const,
            label: "Delete profile + block email",
            icon: Trash2,
            destructive: true,
            disabled: person.hasMatchHistory,
            note: person.hasMatchHistory ? HISTORY_NOTE : undefined,
          },
          {
            key: "unlink" as const,
            label: "Unlink + block email",
            icon: Link2Off,
            destructive: true,
            disabled: !person.claimedBy,
            note: person.claimedBy ? undefined : "Unclaimed profile",
          },
        ]
      : []),
  ];

  // After an action the page refreshes; in the reports drawer a profile with no open report left
  // drops out of the queue, which closes the drawer.
  const dialogNodes = (Object.keys(dialogs) as Action[]).map((key) => (
    <ConfirmDialog key={key} {...dialogs[key]} onDone={() => router.refresh()} />
  ));

  if (layout === "buttons") {
    // The drawer leaves out what can't apply here (no photo, unclaimed); Delete stays visible,
    // disabled, so the admin sees why.
    const shown = items.filter(
      (item) => !item.disabled || (item.key === "delete" && person.hasMatchHistory),
    );
    return (
      <>
        <div className="flex flex-col gap-2">
          {shown.map(({ key, label, icon: Icon, destructive, disabled, note }) => (
            <div key={key} className="flex flex-col gap-1">
              <Button
                variant="outline"
                disabled={disabled}
                aria-describedby={note ? `moderate-${person.id}-${key}-note` : undefined}
                onClick={() => setAction(key)}
                className={cn(
                  "min-h-11 w-full justify-start",
                  destructive && "border-loss/40 text-loss hover:bg-loss/10 hover:text-loss",
                )}
              >
                <Icon aria-hidden strokeWidth={1.75} />
                {label}
              </Button>
              {note && (
                <p id={`moderate-${person.id}-${key}-note`} className="text-[13px] text-text-muted">
                  {note}
                </p>
              )}
            </div>
          ))}
          {person.isAdmin && (
            <p className="text-[13px] text-text-muted">
              This player is an admin, so the reports can only be dismissed.
            </p>
          )}
        </div>
        {dialogNodes}
      </>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={
            items.length > 0 ? `Moderate ${person.fullName}` : `More for ${person.fullName}`
          }
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <MoreVertical aria-hidden className="size-5" strokeWidth={1.75} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-60">
          {editHref && (
            <DropdownMenuItem asChild className="min-h-11">
              <Link href={editHref}>
                <Pencil aria-hidden strokeWidth={1.75} />
                Edit
              </Link>
            </DropdownMenuItem>
          )}
          {mergeHref && (
            <DropdownMenuItem asChild className="min-h-11">
              <Link href={mergeHref}>
                <GitMerge aria-hidden strokeWidth={1.75} />
                Merge…
              </Link>
            </DropdownMenuItem>
          )}
          {historyHref && (
            <DropdownMenuItem asChild className="min-h-11">
              <Link href={historyHref}>
                <History aria-hidden strokeWidth={1.75} />
                History
              </Link>
            </DropdownMenuItem>
          )}
          {items.length > 0 && (
            <>
              {(editHref || mergeHref || historyHref) && <DropdownMenuSeparator />}
              <DropdownMenuLabel>Moderate</DropdownMenuLabel>
              <DropdownMenuSeparator />
            </>
          )}
          {items.map(({ key, label, icon: Icon, destructive, disabled, note }) => (
            <DropdownMenuItem
              key={key}
              className={cn("min-h-11", destructive && "text-loss focus:text-loss")}
              disabled={disabled}
              onSelect={() => setAction(key)}
            >
              <Icon aria-hidden strokeWidth={1.75} />
              <span className="flex flex-col">
                {label}
                {note && key === "delete" && (
                  <span className="text-xs text-text-muted">{note}</span>
                )}
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialogNodes}
    </>
  );
}
