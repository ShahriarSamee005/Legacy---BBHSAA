-- Step 3.1: tournament schema (schema.md 3, 4.3, 7; prd.md R1–R3, 6.1.5; appflow.md 7 steps 1–4).
-- Tables: tournaments, tournament_teams, stages, groups, group_teams. No functions yet: schema.md 7
-- gives admins direct insert/update/delete on these tables (the 3.3 builder writes them), so the
-- data rules live in constraints and triggers here, whoever writes. Matches arrive in 3.2.

-- ---------------------------------------------------------------------------
-- Enums (schema.md 3)
-- ---------------------------------------------------------------------------
create type public.tournament_status as enum ('draft', 'upcoming', 'live', 'completed');
create type public.stage_type as enum ('league', 'knockout');

-- ---------------------------------------------------------------------------
-- Tables (schema.md 4.3)
-- ---------------------------------------------------------------------------

-- A tournament is a draft until the admin publishes it (appflow.md 7 step 6).
create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  sport public.sport not null default 'football',
  name text not null
    check (name = btrim(name) and char_length(name) between 2 and 80),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 80),
  season_year smallint not null check (season_year between 1990 and 2100),
  status public.tournament_status not null default 'draft',
  start_date date,
  end_date date,
  logo_path text,
  banner_path text,
  players_on_field smallint not null default 6 check (players_on_field between 1 and 11),
  squad_size smallint not null default 10 check (squad_size between 1 and 30),
  match_minutes smallint not null default 30 check (match_minutes between 1 and 180),
  points_win smallint not null default 3 check (points_win >= 0),
  points_draw smallint not null default 1 check (points_draw >= 0),
  points_loss smallint not null default 0 check (points_loss >= 0),
  tiebreakers jsonb not null default '["points","goal_diff","goals_for","head_to_head"]'::jsonb
    check (jsonb_typeof(tiebreakers) = 'array'),
  created_by uuid default auth.uid() references public.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (start_date is null or end_date is null or end_date >= start_date),
  check (players_on_field <= squad_size)
);

create index tournaments_status_idx on public.tournaments (status);
create index tournaments_season_idx on public.tournaments (season_year desc);

-- Participating teams (prd.md R2). The team must be active and play the tournament's sport (trigger).
create table public.tournament_teams (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  team_id uuid not null references public.teams (id),
  primary key (tournament_id, team_id)
);

create index tournament_teams_team_idx on public.tournament_teams (team_id);

-- Stages in order (prd.md R3): league (with groups) or knockout.
create table public.stages (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  type public.stage_type not null,
  order_no smallint not null check (order_no >= 1),
  unique (tournament_id, order_no)
);

-- Only league stages have groups (trigger). A plain league = one group.
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  stage_id uuid not null references public.stages (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 40)
);

create unique index group_name_unique_in_stage on public.groups (stage_id, lower(name));

-- A team in a group must be entered in the tournament, and sits in one group per stage (trigger).
create table public.group_teams (
  group_id uuid not null references public.groups (id) on delete cascade,
  team_id uuid not null references public.teams (id),
  primary key (group_id, team_id)
);

create index group_teams_team_idx on public.group_teams (team_id);

-- ---------------------------------------------------------------------------
-- Helpers for RLS (public, like the other role helpers; schema.md 7)
-- ---------------------------------------------------------------------------

-- Public once published; drafts are for admins only.
create function public.tournament_visible(p_tournament_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tournaments t
    where t.id = p_tournament_id and (t.status <> 'draft' or public.is_admin())
  )
$$;

create function public.stage_visible(p_stage_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.stages s
    join public.tournaments t on t.id = s.tournament_id
    where s.id = p_stage_id and (t.status <> 'draft' or public.is_admin())
  )
$$;

create function public.group_visible(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.groups g
    join public.stages s on s.id = g.stage_id
    join public.tournaments t on t.id = s.tournament_id
    where g.id = p_group_id and (t.status <> 'draft' or public.is_admin())
  )
$$;

-- ---------------------------------------------------------------------------
-- Triggers: data rules
-- ---------------------------------------------------------------------------

create trigger tournaments_set_updated_at
  before update on public.tournaments
  for each row execute function private.set_updated_at();

-- Only active teams enter a tournament (prd.md 6.1.5), and only teams of its sport.
create function private.check_tournament_team()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.teams%rowtype;
  v_sport public.sport;
begin
  select * into v_team from public.teams t where t.id = new.team_id;
  select t.sport into v_sport from public.tournaments t where t.id = new.tournament_id;
  if v_team.status is distinct from 'active' then
    raise exception 'Only active teams can enter a tournament.' using errcode = '23514';
  end if;
  if v_team.sport is distinct from v_sport then
    raise exception 'The team does not play this tournament''s sport.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger tournament_teams_check
  before insert or update on public.tournament_teams
  for each row execute function private.check_tournament_team();

-- A team leaves the tournament only after leaving its groups (group_teams can't reference
-- tournament_teams with a foreign key, since they hang off different parents).
create function private.check_tournament_team_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.group_teams gt
    join public.groups g on g.id = gt.group_id
    join public.stages s on s.id = g.stage_id
    where s.tournament_id = old.tournament_id and gt.team_id = old.team_id
  ) then
    raise exception 'Remove the team from its group first.' using errcode = '23503';
  end if;
  return old;
