import { z } from "zod";

import { reasonSchema } from "./moderation";

// Profile input rules (schema.md 4.1 "Field rules"). The database checks the same rules and has
// the final word; this gives instant field errors in the form and re-checks in server actions.

export const POSITIONS = ["GK", "DEF", "MID", "FWD"] as const;
export type Position = (typeof POSITIONS)[number];

export const FIRST_BATCH_YEAR = 1961;

/** One organisation, one timezone (schema.md principle 7): same as the database's app_timezone(). */
export const APP_TIMEZONE = "Asia/Dhaka";

export function currentYear(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en", { timeZone: APP_TIMEZONE, year: "numeric" }).format(now),
  );
}

/** Empty or whitespace-only text becomes null ("clear this field"). */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} can be at most ${max} characters.`)
    .transform((value) => (value === "" ? null : value));

const fullName = z
  .string()
  .trim()
  .min(2, "Full name must be 2–80 characters.")
  .max(80, "Full name must be 2–80 characters.");

const batchYear = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    const year = Number(value);
    const max = currentYear();
    if (!/^\d{4}$/.test(value) || year < FIRST_BATCH_YEAR || year > max) {
      ctx.addIssue({
        code: "custom",
        message: `Batch year must be between ${FIRST_BATCH_YEAR} and ${max}.`,
      });
      return z.NEVER;
    }
    return year;
  });

const position = z.enum(POSITIONS, { message: "Pick your position." });

const phone = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    if (value.length < 7 || value.length > 20 || !/^\+?[0-9 ()-]+$/.test(value)) {
      ctx.addIssue({
        code: "custom",
        message: "Use 7–20 digits; spaces, dashes, brackets and a leading + are fine.",
      });
      return z.NEVER;
    }
    return value;
  });

/** Onboarding: "Create my football ID" (appflow.md 2). */
export const createFootballIdSchema = z.object({
  fullName,
  nickname: optionalText(30, "Nickname"),
  batchYear,
  position,
  phone,
});

/** /me: everything update_my_profile saves (schema.md 6). */
export const updateProfileSchema = createFootballIdSchema.extend({
  bio: optionalText(300, "Bio"),
});

/**
 * Admin Edit person (schema.md 6 admin_update_person, step 5.2): the /me fields plus a reason.
 * Position and bio belong to a football ID: required / optional with one, always empty without.
 */
export function adminPersonSchema(hasFootballId: boolean) {
  const none = z
    .string()
    .optional()
    .transform(() => null);
  return z.object({
    fullName,
    nickname: optionalText(30, "Nickname"),
    batchYear,
    position: hasFootballId ? position : none,
    bio: hasFootballId ? optionalText(300, "Bio") : none,
    phone,
    reason: reasonSchema,
  });
}

/** What the admin Edit form holds (all text, as typed). */
export type AdminPersonFormValues = {
  fullName: string;
  nickname: string;
  batchYear: string;
  position: Position | "";
  bio: string;
  phone: string;
  reason: string;
};

/** What the form fields hold (all text, as typed). */
export type ProfileFormValues = {
  fullName: string;
  nickname: string;
  batchYear: string;
  position: Position | "";
  phone: string;
  bio?: string;
};

export type CreateFootballIdInput = z.output<typeof createFootballIdSchema>;
export type UpdateProfileInput = z.output<typeof updateProfileSchema>;
