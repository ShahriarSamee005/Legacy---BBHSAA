"use client";

import { Camera, Copy, Loader2, Plus, Save, UserPlus, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { PlayerAvatar } from "@/components/shared/player-avatar";
import { PositionChip } from "@/components/shared/position-chip";
import { TeamBadge } from "@/components/shared/team-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isAcceptedType, preparePhoto } from "@/features/player-cards/image-resize";
import { cn } from "@/lib/utils";
import {
  parseJerseyList,
  sheetLines,
  sheetProblem,
  type SheetLine,
  type SquadPlayer,
} from "@/lib/validations/match";
import { POSITIONS, type Position } from "@/lib/validations/profile";

import { copyLastLineup, saveTeamSheet } from "./actions";
import { ConsoleError, useConsoleAction } from "./match-console";
import type { ConsoleEvent, ConsoleTeam } from "./queries";
import { QuickAddSheet } from "./quick-add-sheet";

// JerseySheetInput (design.md 10.7; appflow.md 8b; prd.md M2–M5; step 3.4). Jersey numbers typed
// in sheet order; each becomes a chip: the matched player (green), "unknown" (amber, Quick add)
// or "typed twice" (red). The first N chips are Starters, the rest Subs. Tapping a chip's position
// changes it for this match only (decided 2026-12-07). Same as last match, and an optional photo of
// the paper sheet. A player with events in the match can't be taken off.

type JerseySheetInputProps = {
  matchId: string;
  team: ConsoleTeam;
  side: "home" | "away";
  playersOnField: number;
  squadSize: number;
  events: ConsoleEvent[];
};

const nextPosition = (position: Position) =>
  POSITIONS[(POSITIONS.indexOf(position) + 1) % POSITIONS.length]!;

export function JerseySheetInput(props: JerseySheetInputProps) {
  // a fresh panel whenever the saved sheet changes (after a save or "Same as last match"); the
  // notice lives out here so it survives that remount
  const [notice, setNotice] = useState<string | null>(null);
  const key = props.team.lineup
    .map((line) => `${line.personId}:${line.sheetOrder}:${line.position}`)
    .join(",");
  return <SheetPanel key={key} {...props} notice={notice} setNotice={setNotice} />;
}

function SheetPanel({
  matchId,
  team,
  side,
  playersOnField,
  squadSize,
  events,
  notice,
  setNotice,
}: JerseySheetInputProps & { notice: string | null; setNotice: (notice: string | null) => void }) {
  const id = useId();
  const { pending, error, setError, retry, run } = useConsoleAction();
  const savedNumbers = useMemo(
    () => team.lineup.flatMap((line) => (line.jerseyNumber === null ? [] : [line.jerseyNumber])),
    [team.lineup],
  );
  const [numbers, setNumbers] = useState<number[]>(savedNumbers);
  const [positions, setPositions] = useState<Record<string, Position>>(() =>
    Object.fromEntries(team.lineup.map((line) => [line.personId, line.position])),
  );
  const [text, setText] = useState("");
  const [quickAdd, setQuickAdd] = useState<number | null>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!photo) return;
    return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  const lines = sheetLines(numbers, team.squad);
  const problem = sheetProblem(lines, squadSize);
  const locked = new Set(
    events.flatMap((event) => [event.personId, event.assistPersonId].filter(Boolean) as string[]),
  );
  const positionFor = (player: SquadPlayer) => positions[player.personId] ?? player.position;
  const savedPositions = Object.fromEntries(
    team.lineup.map((line) => [line.personId, line.position] as const),
  );
  const dirty =
    numbers.join(",") !== savedNumbers.join(",") ||
    photo !== null ||
    lines.some(
      (line) =>
        line.status === "matched" &&
        positionFor(line.player) !== (savedPositions[line.player.personId] ?? line.player.position),
    );

  function addFromText(value: string) {
    const { numbers: typed, invalid } = parseJerseyList(value);
    if (invalid.length) setError(`"${invalid.join(", ")}" isn't a jersey number (0–99).`);
    else setError(null);
    if (typed.length) setNumbers((current) => [...current, ...typed]);
    setText("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === "," || event.key === " ") {
      event.preventDefault();
      if (text.trim()) addFromText(text);
    } else if (event.key === "Backspace" && text === "" && numbers.length) {
      const last = lines[lines.length - 1];
      if (last?.status === "matched" && locked.has(last.player.personId)) return;
      setNumbers((current) => current.slice(0, -1));
    }
  }

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (!isAcceptedType(file.type)) {
      setError("Use a JPG, PNG or WebP photo.");
      return;
    }
    setPhotoBusy(true);
    try {
      const prepared = await preparePhoto(file);
      setPhoto({ blob: prepared.blob, url: URL.createObjectURL(prepared.blob) });
    } catch {
      setError("That file isn't a photo we can use.");
    } finally {
      setPhotoBusy(false);
    }
  }

  function save() {
    if (problem) {
      setError(problem);
      return;
    }
    const sheetPositions = lines.map((line) =>
      line.status === "matched" && positionFor(line.player) !== line.player.position
        ? positionFor(line.player)
        : null,
    );
    run(
      (operationKey) => {
        const formData = new FormData();
        formData.set("matchId", matchId);
        formData.set("teamId", team.id);
        formData.set("numbers", JSON.stringify(numbers));
        formData.set(
          "positions",
          JSON.stringify(sheetPositions.some(Boolean) ? sheetPositions : null),
        );
        formData.set("operationKey", operationKey);
        if (photo) formData.set("photo", photo.blob, "sheet.webp");
        return saveTeamSheet(formData);
      },
      () => {
        setPhoto(null);
        setNotice("Sheet saved ✓");
      },
    );
  }

  function copyLast() {
    run(
      (operationKey) => copyLastLineup(matchId, team.id, operationKey),
      (result) =>
        setNotice(
          result.skipped?.length
            ? `Copied. Left out (no longer in the squad): ${result.skipped.join(", ")}.`
            : "Copied from the last match ✓",
        ),
    );
  }

  function renderLine(line: SheetLine, index: number) {
    const removable = !(line.status === "matched" && locked.has(line.player.personId));
    return (
      <li
        key={`${index}-${line.number}`}
        className={cn(
          "flex min-h-14 items-center gap-2 rounded-md border px-2 py-1.5",
          line.status === "matched" && "border-success/40 bg-success/10",
          line.status === "unknown" && "border-warning/50 bg-warning/10",
          line.status === "duplicate" && "border-loss/50 bg-loss/10",
        )}
      >
        <span className="w-8 shrink-0 text-center font-display text-xl font-bold tabular-nums">
          {line.number}
        </span>
        {line.status === "matched" ? (
          <>
            <PlayerAvatar
              name={line.player.fullName}
              photoUrl={line.player.photoUrl}
              size={32}
              className="hidden sm:inline-flex"
            />
            <span className="min-w-0 flex-1 text-[15px] font-medium wrap-anywhere">
              {line.player.fullName}
            </span>
            <button
              type="button"
              className="shrink-0 rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              aria-label={`Position ${positionFor(line.player)} for this match. Change`}
              disabled={pending}
              onClick={() =>
                setPositions((current) => ({
                  ...current,
                  [line.player.personId]: nextPosition(positionFor(line.player)),
                }))
              }
            >
              <PositionChip position={positionFor(line.player)} />
            </button>
          </>
        ) : line.status === "unknown" ? (
          <Button
            type="button"
            variant="outline"
            className="h-auto min-h-11 min-w-0 flex-1 justify-start py-2 text-left whitespace-normal"
            disabled={pending}
            onClick={() => setQuickAdd(line.number)}
          >
            <UserPlus aria-hidden />
            <span className="min-w-0">
              <span className="text-warning">Not in the squad</span> · Quick add
            </span>
          </Button>
        ) : (
          <span className="min-w-0 flex-1 text-[15px] text-loss">Typed twice</span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Remove number ${line.number}`}
          title={removable ? undefined : "Has events in this match"}
          disabled={pending || !removable}
          onClick={() =>
            setNumbers((current) => current.filter((_, position) => position !== index))
          }
        >
          <X aria-hidden />
        </Button>
      </li>
    );
  }

  const headingId = `${id}-heading`;
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-surface p-4"
      style={{ borderTopColor: team.color, borderTopWidth: 4 }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id={headingId}
          className="flex min-w-0 items-center gap-2 font-display text-lg font-bold"
        >
          <TeamBadge
            name={team.name}
            shortName={team.shortName}
            logoUrl={team.logoUrl}
            color={team.color}
            size={28}
          />
          <span className="min-w-0 wrap-anywhere">{team.name}</span>
          <span className="text-[13px] font-normal text-text-muted">
            ({side === "home" ? "home" : "away"})
          </span>
        </h2>
        <span
          className={cn(
            "rounded-full border px-2 text-[13px] font-semibold",
            team.sheetSaved && !dirty
              ? "border-success/40 text-success"
              : "border-warning/40 text-warning",
          )}
        >
          {team.sheetSaved && !dirty ? "Saved" : dirty ? "Not saved" : "No sheet yet"}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <Label
          htmlFor={`${id}-number`}
          className="text-[13px] font-medium tracking-[0.04em] uppercase"
        >
          Jersey numbers in sheet order
        </Label>
        <div className="flex gap-2">
          <Input
            id={`${id}-number`}
            inputMode="numeric"
            enterKeyHint="next"
            autoComplete="off"
            placeholder={numbers.length ? "Next number" : "e.g. 1"}
            className="h-14 text-lg"
            value={text}
            disabled={pending}
            onChange={(event) => {
              const value = event.target.value;
              if (/[\s,;]$/.test(value)) addFromText(value);
              else setText(value);
            }}
            onKeyDown={onKeyDown}
            onBlur={() => text.trim() && addFromText(text)}
            aria-describedby={`${id}-hint`}
          />
          <Button
            type="button"
            size="icon-lg"
            variant="outline"
            aria-label="Add number"
            disabled={pending || !text.trim()}
            onClick={() => addFromText(text)}
          >
            <Plus aria-hidden />
          </Button>
        </div>
        <p id={`${id}-hint`} className="text-xs text-text-muted">
          The first {playersOnField} are starters, the rest subs (at most {squadSize}). Paste
          several at once, like 1, 4, 5, 7.
        </p>
      </div>

      {(
        [
          { label: "Starters", from: 0, to: Math.min(playersOnField, lines.length) },
          { label: "Subs", from: playersOnField, to: lines.length },
        ] as const
      )
        .filter((group) => group.to > group.from)
        .map((group) => (
          <div key={group.label} className="flex flex-col gap-2">
            <h3 className="text-[13px] font-bold tracking-[0.04em] text-text-muted uppercase">
              {group.label}
            </h3>
            <ol
              start={group.from + 1}
              className="flex flex-col gap-2"
              aria-label={`${team.name} ${group.label.toLowerCase()}`}
            >
              {lines.slice(group.from, group.to).map((line, offset) => {
                const index = group.from + offset;
                return renderLine(line, index);
              })}
            </ol>
          </div>
        ))}

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            void pickPhoto(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={pending || photoBusy}
          onClick={() => fileRef.current?.click()}
        >
          {photoBusy ? <Loader2 aria-hidden className="animate-spin" /> : <Camera aria-hidden />}
          {photo || team.sheetPhotoUrl ? "Replace sheet photo" : "Attach sheet photo"}
        </Button>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element -- a local object URL
          <img
            src={photo.url}
            alt="New sheet photo"
            className="h-14 rounded-md border border-border"
          />
        )}
        {!photo && team.sheetPhotoUrl && (
          <a
            href={team.sheetPhotoUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[15px] font-medium text-primary underline-offset-4 hover:underline"
          >
            View saved photo
          </a>
        )}
        {team.hasPreviousSheet && (
          <Button type="button" variant="outline" disabled={pending} onClick={copyLast}>
            <Copy aria-hidden />
            Same as last match
          </Button>
        )}
      </div>

      <ConsoleError error={error} onRetry={retry} />
      {notice && !error && !dirty && (
        <p role="status" className="text-[15px] font-medium text-success">
          {notice}
        </p>
      )}
      <Button type="button" size="lg" disabled={pending || !dirty} onClick={save}>
        {pending ? <Loader2 aria-hidden className="animate-spin" /> : <Save aria-hidden />}
        Save {team.shortName} sheet
      </Button>

      <QuickAddSheet
        open={quickAdd !== null}
        onOpenChange={(open) => !open && setQuickAdd(null)}
        teamId={team.id}
        teamName={team.name}
        jerseyNumber={quickAdd}
      />
    </section>
  );
}
