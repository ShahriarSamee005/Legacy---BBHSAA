"use client";

import { cn } from "@/lib/utils";
import { formatMinute, matchMinute } from "@/lib/utilities/match-clock";

import { useNow } from "./console-header";

// LiveBadge (design.md 10.5): red pill, pulsing dot, "LIVE"; with `startedAt` it adds the
// minute since kickoff, ticking on the device (step 3.6). The minute is the same count as the
// console's clock without the admin's adjustment (design.md 10.7 MatchClock).

export function LiveMinute({ startedAt }: { startedAt: string | null }) {
  const now = useNow();
  const minute = now === null ? null : matchMinute(startedAt, now);
  return <span className="tabular-nums">{formatMinute(minute)}</span>;
}

export function LiveBadge({
  startedAt,
  className,
}: {
  startedAt?: string | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border border-live/40 bg-live/10 px-2 text-[12px] font-bold tracking-[0.04em] text-live",
        className,
      )}
    >
      <span
        aria-hidden
        className="size-1.5 rounded-full bg-live motion-safe:animate-[pulse_1.6s_ease-in-out_infinite]"
      />
      LIVE
      {startedAt !== undefined && <LiveMinute startedAt={startedAt} />}
    </span>
  );
}
