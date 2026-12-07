// The admin console's match clock (design.md 10.7 MatchClock; step 3.4): the minute since
// kickoff, which pre-fills an event's minute. "Tap to adjust" moves it by whole minutes; the
// adjustment stays on that device (decided 2026-12-07) because the minute of an event is always
// editable and there's no extra time (prd.md 10 "Decided").

/** schema.md 4.4: match_events.minute is 0–200 or null. */
export const MINUTE_MAX = 200;

/**
 * The match minute as football counts it: the first minute is 1, so 0:00–0:59 → 1, 1:00–1:59 → 2.
 * `offset` is the device's adjustment in whole minutes. Null before kickoff.
 */
export function matchMinute(startedAt: string | null, now: number, offset = 0): number | null {
  if (!startedAt) return null;
  const start = Date.parse(startedAt);
  if (Number.isNaN(start)) return null;
  const minute = Math.floor((now - start) / 60_000) + 1 + offset;
  return Math.min(MINUTE_MAX, Math.max(1, minute));
}

/** "12'" for the clock face; "–" before kickoff. */
export function formatMinute(minute: number | null): string {
  return minute === null ? "–" : `${minute}'`;
}

/** localStorage key for a match's clock adjustment on this device. */
export function clockOffsetKey(matchId: string): string {
  return `legacy:clock-offset:${matchId}`;
}
