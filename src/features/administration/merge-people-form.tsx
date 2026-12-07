"use client";

import { Loader2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import { BatchTag } from "@/components/shared/batch-tag";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { PositionChip } from "@/components/shared/position-chip";
import { TeamBadge } from "@/components/shared/team-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { searchPeople } from "@/features/people/actions";
import { PersonSearch } from "@/features/people/person-search";
import { cn } from "@/lib/utils";
import { MERGE_CONFIRM_WORD, REASON_MAX, reasonSchema } from "@/lib/validations/moderation";

import type { MergeResult } from "./merge-actions";
import type { AdminPersonCard, MergePreview } from "./merge-queries";

// The merge screen (appflow.md 13e, design.md 11.4; step 5.2): the row's person and a second one
// picked with PersonSearch, side by side; "Keep this one" picks the survivor (URL ?keep=, so the
// server recomputes the preview); then what moves, what's kept, the blockers, and Merge with a
// reason and typed MERGE.

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** What moves and what goes, as lines (zero counts left out). */
export function mergeLines(
  preview: MergePreview,
  keep: AdminPersonCard,
  drop: AdminPersonCard,
): { moves: string[]; kept: string[] } {
  const moves: string[] = [];
  if (preview.lineups) moves.push(plural(preview.lineups, "team sheet line"));
  if (preview.goals_and_cards)
    moves.push(plural(preview.goals_and_cards, "goal or card", "goals and cards"));
  if (preview.assists) moves.push(plural(preview.assists, "assist"));
  if (preview.match_awards) moves.push(plural(preview.match_awards, "match award"));
  if (preview.tournament_awards) moves.push(plural(preview.tournament_awards, "tournament award"));
  if (preview.memberships) {
    let line = plural(preview.memberships, "team membership");
    if (preview.current_team_moves && drop.currentTeam) {
      line += `, including his place in ${drop.currentTeam.name}`;
    }
    moves.push(line);
  }
  if (preview.same_team && drop.currentTeam) {
    moves.push(`Both are in ${drop.currentTeam.name}: the duplicate squad place ends as "merged"`);
  }
  if (preview.teams_owned) moves.push(`Owner of ${plural(preview.teams_owned, "team")}`);
  if (preview.teams_captained) moves.push(`Captain of ${plural(preview.teams_captained, "team")}`);
  if (preview.reports) moves.push(plural(preview.reports, "profile report"));
  if (preview.account_moves) {
    moves.push(`His login (${drop.account?.email ?? "an account"}) moves to the kept profile`);
  }

  const kept: string[] = [`${keep.fullName}'s name, position, bio and photo stay.`];
  if (!keep.nickname && drop.nickname)
    kept.push(`Nickname "${drop.nickname}" comes from ${drop.fullName}.`);
  if (!keep.batchYear && drop.batchYear)
    kept.push(`Batch ${drop.batchYear} comes from ${drop.fullName}.`);
  if (!keep.phone && drop.phone) kept.push(`The phone number comes from ${drop.fullName}.`);
  if (!keep.hasFootballId && drop.hasFootballId) {
    kept.push(`${keep.fullName} gets a football ID with ${drop.fullName}'s position.`);
  }
  if (drop.photoUrl) kept.push(`${drop.fullName}'s photo is deleted.`);
  if (preview.pending_invites)
    kept.push(
      `${plural(preview.pending_invites, "pending invite")} to ${drop.fullName} cancelled.`,
    );
  if (preview.pending_claims)
    kept.push(`${plural(preview.pending_claims, "pending claim")} on ${drop.fullName} cancelled.`);
  kept.push(`${drop.fullName} is then removed everywhere.`);
  return { moves, kept };
}

export function PersonCompareCard({
  person,
  kept,
  radioId,
}: {
  person: AdminPersonCard;
  /** null = no choice to show (a single card). */
  kept: boolean | null;
  radioId?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-surface p-4",
        kept ? "border-primary ring-1 ring-primary" : "border-border",
      )}
    >
      <div className="flex items-start gap-3">
        <PlayerAvatar name={person.fullName} photoUrl={person.photoUrl} size={56} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-semibold break-words">{person.fullName}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {person.position && <PositionChip position={person.position} />}
            <BatchTag year={person.batchYear} />
            {kept !== null && (
              <span
                className={cn(
                  "rounded-sm px-1.5 py-0.5 text-xs font-semibold",
                  kept ? "bg-primary/15 text-primary" : "bg-muted text-text-muted",
                )}
              >
                {kept ? "Kept" : "Merged in, then removed"}
              </span>
            )}
          </div>
        </div>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
        <dt className="text-text-muted">Login</dt>
        <dd className="min-w-0 break-words">
          {person.account ? (person.account.email ?? "Claimed") : "Unclaimed"}
          {person.account?.isAdmin && " (admin)"}
        </dd>
        <dt className="text-text-muted">Team</dt>
        <dd className="flex min-w-0 items-center gap-1.5">
          {person.currentTeam ? (
            <>
              <TeamBadge
                name={person.currentTeam.name}
                shortName={person.currentTeam.shortName}
                logoUrl={person.currentTeam.logoUrl}
                color={person.currentTeam.color}
                size={20}
              />
              <span className="truncate">{person.currentTeam.name}</span>
            </>
          ) : (
            "Free agent"
          )}
        </dd>
        <dt className="text-text-muted">Apps</dt>
        <dd className="tabular-nums">{person.appearances}</dd>
        {!person.hasFootballId && (
          <>
            <dt className="text-text-muted">Football ID</dt>
            <dd>None</dd>
          </>
        )}
      </dl>
      {radioId && (
        <Label
          htmlFor={radioId}
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-border px-3 font-medium"
        >
          <RadioGroupItem id={radioId} value={person.id} />
          Keep this one
        </Label>
      )}
    </div>
  );
}

