import "server-only";

import { createClient } from "@/lib/supabase/server";

import { getAdmins } from "./admins-queries";

// /admin/audit reads (appflow.md 13f, schema.md 6 admin_audit_entries; step 5.4).

export const AUDIT_PAGE_SIZE = 50;

export type AuditEntry = {
  id: number;
  actor: string | null;
  actorName: string | null;
  actorEmail: string | null;
  action: string;
  table_name: string;
  row_id: string;
  before: unknown;
  after: unknown;
  reason: string | null;
  createdAt: string;
};

export type AuditFilters = {
  match: string | null;
  person: string | null;
  actor: string | null;
  before: number | null;
};

export async function getAuditEntries(filters: AuditFilters): Promise<AuditEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_audit_entries", {
    p_match_id: filters.match ?? undefined,
    p_person_id: filters.person ?? undefined,
    p_actor_id: filters.actor ?? undefined,
    p_before_id: filters.before ?? undefined,
    p_page_size: AUDIT_PAGE_SIZE,
  });
  if (error) throw new Error(`Couldn't load the log: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    actor: row.actor,
    actorName: row.actor_name,
    actorEmail: row.actor_email,
    action: row.action,
    table_name: row.table_name,
    row_id: row.row_id,
    before: row.before,
    after: row.after,
    reason: row.reason,
    createdAt: row.created_at,
  }));
}

/** The Admin select: today's admins, plus the chosen actor if he no longer is one. */
export async function getAuditActorOptions(
  chosen: string | null,
): Promise<{ id: string; name: string }[]> {
  const admins = await getAdmins();
  const options = admins.map((admin) => ({ id: admin.accountId, name: admin.name }));
  if (chosen && !options.some((option) => option.id === chosen)) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("accounts")
      .select("display_name, email")
      .eq("id", chosen)
      .maybeSingle();
    options.push({ id: chosen, name: data?.display_name ?? data?.email ?? "Former admin" });
  }
  return options;
}

/** Names for the Match / Person filter chips. */
export async function getAuditFilterNames(
  filters: AuditFilters,
): Promise<{ match: string | null; person: string | null }> {
  const supabase = await createClient();
  const [match, person] = await Promise.all([
    filters.match
      ? supabase
          .from("matches")
          .select(
            "round_label, home:teams!matches_home_team_id_fkey(short_name), away:teams!matches_away_team_id_fkey(short_name), tournament:tournaments(name)",
          )
          .eq("id", filters.match)
          .maybeSingle<{
            round_label: string | null;
            home: { short_name: string } | null;
            away: { short_name: string } | null;
            tournament: { name: string } | null;
          }>()
      : null,
    filters.person
      ? supabase.from("people").select("full_name").eq("id", filters.person).maybeSingle()
      : null,
  ]);
  const m = match?.data;
  return {
    match: filters.match
      ? m
        ? `${m.home?.short_name ?? "TBD"} v ${m.away?.short_name ?? "TBD"}${m.tournament ? ` · ${m.tournament.name}` : ""}`
        : "A match"
      : null,
    person: filters.person ? (person?.data?.full_name ?? "A deleted person") : null,
  };
}
