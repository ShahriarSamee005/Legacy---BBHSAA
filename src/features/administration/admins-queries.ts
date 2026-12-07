import "server-only";

import { avatarUrl } from "@/features/people/queries";
import { createClient } from "@/lib/supabase/server";

// /admin/admins reads (appflow.md 13f, step 5.4). Admins read every account through RLS
// (schema.md 7); deleted people stay hidden, so an admin without a live profile shows his login
// name.

export type AdminAccount = {
  accountId: string;
  name: string;
  email: string | null;
  photoUrl: string | null;
  personId: string | null;
  blocked: boolean;
};

type Row = {
  id: string;
  email: string | null;
  display_name: string | null;
  status: "active" | "blocked";
  /** people.account_id is unique, so PostgREST may embed one object or a one-row list. */
  people: PersonRow | PersonRow[] | null;
};

type PersonRow = { id: string; full_name: string; photo_path: string | null };

export async function getAdmins(): Promise<AdminAccount[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("accounts")
    .select(
      "id, email, display_name, status, people!people_account_id_fkey(id, full_name, photo_path)",
    )
    .eq("is_admin", true)
    .returns<Row[]>();
  if (error) throw new Error(`Couldn't load the admins: ${error.message}`);
  return data
    .map((row) => {
      const person = Array.isArray(row.people) ? (row.people[0] ?? null) : row.people;
      return {
        accountId: row.id,
        name: person?.full_name ?? row.display_name ?? row.email ?? "Unnamed account",
        email: row.email,
        photoUrl: avatarUrl(person?.photo_path ?? null),
        personId: person?.id ?? null,
        blocked: row.status === "blocked",
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The signed-in admin's own account id. */
export async function getMyAccountId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return typeof data?.claims?.sub === "string" ? data.claims.sub : null;
}
