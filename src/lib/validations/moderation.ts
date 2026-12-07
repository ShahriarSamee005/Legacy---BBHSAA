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

/** Any 8-4-4-4-12 id: z.uuid() refuses the local seed's ids, which aren't version 4. */
export const personIdSchema = z.guid();

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

// Profile reports (prd.md A10, schema.md 4.5, step 5.1)

export const REPORT_REASONS = ["fake_or_impersonation", "inappropriate_photo", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** The reasons as the report dialog words them (appflow.md 13a). */
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  fake_or_impersonation: "Fake or pretending to be someone",
  inappropriate_photo: "Inappropriate photo",
  other: "Other",
};

/** Short labels for the admin queue's reason pills (design.md 11.4). */
export const REPORT_REASON_SHORT: Record<ReportReason, string> = {
  fake_or_impersonation: "Fake",
  inappropriate_photo: "Photo",
  other: "Other",
};

export const REPORT_NOTE_MAX = 500;

/** report_profile's input: an empty note is sent as null. */
export const reportSchema = z.object({
  personId: z.uuid(),
  reason: z.enum(REPORT_REASONS, { error: "Pick a reason." }),
  note: z
    .string()
    .trim()
    .max(REPORT_NOTE_MAX, `Keep the note under ${REPORT_NOTE_MAX} characters.`)
    .transform((note) => note || null),
});

// Merge people (schema.md 6 merge_people, step 5.2)

/** design.md 11.4: merging needs typed confirmation, like delete. */
export const MERGE_CONFIRM_WORD = "MERGE";

// Admins (schema.md 6 admin_set_admin, step 5.4)

/** An accounts.id (auth user id); any 8-4-4-4-12 id, like personIdSchema. */
export const accountIdSchema = z.guid();
