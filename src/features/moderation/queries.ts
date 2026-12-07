import "server-only";

import { cache } from "react";

import { avatarUrl } from "@/features/people/queries";
import { createClient } from "@/lib/supabase/server";
import type { ReportReason } from "@/lib/validations/moderation";

// Report reads (appflow.md 13, design.md 11.4; step 5.1). Admins read every report (RLS); a user
// reads only his own. Reports on deleted profiles drop out, since RLS hides deleted people.

/** People (of the given ids) who are on a team sheet or in a match event (schema.md 6). */
export async function matchHistoryOf(personIds: string[]): Promise<Set<string>> {
  const ids = [...new Set(personIds)];
  if (ids.length === 0) return new Set();
  const supabase = await createClient();
  const list = ids.join(",");
  const [lineups, events] = await Promise.all([
    supabase.from("match_lineups").select("person_id").in("person_id", ids),
    supabase
      .from("match_events")
      .select("person_id, assist_person_id")
      .or(`person_id.in.(${list}),assist_person_id.in.(${list})`),
  ]);
  if (lineups.error || events.error) throw new Error("Couldn't check match history.");
  const found = new Set<string>();
  for (const row of lineups.data) found.add(row.person_id);
  for (const row of events.data) {
    if (row.person_id) found.add(row.person_id);
    if (row.assist_person_id) found.add(row.assist_person_id);
  }
  return new Set(ids.filter((id) => found.has(id)));
}

/** True when the signed-in user has an open report on this profile (appflow.md 13a). */
export async function hasMyOpenReport(personId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return false;
  const { count } = await supabase
    .from("profile_reports")
    .select("id", { count: "exact", head: true })
    .eq("person_id", personId)
    .eq("reported_by", uid)
    .eq("status", "open");
  return (count ?? 0) > 0;
}

/** Profiles with open reports, for the /admin tile. */
export const getOpenReportCount = cache(async (): Promise<number> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profile_reports")
    .select("person_id, people!profile_reports_person_id_fkey!inner(id)")
    .eq("status", "open");
  if (error) throw new Error("Couldn't count the open reports.");
  return new Set(data.map((row) => row.person_id)).size;
});

export type OpenReport = {
  id: string;
  reason: ReportReason;
  note: string | null;
  createdAt: string;
  reporter: { name: string | null; email: string | null };
};

export type ReportedProfile = {
  personId: string;
  fullName: string;
  batchYear: number | null;
  photoUrl: string | null;
  hasPhoto: boolean;
  /** null = unclaimed */
  account: { email: string | null; isAdmin: boolean } | null;
  hasMatchHistory: boolean;
  /** Newest first. */
  reports: OpenReport[];
  /** Open reports per reason. */
  reasonCounts: Partial<Record<ReportReason, number>>;
  latestAt: string;
  latestNote: string | null;
};

type ReportRow = {
  id: string;
  reason: ReportReason;
  note: string | null;
  created_at: string;
  reported_by: string;
  people: {
    id: string;
    full_name: string;
    batch_year: number | null;
    photo_path: string | null;
    account_id: string | null;
    football_profiles: { card_cutout_path: string | null } | null;
    accounts: { email: string | null; is_admin: boolean } | null;
  };
  accounts: { email: string | null; display_name: string | null } | null;
};

export const REPORT_QUEUE_LIMIT = 300;

/** The open reports grouped by profile, the most recent report first (design.md 11.4). */
export async function getReportQueue(): Promise<ReportedProfile[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profile_reports")
    .select(
      "id, reason, note, created_at, reported_by, people!profile_reports_person_id_fkey!inner(id, full_name, batch_year, photo_path, account_id, football_profiles(card_cutout_path), accounts!people_account_id_fkey(email, is_admin)), accounts!profile_reports_reported_by_fkey(email, display_name)",
    )
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(REPORT_QUEUE_LIMIT)
    .returns<ReportRow[]>();
  if (error) throw new Error(`Couldn't load the reports: ${error.message}`);

  // Reporters' names: their football ID's name, else their login name
  const reporterIds = [...new Set(data.map((row) => row.reported_by))];
  const [reporterPeople, history] = await Promise.all([
    reporterIds.length
      ? supabase.from("people").select("account_id, full_name").in("account_id", reporterIds)
      : Promise.resolve({ data: [], error: null }),
    matchHistoryOf(data.map((row) => row.people.id)),
  ]);
  if (reporterPeople.error) throw new Error("Couldn't load the reporters.");
  const reporterName = new Map(
    (reporterPeople.data ?? []).map((row) => [row.account_id as string, row.full_name]),
  );

  const byPerson = new Map<string, ReportedProfile>();
  for (const row of data) {
    const person = row.people;
    let profile = byPerson.get(person.id);
    if (!profile) {
      profile = {
        personId: person.id,
        fullName: person.full_name,
        batchYear: person.batch_year,
        photoUrl: avatarUrl(person.photo_path),
        hasPhoto: Boolean(person.photo_path || person.football_profiles?.card_cutout_path),
        account: person.account_id
          ? { email: person.accounts?.email ?? null, isAdmin: person.accounts?.is_admin ?? false }
          : null,
        hasMatchHistory: history.has(person.id),
        reports: [],
        reasonCounts: {},
        latestAt: row.created_at,
        latestNote: null,
      };
      byPerson.set(person.id, profile);
    }
    profile.reports.push({
      id: row.id,
      reason: row.reason,
      note: row.note,
      createdAt: row.created_at,
      reporter: {
        name: reporterName.get(row.reported_by) ?? row.accounts?.display_name ?? null,
        email: row.accounts?.email ?? null,
      },
    });
    profile.reasonCounts[row.reason] = (profile.reasonCounts[row.reason] ?? 0) + 1;
    profile.latestNote ??= row.note;
  }
  return [...byPerson.values()];
}
