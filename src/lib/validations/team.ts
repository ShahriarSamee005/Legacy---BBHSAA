import { z } from "zod";

import { normalizeHex } from "@/lib/utilities/color";
import { createFootballIdSchema } from "@/lib/validations/profile";

// Team input rules (schema.md 4.2, 6 register_team / update_team). The database checks the same
// rules and has the final word; this gives instant field errors and re-checks in server actions.

export const TEAM_NAME_MIN = 2;
export const TEAM_NAME_MAX = 60;
/** schema.md 4.2: the default team colour (royal-500) when none is picked. */
export const DEFAULT_TEAM_COLOR = "#2460A8";

const name = z
  .string()
  .trim()
  .min(TEAM_NAME_MIN, `Team name must be ${TEAM_NAME_MIN}–${TEAM_NAME_MAX} characters.`)
  .max(TEAM_NAME_MAX, `Team name must be ${TEAM_NAME_MIN}–${TEAM_NAME_MAX} characters.`);

/** 3–4 letters, stored upper-case (schema.md 4.2). */
const shortName = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (!/^[A-Za-z]{3,4}$/.test(value)) {
      ctx.addIssue({ code: "custom", message: "Short name must be 3–4 letters." });
      return z.NEVER;
    }
    return value.toUpperCase();
  });

/** Empty → the default colour; otherwise a hex colour, normalised to #RRGGBB. */
const primaryColor = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return DEFAULT_TEAM_COLOR;
    const hex = normalizeHex(value);
    if (!hex) {
      ctx.addIssue({ code: "custom", message: "Team colour must be a hex colour like #2460A8." });
      return z.NEVER;
    }
    return hex;
  });

/** /teams/register (appflow.md 4a) and the manage page's Team tab (2.5). */
export const teamDetailsSchema = z.object({ name, shortName, primaryColor });

/** What the form fields hold (all text, as typed). */
export type TeamFormValues = { name: string; shortName: string; primaryColor: string };
export type TeamDetailsInput = z.output<typeof teamDetailsSchema>;

/** Browser-side output sizes (schema.md 8): logo 512×512, jersey 800×800, square WebP. */
export const TEAM_IMAGE_SIZES = { logo: 512, jersey: 800 } as const;
export type TeamImageKind = keyof typeof TEAM_IMAGE_SIZES;

/** schema.md 3 team_status, in the order the /admin/teams filter shows them. */
export const TEAM_STATUSES = ["pending", "active", "rejected", "archived"] as const;
export type TeamStatusValue = (typeof TEAM_STATUSES)[number];

/**
 * A new unclaimed owner for "Create team" (appflow.md 4b, schema.md 6 admin_create_person): name
 * required, batch and phone optional, with the same rules as a football ID.
 */
export const newOwnerSchema = createFootballIdSchema.pick({
  fullName: true,
  batchYear: true,
  phone: true,
});
export type NewOwnerFormValues = { fullName: string; batchYear: string; phone: string };
export type NewOwnerInput = z.output<typeof newOwnerSchema>;
