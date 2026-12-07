"use client";

import type { ReactNode } from "react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import type { LineupLine } from "./queries";

// PlayerPicker (design.md 10.7; step 3.4): a bottom sheet of one team's sheet as big jersey-number
// tiles (≥ 56 px), starters first. `noneLabel` adds a "nobody" tile (e.g. "No assist").

type PlayerPickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  players: LineupLine[];
  /** Player ids that can't be picked here (e.g. the scorer, when picking the assist). */
  exclude?: string[];
  noneLabel?: string;
  onPick: (personId: string | null) => void;
  /** Extra content under the tiles (the minute and Save, once the players are chosen). */
  children?: ReactNode;
};

export function PlayerPicker({
  open,
  onOpenChange,
  title,
  description,
  players,
  exclude = [],
  noneLabel,
  onPick,
  children,
}: PlayerPickerProps) {
  const shown = players.filter((player) => !exclude.includes(player.personId));
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="overflow-y-auto p-4 pb-8 data-[side=bottom]:max-h-dvh"
        aria-describedby={description ? "player-picker-description" : undefined}
      >
        <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
          <SheetHeader className="p-0 pr-12">
            <SheetTitle className="font-display text-2xl font-bold">{title}</SheetTitle>
            {description && (
              <SheetDescription id="player-picker-description" className="text-[15px]">
                {description}
              </SheetDescription>
            )}
          </SheetHeader>
          {children ?? (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label="Players">
              {shown.map((player) => (
                <li key={player.personId}>
                  <button
                    type="button"
                    onClick={() => onPick(player.personId)}
                    className={cn(
                      "flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-lg border border-border bg-surface px-1 py-2 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      !player.isStarter && "border-dashed",
                    )}
                  >
                    <span className="font-display text-2xl leading-none font-bold tabular-nums">
                      {player.jerseyNumber ?? "–"}
                    </span>
                    <span className="line-clamp-2 text-center text-[13px] leading-tight">
                      {player.fullName}
                    </span>
                  </button>
                </li>
              ))}
              {noneLabel && (
                <li>
                  <button
                    type="button"
                    onClick={() => onPick(null)}
                    className="flex min-h-20 w-full items-center justify-center rounded-lg border border-border px-2 text-center text-[15px] font-medium text-text-muted hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {noneLabel}
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
