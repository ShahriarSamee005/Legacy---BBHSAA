"use client";

import {
  AlertTriangle,
  Camera,
  Crown,
  Loader2,
  MoreVertical,
  Shuffle,
  UserMinus,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";

import { PlayerAvatar } from "@/components/shared/player-avatar";
import { PositionChip } from "@/components/shared/position-chip";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PositionPicker } from "@/features/people/position-picker";
import type { SquadMember } from "@/features/teams/queries";
import { cn } from "@/lib/utils";
import type { Position } from "@/lib/validations/profile";

import { UnclaimedPhotoPanel } from "./add-player-sheet";
import { JerseyInput } from "./jersey-input";
import {
  removeMember,
  setCaptain,
  setPlayerPosition,
  type SquadActionResult,
} from "./squad-actions";

// The Squad tab's list (appflow.md 5, 6c–6e; design.md 11.3): inline jersey numbers, the captain's
// crown, and a row menu: Make captain (owner / admin), Change position, Add card photo (unclaimed
// players), Remove. Players without a number are flagged for match day. Photos come in as
// public URLs, worked out on the server.

export const NEEDS_NUMBER = "Needs a jersey number before match day.";
export const UNCLAIMED_CAPTAIN_WARNING =
  "This player can't log in yet, so he can't manage the squad until he claims his profile.";

export type ManagedMember = SquadMember & {
  photoUrl: string | null;
  /** The card photo panel's starting card (cut-out or original, crop). */
  cardPhotoUrl: string | null;
};

type SquadManagerProps = {
  teamId: string;
  team: { name: string; shortName: string; logoUrl: string | null; color: string };
  members: ManagedMember[];
  captainId: string | null;
  /** Owner or admin: may appoint the captain (prd.md 4). */
  canAppointCaptain: boolean;
};

type Dialogs =
  | { kind: "captain"; member: ManagedMember }
  | { kind: "position"; member: ManagedMember }
  | { kind: "remove"; member: ManagedMember }
  | { kind: "photo"; member: ManagedMember }
  | null;