export function MergePeopleForm({
  rowPerson,
  other,
  keepId,
  preview,
  onMerge,
}: {
  rowPerson: AdminPersonCard;
  other: AdminPersonCard | null;
  keepId: string | null;
  preview: MergePreview | null;
  /** The server action; leave out on /dev/design. */
  onMerge?: (keepId: string, dropId: string, reason: string, typed: string) => Promise<MergeResult>;
}) {
  const id = useId();
  const router = useRouter();
  const [navigating, startNavigation] = useTransition();
  const [pickError, setPickError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const base = `/admin/people/merge?drop=${rowPerson.id}`;
  const go = (href: string) => startNavigation(() => router.replace(href, { scroll: false }));

  const keep = other && keepId === other.id ? other : rowPerson;
  const drop = other ? (keep.id === rowPerson.id ? other : rowPerson) : null;
  const blocked = (preview?.blockers.length ?? 0) > 0;
  const lines = preview && drop ? mergeLines(preview, keep, drop) : null;

  async function merge() {
    if (!drop || !onMerge) return;
    const check = reasonSchema.safeParse(reason);
    if (!check.success) {
      setError(check.error.issues[0]!.message);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await onMerge(keep.id, drop.id, check.data, typed);
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
      return;
    }
    router.push(
      keep.hasFootballId
        ? `/players/${keep.id}`
        : `/admin/people?q=${encodeURIComponent(keep.fullName)}`,
    );
  }

  if (!other) {
    return (
      <div className="flex flex-col gap-4">
        <PersonCompareCard person={rowPerson} kept={null} />
        <div className="flex flex-col gap-2">
          <PersonSearch
            label="Who is the same person?"
            placeholder="Search by name"
            search={(query) => searchPeople(query)}
            onSelect={(person) => {
              if (person.id === rowPerson.id) {
                setPickError("That's the same profile. Pick the duplicate.");
                return;
              }
              setPickError(null);
              go(`${base}&with=${person.id}`);
            }}
          />
          <p className="text-[13px] text-text-muted">
            Search for the other profile of the same player. Deleted profiles don&apos;t show.
          </p>
          {pickError && (
            <p role="alert" className="text-[13px] text-loss">
              {pickError}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-6", navigating && "opacity-60 transition-opacity")}>
      <RadioGroup
        value={keep.id}
        onValueChange={(value) => go(`${base}&with=${other.id}&keep=${value}`)}
        aria-label="Which profile to keep"
        className="grid gap-3 sm:grid-cols-2"
      >
        <PersonCompareCard person={rowPerson} kept={keep.id === rowPerson.id} radioId={`${id}-a`} />
        <PersonCompareCard person={other} kept={keep.id === other.id} radioId={`${id}-b`} />
      </RadioGroup>
      <Button variant="outline" className="self-start" onClick={() => go(base)}>
        Change the second profile
      </Button>

      {preview && lines && drop && (
        <>
          <section aria-labelledby={`${id}-moves`} className="flex flex-col gap-2">
            <h2 id={`${id}-moves`} className="text-lg font-semibold">
              What moves to {keep.fullName}
            </h2>
            {lines.moves.length > 0 ? (
              <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px]">
                {lines.moves.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className="text-[15px] text-text-muted">
                Nothing: {drop.fullName} has no matches, teams or reports.
              </p>
            )}
          </section>

          <section aria-labelledby={`${id}-kept`} className="flex flex-col gap-2">
            <h2 id={`${id}-kept`} className="text-lg font-semibold">
              What&apos;s kept
            </h2>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px]">
              {lines.kept.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>

          {preview.blockers.map((blocker) => (
            <p
              key={blocker}
              role="alert"
              className="flex items-start gap-2 rounded-md border border-loss/40 bg-loss/10 px-4 py-3 text-[15px] text-loss"
            >
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
              {blocker}
            </p>
          ))}

          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-reason`}>Reason</Label>
            <Textarea
              id={`${id}-reason`}
              value={reason}
              maxLength={REASON_MAX}
              disabled={blocked}
              onChange={(event) => setReason(event.target.value)}
              aria-describedby={`${id}-reason-hint`}
              className="min-h-24"
            />
            <p id={`${id}-reason-hint`} className="text-xs text-text-muted">
              Kept in the audit log. Only admins see it.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-word`}>Type {MERGE_CONFIRM_WORD} to confirm</Label>
            <Input
              id={`${id}-word`}
              value={typed}
              autoComplete="off"
              autoCapitalize="characters"
              disabled={blocked}
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-[15px] text-loss">
              {error}
            </p>
          )}
          <Button
            size="lg"
            className="w-full sm:w-auto sm:self-start"
            disabled={blocked || busy || navigating || typed.trim() !== MERGE_CONFIRM_WORD}
            onClick={merge}
          >
            {busy && <Loader2 aria-hidden className="animate-spin" />}
            Merge into {keep.fullName}
          </Button>
        </>
      )}
    </div>
  );
}
