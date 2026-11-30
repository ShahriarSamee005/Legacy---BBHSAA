import { z } from "zod";

// Admin moderation input (schema.md 6 "Rules for every admin_* moderation function"). The
// database checks the same rules and has the final word.

export const REASON_MIN = 3;
export const REASON_MAX = 500;

/** The admin's reason: kept in the audit log, never shown to the blocked person. */
export const reasonSchema = z
  .string()
  .trim()
  .min(REASON_MIN, `Give a reason (at least ${REASON_MIN} characters).`)
  .max(REASON_MAX, `Keep the reason under ${REASON_MAX} characters.`);

/** design.md 10.6: deleting a profile needs typed confirmation. */
export const DELETE_CONFIRM_WORD = "DELETE";

export const personIdSchema = z.uuid();

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
