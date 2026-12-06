-- Step 3.2 (part 1): match schema (schema.md 3, 4.4, 4.6, 7; prd.md 5.5, 6.2; appflow.md 8).
-- Tables: matches, match_team_sheets, match_lineups, match_events, match_player_stats,
-- match_awards, tournament_awards, operation_keys. Writes go through the functions of part 2
-- (schema.md principle 6); tournament_awards is the one table admins write directly (schema.md 7).
-- The rules that must hold whoever writes (fixture consistency, lineup and event references,
-- the score cache) are triggers here; the match-state rules live in the functions.

-- ---------------------------------------------------------------------------
-- Enums (schema.md 3)
-- ---------------------------------------------------------------------------
create type public.match_status as enum ('scheduled', 'live', 'finished', 'cancelled');
create type public.match_side as enum ('home', 'away');
create type public.football_event as enum ('goal', 'own_goal', 'yellow_card', 'red_card');
create type public.match_award_type as enum ('motm', 'best_defender');

-- ---------------------------------------------------------------------------
-- Tables (schema.md 4.4, 4.6)
-- ---------------------------------------------------------------------------

-- A fixture, then a live match, then a result. A tournament or stage with matches can't be
-- deleted (no cascade): history is never lost (schema.md principle 4).
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id),
  stage_id uuid not null references public.stages (id),
  group_id uuid references public.groups (id),
  round_label text check (round_label is null or (round_label = btrim(round_label) and char_length(round_label) between 1 and 60)),
  round_no smallint check (round_no is null or round_no >= 1),
  match_no smallint check (match_no is null or match_no >= 1),
  home_team_id uuid references public.teams (id),
  away_team_id uuid references public.teams (id),
  kickoff_at timestamptz,
  venue text check (venue is null or (venue = btrim(venue) and char_length(venue) between 1 and 120)),
  status public.match_status not null default 'scheduled',
  started_at timestamptz,
  home_score smallint not null default 0 check (home_score >= 0),
  away_score smallint not null default 0 check (away_score >= 0),
  home_pens smallint check (home_pens is null or home_pens >= 0),
  away_pens smallint check (away_pens is null or away_pens >= 0),
  winner_team_id uuid references public.teams (id),
  next_match_id uuid references public.matches (id),
  next_match_side public.match_side,
  finished_at timestamptz,
  finished_by uuid references public.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (home_team_id is null or away_team_id is null or home_team_id <> away_team_id),
  check ((next_match_id is null) = (next_match_side is null)),
  check (next_match_id is null or next_match_id <> id),
  check ((home_pens is null) = (away_pens is null)),
  check (winner_team_id is null or winner_team_id in (home_team_id, away_team_id))
);

create index matches_tournament_idx on public.matches (tournament_id);
create index matches_stage_idx on public.matches (stage_id);
create index matches_group_idx on public.matches (group_id);
create index matches_status_idx on public.matches (status);
create index matches_kickoff_idx on public.matches (kickoff_at);
create index matches_next_idx on public.matches (next_match_id);
create index matches_home_idx on public.matches (home_team_id);
create index matches_away_idx on public.matches (away_team_id);

-- Proof photo of the paper sheet (prd.md M5).
create table public.match_team_sheets (
  match_id uuid not null references public.matches (id) on delete cascade,
  team_id uuid not null references public.teams (id),
  photo_path text,
  entered_by uuid references public.accounts (id) on delete set null,
  entered_at timestamptz not null default now(),
  primary key (match_id, team_id)
);

-- One row per player on a team sheet; a snapshot of team, number and position on the day.
create table public.match_lineups (
  match_id uuid not null references public.matches (id) on delete cascade,
  person_id uuid not null references public.people (id),
  team_id uuid not null references public.teams (id),
  sheet_order smallint not null check (sheet_order >= 1),
  jersey_number smallint check (jersey_number is null or jersey_number between 0 and 99),
  position public.football_position not null,
  is_starter boolean not null,
  appeared boolean not null default true,
  primary key (match_id, person_id),
  unique (match_id, team_id, sheet_order),
  check (is_starter = false or appeared = true)
);

create index match_lineups_person_idx on public.match_lineups (person_id);
create index match_lineups_team_idx on public.match_lineups (match_id, team_id);

