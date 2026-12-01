import { z } from "zod";

import { POSITIONS } from "@/lib/validations/profile";

// Claim input rules (schema.md 4.1 claims, 6 submit_claim / review_claim). The database checks the
// same rules and has the final word; this gives instant errors and re-checks in server actions.

export const CLAIM_MESSAGE_MAX = 500;

/** schema.md 3 claim_status. */
export const CLAIM_STATUSES = ["pending", "approved", "rejected", "cancelled"] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export const claimSchema = z.object({
  personId: z.guid(),
  /** optional; empty → null */
  message: z
    .string()
    .trim()
    .max(CLAIM_MESSAGE_MAX, `Keep the message under ${CLAIM_MESSAGE_MAX} characters.`)
    .transform((value) => value || null),
  /** only for a profile with no football profile yet (decided 2026-12-01, step 2.6) */
  position: z.enum(POSITIONS).nullable(),
});

export type ClaimFormValues = z.input<typeof claimSchema>;
export type ClaimInput = z.output<typeof claimSchema>;

export const claimIdSchema = z.guid();
