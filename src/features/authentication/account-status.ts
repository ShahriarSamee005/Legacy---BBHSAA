// Turns an accounts row (or its absence) into "may continue" or a blocked reason.
// Used by proxy.ts and the auth callback (schema.md 4.1, appflow.md 13c).

export const BLOCK_REASONS = [
  "no_email",
  "blocklisted",
  "duplicate_email",
  "admin",
  "missing_account",
] as const;

export type BlockReason = (typeof BLOCK_REASONS)[number];

export type AccountRow = {
  status: "active" | "blocked";
  blocked_reason: string | null;
};

export type AccountAccess = { ok: true } | { ok: false; reason: BlockReason };

/**
 * - no row: the sign-up trigger couldn't create it → treated as blocked (schema.md 4.1)
 * - blocked with a system reason → that reason
 * - blocked with anything else (an admin's free-text reason) → "admin"; the text is never shown
 */
export function accountAccess(row: AccountRow | null): AccountAccess {
  if (!row) return { ok: false, reason: "missing_account" };
  if (row.status === "active") return { ok: true };

  switch (row.blocked_reason) {
    case "no_email":
    case "blocklisted":
    case "duplicate_email":
      return { ok: false, reason: row.blocked_reason };
    default:
      return { ok: false, reason: "admin" };
  }
}

/** Reads a reason from a URL parameter; anything unknown is ignored. */
export function parseBlockReason(value: unknown): BlockReason | null {
  return typeof value === "string" && (BLOCK_REASONS as readonly string[]).includes(value)
    ? (value as BlockReason)
    : null;
}