-- Goals, own goals and cards. team_id is the player's team, for an own goal too (schema.md 4.4).
create table public.match_events (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  team_id uuid not null references public.teams (id),
  type public.football_event not null,
  person_id uuid not null references public.people (id),
  assist_person_id uuid references public.people (id),
  minute smallint check (minute is null or minute between 0 and 200),
  created_by uuid default auth.uid() references public.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  check (assist_person_id is null or type = 'goal'),
  check (assist_person_id is null or assist_person_id <> person_id)
);

create index match_events_match_idx on public.match_events (match_id, created_at);
create index match_events_person_idx on public.match_events (person_id);
create index match_events_assist_idx on public.match_events (assist_person_id);

-- Full-time entries that aren't events.
create table public.match_player_stats (
  match_id uuid not null references public.matches (id) on delete cascade,
  person_id uuid not null references public.people (id),
  saves smallint not null default 0 check (saves >= 0),
  clean_sheet_override boolean,
  primary key (match_id, person_id)
);

-- One Man of the Match and one Best Defender per match.
create table public.match_awards (
  match_id uuid not null references public.matches (id) on delete cascade,
  type public.match_award_type not null,
  person_id uuid not null references public.people (id),
  primary key (match_id, type)
);

create index match_awards_person_idx on public.match_awards (person_id);

-- End-of-tournament awards, picked by admins when the tournament completes (prd.md R9).
create table public.tournament_awards (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  award text not null check (award ~ '^[a-z][a-z0-9_]{1,39}$'),
  person_id uuid not null references public.people (id),
  note text check (note is null or char_length(note) <= 200),
  primary key (tournament_id, award)
);

create index tournament_awards_person_idx on public.tournament_awards (person_id);

-- Idempotency for the match console (teckstack.md 6.2): a retried call with a known key gets
-- the stored result instead of writing again.
create table public.operation_keys (
  key uuid primary key,
  actor uuid not null references public.accounts (id) on delete cascade,
  operation text not null,
  result jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers for RLS (schema.md 7)
-- ---------------------------------------------------------------------------

-- A match is visible with its tournament (published, or the caller is an admin).
create function public.match_visible(p_match_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.matches m
    join public.tournaments t on t.id = m.tournament_id
    where m.id = p_match_id and (t.status <> 'draft' or public.is_admin())
  )
$$;

-- ---------------------------------------------------------------------------
-- Triggers: fixture consistency
-- ---------------------------------------------------------------------------

create trigger matches_set_updated_at
  before update on public.matches
  for each row execute function private.set_updated_at();

-- The stage belongs to the tournament; a league match sits in a group of that stage and its
-- teams in that group; a knockout match has no group, a round number, and teams entered in the
-- tournament; a knockout link points at a later knockout round of the same tournament.
create function private.check_match_fixture()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stage public.stages%rowtype;
  v_next public.matches%rowtype;
  v_next_stage public.stages%rowtype;
begin
  select * into v_stage from public.stages s where s.id = new.stage_id;
  if v_stage.tournament_id is distinct from new.tournament_id then
    raise exception 'The stage is not part of this tournament.' using errcode = '23514';
  end if;

  if v_stage.type = 'league' then
    if new.group_id is null then
      raise exception 'A league match needs a group.' using errcode = '23514';
    end if;
    if not exists (select 1 from public.groups g where g.id = new.group_id and g.stage_id = new.stage_id) then
      raise exception 'The group is not part of this stage.' using errcode = '23514';
    end if;
    if new.home_team_id is not null and not exists (
      select 1 from public.group_teams gt where gt.group_id = new.group_id and gt.team_id = new.home_team_id
    ) then
      raise exception 'The home team is not in this group.' using errcode = '23514';
    end if;
    if new.away_team_id is not null and not exists (
      select 1 from public.group_teams gt where gt.group_id = new.group_id and gt.team_id = new.away_team_id
    ) then
      raise exception 'The away team is not in this group.' using errcode = '23514';
    end if;
    if new.next_match_id is not null then
      raise exception 'Only knockout matches link to a next match; group winners are placed by hand.' using errcode = '23514';
    end if;
  else
    if new.group_id is not null then
      raise exception 'A knockout match has no group.' using errcode = '23514';
    end if;
    if new.round_no is null then
      raise exception 'A knockout match needs a round number.' using errcode = '23514';
    end if;
    if new.home_team_id is not null and not exists (
      select 1 from public.tournament_teams tt where tt.tournament_id = new.tournament_id and tt.team_id = new.home_team_id
    ) then
      raise exception 'The home team is not in this tournament.' using errcode = '23514';
    end if;
    if new.away_team_id is not null and not exists (
      select 1 from public.tournament_teams tt where tt.tournament_id = new.tournament_id and tt.team_id = new.away_team_id
    ) then
      raise exception 'The away team is not in this tournament.' using errcode = '23514';
    end if;
  end if;

  if new.next_match_id is not null then
    select * into v_next from public.matches m where m.id = new.next_match_id;
    if v_next.id is null or v_next.tournament_id <> new.tournament_id then
      raise exception 'The next match must be in the same tournament.' using errcode = '23514';
    end if;
    select * into v_next_stage from public.stages s where s.id = v_next.stage_id;
    if v_next_stage.type <> 'knockout' then
      raise exception 'The next match must be a knockout match.' using errcode = '23514';
    end if;
    if v_next.round_no is null or v_next.round_no <= new.round_no then
      raise exception 'The next match must be in a later knockout round.' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger matches_check_fixture
  before insert or update of tournament_id, stage_id, group_id, home_team_id, away_team_id,
    round_no, next_match_id, next_match_side on public.matches
  for each row execute function private.check_match_fixture();

-- One match per next-match slot: two matches can't both send their winner to the same side.
create unique index matches_next_slot_unique
  on public.matches (next_match_id, next_match_side) where next_match_id is not null;

-- ---------------------------------------------------------------------------
-- Triggers: lineups, events, full-time entries reference the right people
-- ---------------------------------------------------------------------------

-- The team is one of the match's two teams.
create function private.check_match_team()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.matches m
    where m.id = new.match_id and new.team_id in (m.home_team_id, m.away_team_id)
  ) then
    raise exception 'The team is not playing this match.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger match_team_sheets_check_team
  before insert or update on public.match_team_sheets
  for each row execute function private.check_match_team();

