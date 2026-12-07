// Turns a database error into a sentence for the builder (step 3.3). The tournament rules raise
// their own plain-English messages (schema.md 4.3, 4.4), which are shown as they are; Postgres's
// built-in constraint messages are replaced with readable ones.

export type DbError = { code?: string; message: string; details?: string | null };

const GENERIC = "Something went wrong. Please try again.";

export function dbMessage(error: DbError): string {
  const text = error.message ?? "";
  if (error.code === "42501") return "Only admins can do this.";
  if (error.code === "23505") {
    if (/slug/i.test(text)) return "That web address is already taken.";
    if (/group_name_unique/i.test(text)) return "This stage already has a group with that name.";
    if (/tournament_teams_pkey|group_teams_pkey/i.test(text)) return "That team is already in.";
    if (/matches_next_slot_unique/i.test(text)) {
      return "Another match already sends its winner to that side.";
    }
  }
  if (error.code === "23503" && /violates foreign key constraint/i.test(text)) {
    return "It still has fixtures. Delete or move those first.";
  }
  if (/^(new row for relation|duplicate key value|update or delete on table)/i.test(text)) {
    return GENERIC;
  }
  if (["22023", "23503", "23505", "23514", "P0002"].includes(error.code ?? "")) return text;
  return GENERIC;
}

export const GENERIC_ERROR = GENERIC;