end;
$$;

create trigger tournament_teams_check_removal
  before delete on public.tournament_teams
  for each row execute function private.check_tournament_team_removal();

-- The sport can't change once teams have entered.
create function private.check_tournament_sport_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sport is distinct from old.sport
    and exists (select 1 from public.tournament_teams tt where tt.tournament_id = new.id) then
    raise exception 'The sport can''t change once teams have entered.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger tournaments_check_sport_change
  before update of sport on public.tournaments
  for each row execute function private.check_tournament_sport_change();

-- Groups belong to league stages only (schema.md 4.3).
create function private.check_group_stage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.stages s where s.id = new.stage_id and s.type = 'league'
  ) then
    raise exception 'Only a league stage has groups.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger groups_check_stage
  before insert or update of stage_id on public.groups
  for each row execute function private.check_group_stage();

-- A stage with groups stays a league stage.
create function private.check_stage_type_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.type = 'knockout' and old.type = 'league'
    and exists (select 1 from public.groups g where g.stage_id = new.id) then
    raise exception 'Delete the stage''s groups before making it a knockout stage.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger stages_check_type_change
  before update of type on public.stages
  for each row execute function private.check_stage_type_change();

-- A group's team must be entered in the tournament, and may sit in one group per stage.
create function private.check_group_team()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stage_id uuid;
  v_tournament_id uuid;
begin
  select s.id, s.tournament_id into v_stage_id, v_tournament_id
  from public.groups g join public.stages s on s.id = g.stage_id
  where g.id = new.group_id;
  if not exists (
    select 1 from public.tournament_teams tt
    where tt.tournament_id = v_tournament_id and tt.team_id = new.team_id
  ) then
    raise exception 'The team is not in this tournament.' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.group_teams gt
    join public.groups g on g.id = gt.group_id
    where g.stage_id = v_stage_id and gt.team_id = new.team_id and gt.group_id <> new.group_id
  ) then
    raise exception 'The team is already in another group of this stage.' using errcode = '23505';
  end if;
  return new;
end;
$$;

create trigger group_teams_check
  before insert or update on public.group_teams
  for each row execute function private.check_group_team();

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke all on function private.check_tournament_team() from public;
revoke all on function private.check_tournament_team_removal() from public;
revoke all on function private.check_tournament_sport_change() from public;
revoke all on function private.check_group_stage() from public;
revoke all on function private.check_stage_type_change() from public;
revoke all on function private.check_group_team() from public;

-- ---------------------------------------------------------------------------
-- Row-level security (schema.md 7): public when the tournament isn't a draft; admins read
-- and write everything. Admins are the only direct writers in the whole schema; is_admin()
-- is false for a blocked admin, so a blocked account can't write here either.
-- ---------------------------------------------------------------------------
alter table public.tournaments enable row level security;
alter table public.tournament_teams enable row level security;
alter table public.stages enable row level security;
alter table public.groups enable row level security;
alter table public.group_teams enable row level security;

create policy "tournaments: anyone can read published; admin sees drafts"
  on public.tournaments for select to anon, authenticated
  using (status <> 'draft' or public.is_admin());
create policy "tournaments: admin inserts"
  on public.tournaments for insert to authenticated with check (public.is_admin());
create policy "tournaments: admin updates"
  on public.tournaments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "tournaments: admin deletes"
  on public.tournaments for delete to authenticated using (public.is_admin());

create policy "tournament_teams: readable with the tournament"
  on public.tournament_teams for select to anon, authenticated
  using (public.tournament_visible(tournament_id));
create policy "tournament_teams: admin inserts"
  on public.tournament_teams for insert to authenticated with check (public.is_admin());
create policy "tournament_teams: admin updates"
  on public.tournament_teams for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "tournament_teams: admin deletes"
  on public.tournament_teams for delete to authenticated using (public.is_admin());

create policy "stages: readable with the tournament"
  on public.stages for select to anon, authenticated
  using (public.tournament_visible(tournament_id));
create policy "stages: admin inserts"
  on public.stages for insert to authenticated with check (public.is_admin());
create policy "stages: admin updates"
  on public.stages for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "stages: admin deletes"
  on public.stages for delete to authenticated using (public.is_admin());

create policy "groups: readable with the tournament"
  on public.groups for select to anon, authenticated
  using (public.stage_visible(stage_id));
create policy "groups: admin inserts"
  on public.groups for insert to authenticated with check (public.is_admin());
create policy "groups: admin updates"
  on public.groups for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "groups: admin deletes"
  on public.groups for delete to authenticated using (public.is_admin());

create policy "group_teams: readable with the tournament"
  on public.group_teams for select to anon, authenticated
  using (public.group_visible(group_id));
create policy "group_teams: admin inserts"
  on public.group_teams for insert to authenticated with check (public.is_admin());
create policy "group_teams: admin updates"
  on public.group_teams for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "group_teams: admin deletes"
  on public.group_teams for delete to authenticated using (public.is_admin());

revoke all on public.tournaments, public.tournament_teams, public.stages, public.groups, public.group_teams
  from anon, authenticated;
grant select on public.tournaments, public.tournament_teams, public.stages, public.groups, public.group_teams
  to anon, authenticated;
grant insert, update, delete on public.tournaments, public.tournament_teams, public.stages, public.groups, public.group_teams
  to authenticated;