create trigger match_lineups_check_team
  before insert or update of team_id on public.match_lineups
  for each row execute function private.check_match_team();

-- The player (and the assist) must be on that team's sheet for this match.
create function private.check_match_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.match_lineups l
    where l.match_id = new.match_id and l.team_id = new.team_id and l.person_id = new.person_id
  ) then
    raise exception 'The player is not on this team''s sheet for this match.' using errcode = '23514';
  end if;
  if new.assist_person_id is not null and not exists (
    select 1 from public.match_lineups l
    where l.match_id = new.match_id and l.team_id = new.team_id and l.person_id = new.assist_person_id
  ) then
    raise exception 'The assisting player is not on this team''s sheet for this match.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger match_events_check
  before insert or update on public.match_events
  for each row execute function private.check_match_event();

-- Full-time entries belong to players on a sheet; awards to players who appeared.
create function private.check_match_person(p_match_id uuid, p_person_id uuid, p_appeared boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.match_lineups l
    where l.match_id = p_match_id and l.person_id = p_person_id and (not p_appeared or l.appeared)
  ) then
    if p_appeared then
      raise exception 'The player did not appear in this match.' using errcode = '23514';
    end if;
    raise exception 'The player is not on a sheet for this match.' using errcode = '23514';
  end if;
end;
$$;

create function private.check_match_player_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_match_person(new.match_id, new.person_id, false);
  return new;
end;
$$;

create trigger match_player_stats_check
  before insert or update on public.match_player_stats
  for each row execute function private.check_match_player_stats();

create function private.check_match_award()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_match_person(new.match_id, new.person_id, true);
  return new;
end;
$$;

create trigger match_awards_check
  before insert or update on public.match_awards
  for each row execute function private.check_match_award();

-- A player can't be marked as not having appeared while he has events or an award.
create function private.check_lineup_appeared()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.appeared and not new.appeared and (
    exists (select 1 from public.match_events e where e.match_id = new.match_id and new.person_id in (e.person_id, e.assist_person_id))
    or exists (select 1 from public.match_awards a where a.match_id = new.match_id and a.person_id = new.person_id)
  ) then
    raise exception 'The player has events or an award in this match, so he played.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger match_lineups_check_appeared
  before update of appeared on public.match_lineups
  for each row execute function private.check_lineup_appeared();

-- A player can't leave a sheet while he has events in the match.
create function private.check_lineup_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.match_events e
    where e.match_id = old.match_id and old.person_id in (e.person_id, e.assist_person_id)
  ) then
    raise exception 'The player has events in this match and can''t be taken off the sheet.' using errcode = '23503';
  end if;
  return old;
