import "server-only";

import { cache } from "react";

import { teamImageUrl, type PlayerTeam } from "@/features/teams/queries";
import { createClient } from "@/lib/supabase/server";
import type { Position } from "@/lib/validations/profile";

// Server-side reads for players. Public reads never touch people_private (phone numbers):
// only getMyProfile reads the caller's own phone, which RLS allows (schema.md 7).

export const PLAYERS_PAGE_SIZE = 30;

export type PlayerSummary = {
  id: string;
  fullName: string;
  nickname: string | null;
  batchYear: number | null;
  photoPath: string | null;
  position: Position;
  claimed: boolean;
};

export type PlayerDetail = PlayerSummary & { bio: string | null; memberSince: string };

type PlayerRow = {
  id: string;
  full_name: string;
  nickname: string | null;
  batch_year: number | null;
  photo_path: string | null;
  account_id: string | null;
  created_at: string;
  football_profiles: { position: Position; bio: string | null } | null;
};

const PLAYER_COLUMNS =
  "id, full_name, nickname, batch_year, photo_path, account_id, created_at, football_profiles!inner(position, bio)";

function toSummary(row: PlayerRow): PlayerSummary {
  return {
    id: row.id,
    fullName: row.full_name,
    nickname: row.nickname,
    batchYear: row.batch_year,
    photoPath: row.photo_path,
    position: row.football_profiles!.position,
    claimed: row.account_id !== null,
  };
}

/** Escapes LIKE wildcards so a search for "50%" means the text "50%". */
function likePattern(text: string) {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PlayerFilters = {
  q?: string;
  batch?: number;
  position?: Position;
  /** an active team's id: its current squad only (step 2.7) */
  team?: string;
  /** 1-based; "Show more" loads pages 1..page. */
  page?: number;
};

/** A row on /players: the player plus the team he plays for now (active teams only). */
export type PlayerListItem = PlayerSummary & { team: PlayerTeam | null };

type PlayerListRow = PlayerRow & {
  team_members: {
    left_at: string | null;
    teams: {
      id: string;
      name: string;
      short_name: string;
      primary_color: string;
      logo_path: string | null;
      status: string;
    } | null;
  }[];
};

/** Everyone with a football ID (claimed or not), sorted by name (appflow.md 1, D3). */
export async function listPlayers({ q, batch, position, team, page = 1 }: PlayerFilters) {
  const filterTeam = team && UUID.test(team) ? team : undefined;
  // the team filter turns the membership join into an inner join: only that squad's players
  const members = filterTeam ? "team_members!inner" : "team_members";
  const supabase = await createClient();
  let query = supabase
    .from("people")
    .select(
      `${PLAYER_COLUMNS}, ${members}(left_at, teams(id, name, short_name, primary_color, logo_path, status))`,
      { count: "exact" },
    )
    .is("team_members.left_at", null)
    .order("full_name")
    .order("id")
    .range(0, page * PLAYERS_PAGE_SIZE - 1);

  if (q) query = query.ilike("full_name", likePattern(q));
  if (batch) query = query.eq("batch_year", batch);
  if (position) query = query.eq("football_profiles.position", position);
  if (filterTeam) query = query.eq("team_members.team_id", filterTeam);

  const { data, count, error } = await query.returns<PlayerListRow[]>();
  if (error) throw new Error(`Couldn't load players: ${error.message}`);
  const players: PlayerListItem[] = data.map((row) => {
    const current = row.team_members.find(
      (m) => m.left_at === null && m.teams?.status === "active",
    )?.teams;
    return {
      ...toSummary(row),
      team: current
        ? {
            id: current.id,
            name: current.name,
            shortName: current.short_name,
            color: current.primary_color,
            logoUrl: teamImageUrl("team-logos", current.logo_path),
          }
        : null,
    };
  });
  return { players, total: count ?? 0 };
}

/** Batch years that players actually have, newest first (for the batch filter). */
export async function listPlayerBatches(): Promise<number[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("people")
    .select("batch_year, football_profiles!inner(person_id)")
    .not("batch_year", "is", null)
    .order("batch_year", { ascending: false });
  if (error) throw new Error(`Couldn't load batches: ${error.message}`);
  return [...new Set(data.map((row) => row.batch_year as number))];
}

/** One player, or null if unknown, deleted, or without a football ID (→ 404). */
export async function getPlayer(id: string): Promise<PlayerDetail | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("people")
    .select(PLAYER_COLUMNS)
    .eq("id", id)
    .returns<PlayerRow[]>()
    .maybeSingle();
  if (error) throw new Error(`Couldn't load the player: ${error.message}`);
  if (!data) return null;
  return {
    ...toSummary(data),
    bio: data.football_profiles!.bio,
    memberSince: data.created_at,
  };
}

/** The signed-in user's own person id, or null (not signed in, or no football ID yet). */
export const getMyPersonId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_person_id");
  return data ?? null;
});

export type MyProfile = {
  personId: string;
  fullName: string;
  nickname: string | null;
  batchYear: number | null;
  position: Position;
  bio: string | null;
  phone: string | null;
  /** Card photo (schema.md 4.1): original in people.photo_path, the rest on football_profiles. */
  photoPath: string | null;
  cardCutoutPath: string | null;
  cardPhotoMode: "cutout" | "original";
  cardCrop: unknown;
};

/** The caller's own editable profile, including his private phone (/me). */
export async function getMyProfile(): Promise<MyProfile | null> {
  const personId = await getMyPersonId();
  if (!personId) return null;
  const supabase = await createClient();
  const [{ data: person }, { data: secret }] = await Promise.all([
    supabase
      .from("people")
      .select(
        "full_name, nickname, batch_year, photo_path, football_profiles(position, bio, card_cutout_path, card_photo_mode, card_crop)",
      )
      .eq("id", personId)
      .maybeSingle(),
    supabase.from("people_private").select("phone").eq("person_id", personId).maybeSingle(),
  ]);
  if (!person) return null;
  const football = person.football_profiles as {
    position: Position;
    bio: string | null;
    card_cutout_path: string | null;
    card_photo_mode: "cutout" | "original";
    card_crop: unknown;
  } | null;
  return {
    personId,
    fullName: person.full_name,
    nickname: person.nickname,
    batchYear: person.batch_year,
    position: football?.position ?? "MID",
    bio: football?.bio ?? null,
    phone: secret?.phone ?? null,
    photoPath: person.photo_path,
    cardCutoutPath: football?.card_cutout_path ?? null,
    cardPhotoMode: football?.card_photo_mode ?? "cutout",
    cardCrop: football?.card_crop ?? null,
  };
}

/** Public URL of a photo in the avatars bucket (schema.md 8: public read). */
export function avatarUrl(photoPath: string | null): string | null {
  if (!photoPath) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return base ? `${base}/storage/v1/object/public/avatars/${photoPath}` : null;
}
