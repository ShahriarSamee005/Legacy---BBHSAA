import { z } from "zod";

import { createFootballIdSchema, POSITIONS, type Position } from "@/lib/validations/profile";

// Squad input rules (schema.md 4.2, 6: set_jersey, add_unclaimed_player). The database checks the
// same rules and has the final word; this gives instant field errors and re-checks in actions.

export const JERSEY_MIN = 0;
export const JERSEY_MAX = 99;

/** "" → null (no number); otherwise a whole number 0–99. */
export const jerseyNumberSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    const number = Number(value);
    if (!/^\d{1,2}$/.test(value) || number < JERSEY_MIN || number > JERSEY_MAX) {
      ctx.addIssue({
        code: "custom",
        message: `Use a number from ${JERSEY_MIN} to ${JERSEY_MAX}.`,
      });
      return z.NEVER;
    }
    return number;
  });

/** "Add player not on app" (appflow.md 6b): same name and batch rules as a football ID. */
export const addPlayerSchema = z.object({
  fullName: createFootballIdSchema.shape.fullName,
  batchYear: createFootballIdSchema.shape.batchYear,
  position: z.enum(POSITIONS, { message: "Pick a position." }),
  jerseyNumber: jerseyNumberSchema,
});

/** The raw form values (position "" = not picked yet). */
export type AddPlayerValues = {
  fullName: string;
  batchYear: string;
  position: Position | "";
  jerseyNumber: string;
};

/**
 * The words used by the duplicate check (plan.md 2.5 decision): words of 3+ letters, lower-case,
 * without repeats. "Md. Arif Rahman" → ["arif", "rahman"].
 */
export function nameWords(fullName: string): string[] {
  const words = fullName
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter((word) => word.length >= 3);
  return [...new Set(words)];
}