end;
$$;

create trigger match_lineups_check_removal
  before delete on public.match_lineups
  for each row execute function private.check_lineup_removal();

-- A tournament award goes to a player who appeared in one of its finished matches.
create function private.check_tournament_award()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.match_lineups l
    join public.matches m on m.id = l.match_id
    where m.tournament_id = new.tournament_id and m.status = 'finished'
      and l.person_id = new.person_id and l.appeared
  ) then
    raise exception 'The player did not appear in a finished match of this tournament.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger tournament_awards_check
  before insert or update on public.tournament_awards
  for each row execute function private.check_tournament_award();

-- ---------------------------------------------------------------------------
-- Trigger: score cache (schema.md 4.4 "Score rule")
-- ---------------------------------------------------------------------------

-- goal by team X → X scores; own goal by a player of team X → the other team scores.
create function private.recalc_match_score(p_match_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.matches m
  set home_score = (
        select count(*) from public.match_events e
        where e.match_id = m.id
          and ((e.type = 'goal' and e.team_id = m.home_team_id)
            or (e.type = 'own_goal' and e.team_id = m.away_team_id))
      ),
      away_score = (
        select count(*) from public.match_events e
        where e.match_id = m.id
          and ((e.type = 'goal' and e.team_id = m.away_team_id)
            or (e.type = 'own_goal' and e.team_id = m.home_team_id))
      )
  where m.id = p_match_id
$$;

create function private.match_events_recalc_score()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform private.recalc_match_score(new.match_id);
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.match_id <> new.match_id) then
    perform private.recalc_match_score(old.match_id);
  end if;
  return null;
end;
$$;

create trigger match_events_score
  after insert or update or delete on public.match_events
  for each row execute function private.match_events_recalc_score();

-- ---------------------------------------------------------------------------
-- Triggers: audit log (schema.md 4.6 "Match actions")
-- ---------------------------------------------------------------------------

create function private.audit_matches()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('match.' || new.status, 'matches', new.id::text, null,
      jsonb_build_object('tournament_id', new.tournament_id, 'stage_id', new.stage_id,
        'group_id', new.group_id, 'round_label', new.round_label, 'round_no', new.round_no,
        'home_team_id', new.home_team_id, 'away_team_id', new.away_team_id,
        'kickoff_at', new.kickoff_at, 'venue', new.venue,
        'next_match_id', new.next_match_id, 'next_match_side', new.next_match_side));
    return null;
  end if;
  if tg_op = 'DELETE' then
    perform private.write_audit('match.delete', 'matches', old.id::text,
      jsonb_build_object('tournament_id', old.tournament_id, 'stage_id', old.stage_id,
        'home_team_id', old.home_team_id, 'away_team_id', old.away_team_id,
        'kickoff_at', old.kickoff_at, 'round_label', old.round_label), null);
    return null;
  end if;
  if new.status is distinct from old.status then
    perform private.write_audit('match.' || new.status, 'matches', new.id::text,
      jsonb_build_object('status', old.status, 'home_score', old.home_score, 'away_score', old.away_score,
        'home_pens', old.home_pens, 'away_pens', old.away_pens, 'winner_team_id', old.winner_team_id),
      jsonb_build_object('status', new.status, 'home_score', new.home_score, 'away_score', new.away_score,
        'home_pens', new.home_pens, 'away_pens', new.away_pens, 'winner_team_id', new.winner_team_id));
  end if;
  if new.stage_id is distinct from old.stage_id or new.group_id is distinct from old.group_id
    or new.round_label is distinct from old.round_label or new.round_no is distinct from old.round_no
    or new.match_no is distinct from old.match_no
    or new.home_team_id is distinct from old.home_team_id or new.away_team_id is distinct from old.away_team_id
    or new.kickoff_at is distinct from old.kickoff_at or new.venue is distinct from old.venue
    or new.next_match_id is distinct from old.next_match_id or new.next_match_side is distinct from old.next_match_side then
    perform private.write_audit('match.update', 'matches', new.id::text,
      jsonb_build_object('stage_id', old.stage_id, 'group_id', old.group_id, 'round_label', old.round_label,
        'round_no', old.round_no, 'match_no', old.match_no, 'home_team_id', old.home_team_id,
        'away_team_id', old.away_team_id, 'kickoff_at', old.kickoff_at, 'venue', old.venue,
        'next_match_id', old.next_match_id, 'next_match_side', old.next_match_side),
      jsonb_build_object('stage_id', new.stage_id, 'group_id', new.group_id, 'round_label', new.round_label,
        'round_no', new.round_no, 'match_no', new.match_no, 'home_team_id', new.home_team_id,
        'away_team_id', new.away_team_id, 'kickoff_at', new.kickoff_at, 'venue', new.venue,
        'next_match_id', new.next_match_id, 'next_match_side', new.next_match_side));
  end if;
  return null;