export function SquadManager({
  teamId,
  team,
  members,
  captainId,
  canAppointCaptain,
}: SquadManagerProps) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [rowError, setRowError] = useState<{ personId: string; message: string } | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function run(personId: string, action: () => Promise<SquadActionResult>) {
    setRowError(null);
    setPendingId(personId);
    startTransition(async () => {
      const result = await action();
      setPendingId(null);
      if (!result.ok) setRowError({ personId, message: result.error });
      else router.refresh();
    });
  }

  function makeCaptain(member: ManagedMember) {
    if (!member.claimed) {
      setDialog({ kind: "captain", member });
      return;
    }
    run(member.personId, () => setCaptain(teamId, member.personId));
  }

  return (
    <>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {members.map((member) => {
          const isCaptain = member.personId === captainId;
          return (
            <li key={member.personId} className="flex flex-col gap-1 px-3 py-3 sm:px-4">
              <div className="flex items-start gap-3">
                <JerseyInput
                  teamId={teamId}
                  personId={member.personId}
                  playerName={member.fullName}
                  value={member.jerseyNumber}
                />
                <PlayerAvatar
                  name={member.fullName}
                  photoUrl={member.photoUrl}
                  size={40}
                  className="mt-0.5"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-semibold">{member.fullName}</span>
                    {isCaptain && (
                      <span title="Captain" className="inline-flex shrink-0 text-amber-500">
                        <Crown aria-hidden className="size-4" strokeWidth={2} />
                        <span className="sr-only">(Captain)</span>
                      </span>
                    )}
                  </span>
                  {/* position sits on this line so the name keeps the width at 360 px */}
                  <span className="flex min-w-0 items-center gap-2 text-[13px] text-text-muted">
                    <PositionChip position={member.position} className="h-5 px-1.5 text-[13px]" />
                    <span className="truncate">
                      {[
                        member.batchYear ? `B'${String(member.batchYear).slice(-2)}` : null,
                        member.claimed ? null : "Unclaimed",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Actions for ${member.fullName}`}
                      disabled={pendingId === member.personId}
                    >
                      {pendingId === member.personId ? (
                        <Loader2 aria-hidden className="animate-spin" />
                      ) : (
                        <MoreVertical aria-hidden />
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-52">
                    {canAppointCaptain &&
                      (isCaptain ? (
                        <DropdownMenuItem
                          onSelect={() => run(member.personId, () => setCaptain(teamId, null))}
                        >
                          <Crown aria-hidden /> Remove as captain
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onSelect={() => makeCaptain(member)}>
                          <Crown aria-hidden /> Make captain
                        </DropdownMenuItem>
                      ))}
                    <DropdownMenuItem onSelect={() => setDialog({ kind: "position", member })}>
                      <Shuffle aria-hidden /> Change position
                    </DropdownMenuItem>
                    {!member.claimed && (
                      <DropdownMenuItem onSelect={() => setDialog({ kind: "photo", member })}>
                        <Camera aria-hidden />
                        {member.cardPhotoUrl ? "Change card photo" : "Add card photo"}
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem asChild>
                      <Link href={`/players/${member.personId}`}>
                        <UserRound aria-hidden /> View profile
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => setDialog({ kind: "remove", member })}
                    >
                      <UserMinus aria-hidden /> Remove from team
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {member.jerseyNumber === null && (
                <p className="flex items-center gap-1 pl-[68px] text-[12px] text-warning">
                  <AlertTriangle aria-hidden className="size-3.5 shrink-0" />
                  {NEEDS_NUMBER}
                </p>
              )}
              {rowError?.personId === member.personId && (
                <p role="alert" className="pl-[68px] text-[13px] text-loss">
                  {rowError.message}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {dialog?.kind === "captain" && (
        <ConfirmActionDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={`Make ${dialog.member.fullName} captain?`}
          body={UNCLAIMED_CAPTAIN_WARNING}
          confirmLabel="Make captain"
          onConfirm={() => setCaptain(teamId, dialog.member.personId)}
        />
      )}

      {dialog?.kind === "remove" && (
        <ConfirmActionDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={`Remove ${dialog.member.fullName}?`}
          body={
            <>
              He leaves the squad and becomes a free agent; {team.name} shows under his previous
              teams.
              {dialog.member.personId === captainId && " The team will have no captain."}
            </>
          }
          confirmLabel="Remove from team"
          destructive
          onConfirm={() => removeMember(teamId, dialog.member.personId)}
        />
      )}

      {dialog?.kind === "position" && (
        <PositionDialog
          member={dialog.member}
          onClose={() => setDialog(null)}
          onSave={(position) => setPlayerPosition(teamId, dialog.member.personId, position)}
        />
      )}

      {dialog?.kind === "photo" && (
        <UnclaimedPhotoPanel
          open
          onOpenChange={(open) => !open && setDialog(null)}
          personId={dialog.member.personId}
          card={{
            name: dialog.member.fullName,
            teamName: team.name,
            teamLogoUrl: team.logoUrl,
            teamShortName: team.shortName,
            teamColor: team.color,
            position: dialog.member.position,
            rating: null,
            batchYear: dialog.member.batchYear,
            stats: null,
          }}
        />
      )}
    </>
  );
}

function PositionDialog({
  member,
  onClose,
  onSave,
}: {
  member: ManagedMember;
  onClose: () => void;
  onSave: (position: Position) => Promise<SquadActionResult>;
}) {
  const router = useRouter();
  const [position, setPosition] = useState<Position>(member.position);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Change position</DialogTitle>
          <DialogDescription className="text-[15px]">
            {member.fullName}&apos;s position for future team sheets and his card. Past matches keep
            theirs.
          </DialogDescription>
        </DialogHeader>
        <PositionPicker value={position} onChange={setPosition} disabled={pending} />
        {error && (
          <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-[15px] text-loss">
            {error}
          </p>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            disabled={pending || position === member.position}
            onClick={() =>
              startTransition(async () => {
                const result = await onSave(position);
                if (!result.ok) {
                  setError(result.error);
                  return;
                }
                router.refresh();
                onClose();
              })
            }
          >
            {pending && <Loader2 aria-hidden className="animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A plain yes / no confirm for squad actions (Remove, Leave team, an unclaimed captain). */
export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  destructive = false,
  onConfirm,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<SquadActionResult>;
  /** After success, before closing; default refreshes the page. */
  onDone?: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change(next: boolean) {
    if (pending) return;
    if (!next) setError(null);
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          <DialogDescription className="text-[15px]">{body}</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-[15px] text-loss">
            {error}
          </p>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => change(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            disabled={pending}
            className={cn(destructive && "bg-loss text-white hover:bg-loss/90")}
            onClick={() =>
              startTransition(async () => {
                const result = await onConfirm();
                if (!result.ok) {
                  setError(result.error);
                  return;
                }
                if (onDone) onDone();
                else router.refresh();
                onOpenChange(false);
              })
            }
          >
            {pending && <Loader2 aria-hidden className="animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