end;
$$;

create trigger matches_audit
  after insert or update or delete on public.matches
  for each row execute function private.audit_matches();

create function private.audit_match_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    v_before := jsonb_build_object('match_id', old.match_id, 'team_id', old.team_id, 'type', old.type,
      'person_id', old.person_id, 'assist_person_id', old.assist_person_id, 'minute', old.minute);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    v_after := jsonb_build_object('match_id', new.match_id, 'team_id', new.team_id, 'type', new.type,
      'person_id', new.person_id, 'assist_person_id', new.assist_person_id, 'minute', new.minute);
  end if;
  perform private.write_audit(
    case tg_op when 'INSERT' then 'event.create' when 'UPDATE' then 'event.update' else 'event.delete' end,
    'match_events', coalesce(new.id, old.id)::text, v_before, v_after);
  return null;
end;
$$;

create trigger match_events_audit
  after insert or update or delete on public.match_events
  for each row execute function private.audit_match_events();

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke all on function private.check_match_fixture() from public;
revoke all on function private.check_match_team() from public;
revoke all on function private.check_match_event() from public;
revoke all on function private.check_match_person(uuid, uuid, boolean) from public;
revoke all on function private.check_match_player_stats() from public;
revoke all on function private.check_match_award() from public;
revoke all on function private.check_lineup_appeared() from public;
revoke all on function private.check_lineup_removal() from public;
revoke all on function private.check_tournament_award() from public;
revoke all on function private.recalc_match_score(uuid) from public;
revoke all on function private.match_events_recalc_score() from public;
revoke all on function private.audit_matches() from public;
revoke all on function private.audit_match_events() from public;

-- ---------------------------------------------------------------------------
-- Row-level security (schema.md 7). Reads only, except tournament_awards (admin writes).
-- ---------------------------------------------------------------------------
alter table public.matches enable row level security;
alter table public.match_team_sheets enable row level security;
alter table public.match_lineups enable row level security;
alter table public.match_events enable row level security;
alter table public.match_player_stats enable row level security;
alter table public.match_awards enable row level security;
alter table public.tournament_awards enable row level security;
alter table public.operation_keys enable row level security;

create policy "matches: readable with the tournament"
  on public.matches for select to anon, authenticated
  using (public.tournament_visible(tournament_id));

create policy "match_team_sheets: admin and that team's managers"
  on public.match_team_sheets for select to authenticated
  using (public.can_manage_team(team_id));

create policy "match_lineups: readable with the match"
  on public.match_lineups for select to anon, authenticated
  using (public.match_visible(match_id));

create policy "match_events: readable with the match"
  on public.match_events for select to anon, authenticated
  using (public.match_visible(match_id));

create policy "match_player_stats: readable with the match"
  on public.match_player_stats for select to anon, authenticated
  using (public.match_visible(match_id));

create policy "match_awards: readable with the match"
  on public.match_awards for select to anon, authenticated
  using (public.match_visible(match_id));

create policy "tournament_awards: readable with the tournament"
  on public.tournament_awards for select to anon, authenticated
  using (public.tournament_visible(tournament_id));
create policy "tournament_awards: admin inserts"
  on public.tournament_awards for insert to authenticated with check (public.is_admin());
create policy "tournament_awards: admin updates"
  on public.tournament_awards for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "tournament_awards: admin deletes"
  on public.tournament_awards for delete to authenticated using (public.is_admin());

revoke all on public.matches, public.match_team_sheets, public.match_lineups, public.match_events,
  public.match_player_stats, public.match_awards, public.tournament_awards, public.operation_keys
  from anon, authenticated;
grant select on public.matches, public.match_lineups, public.match_events, public.match_player_stats,
  public.match_awards, public.tournament_awards to anon, authenticated;
grant select on public.match_team_sheets to authenticated;
grant insert, update, delete on public.tournament_awards to authenticated;
