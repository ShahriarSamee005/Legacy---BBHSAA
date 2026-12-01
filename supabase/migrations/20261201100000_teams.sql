-- Step 2.1: teams schema (schema.md 3, 4.2, 4.6 audit, 6, 7; prd.md 4, 5.3, 6.1; appflow.md 4–6).
-- Tables: teams, team_members, invites. Helpers: is_team_owner, is_team_captain, can_manage_team.
-- Users never write these tables directly (schema.md principle 6): writes go through functions.

-- ---------------------------------------------------------------------------
-- Enums (schema.md 3)
-- ---------------------------------------------------------------------------
create type public.sport as enum ('football', 'cricket');
create type public.team_status as enum ('pending', 'active', 'rejected', 'archived');
create type public.invite_status as enum ('pending', 'accepted', 'declined', 'cancelled');
create type public.membership_end as enum ('left', 'removed', 'merged');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Teams are permanent (prd.md T4). Pending until an admin approves (prd.md 6.1.5).
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  sport public.sport not null default 'football',
  name text not null
    check (name = btrim(name) and char_length(name) between 2 and 60),
  short_name text not null check (short_name ~ '^[A-Z]{3,4}$'),
  logo_path text,
  jersey_path text,
  primary_color text not null default '#2460A8' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  status public.team_status not null default 'pending',
  owner_person_id uuid not null references public.people (id),
  captain_person_id uuid references public.people (id) on delete set null,
  requested_by uuid references public.accounts (id) on delete set null,
  reviewed_by uuid references public.accounts (id) on delete set null,
  reviewed_at timestamptz,
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index team_name_unique
  on public.teams (sport, lower(name)) where status in ('pending', 'active');
create index teams_owner_idx on public.teams (owner_person_id);

-- Current squad and history in one table: left_at null = current member (schema.md principle 4).
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id),
  person_id uuid not null references public.people (id),
  sport public.sport not null,
  jersey_number smallint check (jersey_number between 0 and 99),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  end_reason public.membership_end,
  added_by uuid references public.accounts (id) on delete set null,
  check ((left_at is null) = (end_reason is null))
);

-- Rule 6.1.1: one team per sport at a time
create unique index one_current_team_per_sport
  on public.team_members (person_id, sport) where left_at is null;
-- Jersey numbers unique within the current squad (prd.md T8)
create unique index jersey_unique_in_squad
  on public.team_members (team_id, jersey_number)
  where left_at is null and jersey_number is not null;
create index team_members_team_idx on public.team_members (team_id);
create index team_members_person_idx on public.team_members (person_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id),
  person_id uuid not null references public.people (id),
  invited_by uuid references public.accounts (id) on delete set null,
  status public.invite_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create unique index one_pending_invite
  on public.invites (team_id, person_id) where status = 'pending';
create index invites_person_idx on public.invites (person_id);
create index invites_team_idx on public.invites (team_id);

-- ---------------------------------------------------------------------------
-- Helpers (public: used by RLS policies, storage rules and the app; schema.md 7)
-- ---------------------------------------------------------------------------

create function public.is_team_owner(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.teams t
    where t.id = p_team_id and t.owner_person_id = public.my_person_id()
  )
$$;

create function public.is_team_captain(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.teams t
    where t.id = p_team_id and t.captain_person_id = public.my_person_id()
  )
$$;

-- Owner, captain or admin (prd.md 4: an owner can do everything a captain can).
create function public.can_manage_team(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or public.is_team_owner(p_team_id) or public.is_team_captain(p_team_id)
$$;

-- The team a person currently plays football for, or null.
create function public.current_football_team(p_person_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select tm.team_id from public.team_members tm
  where tm.person_id = p_person_id and tm.sport = 'football' and tm.left_at is null
$$;

-- ---------------------------------------------------------------------------
-- Triggers: data rules
-- ---------------------------------------------------------------------------

-- team_members.sport is copied from the team (schema.md 4.2).
create function private.team_members_set_sport()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select t.sport into new.sport from public.teams t where t.id = new.team_id;
  return new;
end;
$$;

create trigger team_members_set_sport
  before insert on public.team_members
  for each row execute function private.team_members_set_sport();

-- A captain must be a current member (prd.md 6.1.4).
create function private.check_team_captain()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.captain_person_id is not null and not exists (
    select 1 from public.team_members tm
    where tm.team_id = new.id and tm.person_id = new.captain_person_id and tm.left_at is null
  ) then
    raise exception 'The captain must be a current member of the team.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger teams_check_captain
  before insert or update of captain_person_id on public.teams
  for each row execute function private.check_team_captain();

-- When a membership ends, a captain stops being captain (appflow.md 6c).
create function private.clear_captain_on_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.left_at is null and new.left_at is not null then
    update public.teams
    set captain_person_id = null
    where id = new.team_id and captain_person_id = new.person_id;
  end if;
  return null;
end;
$$;

create trigger team_members_clear_captain
  after update of left_at on public.team_members
  for each row execute function private.clear_captain_on_leave();

create trigger teams_set_updated_at
  before update on public.teams
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Triggers: card_version bumps (schema.md 4.1 "card_version bumps")
-- ---------------------------------------------------------------------------

-- Membership added or ended → that person's card shows a different team.
create function private.bump_card_version_on_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.left_at is distinct from old.left_at then
    update public.football_profiles fp
    set card_version = fp.card_version + 1
    where fp.person_id = new.person_id;
  end if;
  return null;
end;
$$;

create trigger team_members_bump_card_version
  after insert or update of left_at on public.team_members
  for each row execute function private.bump_card_version_on_membership();

-- Team name, short name, logo or colour changed → every current member's card.
create function private.bump_card_version_on_team()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.name is distinct from old.name
    or new.short_name is distinct from old.short_name
    or new.logo_path is distinct from old.logo_path
    or new.primary_color is distinct from old.primary_color then
    update public.football_profiles fp
    set card_version = fp.card_version + 1
    from public.team_members tm
    where tm.person_id = fp.person_id and tm.team_id = new.id and tm.left_at is null;
  end if;
  return null;
end;
$$;

create trigger teams_bump_card_version
  after update on public.teams
  for each row execute function private.bump_card_version_on_team();

-- ---------------------------------------------------------------------------
-- Triggers: audit log (schema.md 4.6 "Team actions")
-- ---------------------------------------------------------------------------

create function private.audit_teams()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('team.' || new.status, 'teams', new.id::text, null,
      jsonb_build_object('name', new.name, 'short_name', new.short_name, 'status', new.status,
        'owner_person_id', new.owner_person_id, 'requested_by', new.requested_by));
    return null;
  end if;
  if new.status is distinct from old.status then
    perform private.write_audit('team.' || new.status, 'teams', new.id::text,
      jsonb_build_object('status', old.status),
      jsonb_build_object('status', new.status, 'reviewed_by', new.reviewed_by,
        'reject_reason', new.reject_reason));
  end if;
  if new.name is distinct from old.name
    or new.short_name is distinct from old.short_name
    or new.logo_path is distinct from old.logo_path
    or new.jersey_path is distinct from old.jersey_path
    or new.primary_color is distinct from old.primary_color then
    perform private.write_audit('team.update', 'teams', new.id::text,
      jsonb_build_object('name', old.name, 'short_name', old.short_name, 'logo_path', old.logo_path,
        'jersey_path', old.jersey_path, 'primary_color', old.primary_color),
      jsonb_build_object('name', new.name, 'short_name', new.short_name, 'logo_path', new.logo_path,
        'jersey_path', new.jersey_path, 'primary_color', new.primary_color));
  end if;
  if new.captain_person_id is distinct from old.captain_person_id then
    perform private.write_audit('team.captain', 'teams', new.id::text,
      jsonb_build_object('captain_person_id', old.captain_person_id),
      jsonb_build_object('captain_person_id', new.captain_person_id));
  end if;
  if new.owner_person_id is distinct from old.owner_person_id then
    perform private.write_audit('team.owner', 'teams', new.id::text,
      jsonb_build_object('owner_person_id', old.owner_person_id),
      jsonb_build_object('owner_person_id', new.owner_person_id));
  end if;
  return null;
end;
$$;

create trigger teams_audit
  after insert or update on public.teams
  for each row execute function private.audit_teams();

create function private.audit_team_members()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('membership.add', 'team_members', new.id::text, null,
      jsonb_build_object('team_id', new.team_id, 'person_id', new.person_id,
        'jersey_number', new.jersey_number, 'added_by', new.added_by));
  elsif old.left_at is null and new.left_at is not null then
    perform private.write_audit('membership.end', 'team_members', new.id::text,
      jsonb_build_object('team_id', new.team_id, 'person_id', new.person_id),
      jsonb_build_object('left_at', new.left_at, 'end_reason', new.end_reason));
  end if;
  return null;
end;
$$;

create trigger team_members_audit
  after insert or update of left_at on public.team_members
  for each row execute function private.audit_team_members();

create function private.audit_invites()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('invite.' || new.status, 'invites', new.id::text, null,
      jsonb_build_object('team_id', new.team_id, 'person_id', new.person_id,
        'invited_by', new.invited_by));
  elsif new.status is distinct from old.status then
    perform private.write_audit('invite.' || new.status, 'invites', new.id::text,
      jsonb_build_object('status', old.status), jsonb_build_object('status', new.status));
  end if;
  return null;
end;
$$;

create trigger invites_audit
  after insert or update of status on public.invites
  for each row execute function private.audit_invites();

-- ---------------------------------------------------------------------------
-- Shared checks for the functions below
-- ---------------------------------------------------------------------------

create function private.require_active()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
end;
$$;

-- Trimmed, upper-cased short name, or an error.
create function private.check_short_name(p_short_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := upper(btrim(p_short_name));
begin
  if v is null or v !~ '^[A-Z]{3,4}$' then
    raise exception 'Short name must be 3–4 letters.' using errcode = '22023';
  end if;
  return v;
end;
$$;

create function private.check_team_name(p_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := btrim(p_name);
begin
  if v is null or char_length(v) not between 2 and 60 then
    raise exception 'Team name must be 2–60 characters.' using errcode = '22023';
  end if;
  return v;
end;
$$;

-- Null → the default colour; otherwise a 6-digit hex.
create function private.check_team_color(p_color text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := btrim(p_color);
begin
  if v is null or v = '' then
    return '#2460A8';
  end if;
  if v !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'Team colour must be a hex colour like #2460A8.' using errcode = '22023';
  end if;
  return v;
end;
$$;

-- A team image path: null, or {team_id}/{uuid}.webp that exists in the bucket (schema.md 8).
create function private.check_team_media(p_team_id uuid, p_bucket text, p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_path is null then
    return;
  end if;
  if p_path !~ ('^' || p_team_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$') then
    raise exception 'Image path is not valid for this team.' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = p_bucket and o.name = p_path) then
    raise exception 'Image file not found.' using errcode = 'P0002';
  end if;
end;
$$;

-- Name, batch year and person existence rules shared with the identity functions.
create function private.check_person_name(p_full_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := btrim(p_full_name);
begin
  if v is null or char_length(v) not between 2 and 80 then
    raise exception 'Full name must be 2–80 characters.' using errcode = '22023';
  end if;
  return v;
end;
$$;

create function private.check_batch_year(p_batch_year integer)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_this_year integer := extract(year from now() at time zone public.app_timezone());
begin
  if p_batch_year is not null and (p_batch_year < 1961 or p_batch_year > v_this_year) then
    raise exception 'Batch year must be between 1961 and %.', v_this_year using errcode = '22023';
  end if;
end;
$$;

-- The team row, or "Team not found".
create function private.get_team(p_team_id uuid)
returns public.teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.teams;
begin
  select * into v from public.teams t where t.id = p_team_id;
  if not found then
    raise exception 'Team not found.' using errcode = 'P0002';
  end if;
  return v;
end;
$$;

-- Ends a current membership (caller already checked permissions).
create function private.end_membership(p_team_id uuid, p_person_id uuid, p_reason public.membership_end)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.team_members
  set left_at = now(), end_reason = p_reason
  where team_id = p_team_id and person_id = p_person_id and left_at is null;
  if not found then
    raise exception 'This player is not in the squad.' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Team functions (schema.md 6)
-- ---------------------------------------------------------------------------

-- Register a team: pending until an admin approves; owner = caller (prd.md T1, appflow.md 4a).
-- The owner is not added to the squad. Images can only be uploaded once the team's id exists
-- (section 8), so logo_path / jersey_path are null here in practice and set via update_team.
create function public.register_team(
  p_name text,
  p_short_name text,
  p_logo_path text,
  p_jersey_path text,
  p_primary_color text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_person uuid;
  v_team uuid := gen_random_uuid();
  v_name text := private.check_team_name(p_name);
  v_short text := private.check_short_name(p_short_name);
  v_color text := private.check_team_color(p_primary_color);
begin
  perform private.require_active();

  v_person := public.my_person_id();
  if v_person is null
    or not exists (select 1 from public.football_profiles fp where fp.person_id = v_person) then
    raise exception 'You need a football ID before registering a team.' using errcode = 'P0002';
  end if;

  perform private.check_team_media(v_team, 'team-logos', p_logo_path);
  perform private.check_team_media(v_team, 'team-jerseys', p_jersey_path);

  if exists (
    select 1 from public.teams t
    where t.sport = 'football' and lower(t.name) = lower(v_name) and t.status in ('pending', 'active')
  ) then
    raise exception 'A team with this name already exists.' using errcode = '23505';
  end if;

  insert into public.teams (id, name, short_name, logo_path, jersey_path, primary_color, status,
    owner_person_id, requested_by)
  values (v_team, v_name, v_short, p_logo_path, p_jersey_path, v_color, 'pending', v_person, v_uid);

  return v_team;
end;
$$;

-- Admin creates an active team for an owner, who may be unclaimed (prd.md T2, appflow.md 4b).
create function public.admin_create_team(
  p_name text,
  p_short_name text,
  p_logo_path text,
  p_jersey_path text,
  p_primary_color text,
  p_owner_person_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_team uuid := gen_random_uuid();
  v_name text := private.check_team_name(p_name);
  v_short text := private.check_short_name(p_short_name);
  v_color text := private.check_team_color(p_primary_color);
begin
  if not public.is_admin() then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.people p where p.id = p_owner_person_id and p.deleted_at is null
  ) then
    raise exception 'Owner not found.' using errcode = 'P0002';
  end if;

  perform private.check_team_media(v_team, 'team-logos', p_logo_path);
  perform private.check_team_media(v_team, 'team-jerseys', p_jersey_path);

  if exists (
    select 1 from public.teams t
    where t.sport = 'football' and lower(t.name) = lower(v_name) and t.status in ('pending', 'active')
  ) then
    raise exception 'A team with this name already exists.' using errcode = '23505';
  end if;

  insert into public.teams (id, name, short_name, logo_path, jersey_path, primary_color, status,
    owner_person_id, reviewed_by, reviewed_at)
  values (v_team, v_name, v_short, p_logo_path, p_jersey_path, v_color, 'active',
    p_owner_person_id, v_uid, now());

  return v_team;
end;
$$;

-- Owner or admin edits every team field; saves all fields at once (an empty optional clears it).
create function public.update_team(
  p_team_id uuid,
  p_name text,
  p_short_name text,
  p_logo_path text,
  p_jersey_path text,
  p_primary_color text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.teams;
  v_name text := private.check_team_name(p_name);
  v_short text := private.check_short_name(p_short_name);
  v_color text := private.check_team_color(p_primary_color);
begin
  perform private.require_active();
  v_team := private.get_team(p_team_id);

  if not (public.is_admin() or public.is_team_owner(p_team_id)) then
    raise exception 'Only the owner or an admin can edit this team.' using errcode = '42501';
  end if;
  if v_team.status not in ('pending', 'active') then
    raise exception 'This team can''t be edited.' using errcode = '22023';
  end if;

  perform private.check_team_media(p_team_id, 'team-logos', p_logo_path);
  perform private.check_team_media(p_team_id, 'team-jerseys', p_jersey_path);

  if exists (
    select 1 from public.teams t
    where t.sport = v_team.sport and lower(t.name) = lower(v_name)
      and t.status in ('pending', 'active') and t.id <> p_team_id
  ) then
    raise exception 'A team with this name already exists.' using errcode = '23505';
  end if;

  update public.teams
  set name = v_name,
      short_name = v_short,
      logo_path = p_logo_path,
      jersey_path = p_jersey_path,
      primary_color = v_color
  where id = p_team_id;
end;
$$;

-- Admin approves or rejects a pending team (appflow.md 4a, 12). A reject needs a reason.
create function public.review_team(p_team_id uuid, p_approve boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.teams;
  v_reason text := nullif(btrim(p_reason), '');
begin
  if not public.is_admin() then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  v_team := private.get_team(p_team_id);
  if v_team.status <> 'pending' then
    raise exception 'This team has already been reviewed.' using errcode = '22023';
  end if;
  if not coalesce(p_approve, false) and (v_reason is null or char_length(v_reason) not between 3 and 500) then
    raise exception 'A reason of 3–500 characters is needed to reject a team.' using errcode = '22023';
  end if;
  -- always set (possibly empty) so no earlier reason in this transaction leaks into the log
  perform set_config('app.audit_reason', coalesce(v_reason, ''), true);

  update public.teams
  set status = case when coalesce(p_approve, false) then 'active' else 'rejected' end::public.team_status,
      reviewed_by = (select auth.uid()),
      reviewed_at = now(),
      reject_reason = case when coalesce(p_approve, false) then null else v_reason end
  where id = p_team_id;
end;
$$;

-- Owner or admin picks the captain from the current squad; null clears it (appflow.md 5).
create function public.set_captain(p_team_id uuid, p_person_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.teams;
begin
  perform private.require_active();
  v_team := private.get_team(p_team_id);

  if not (public.is_admin() or public.is_team_owner(p_team_id)) then
    raise exception 'Only the owner or an admin can appoint the captain.' using errcode = '42501';
  end if;
  if v_team.status not in ('pending', 'active') then
    raise exception 'This team can''t be edited.' using errcode = '22023';
  end if;
  if p_person_id is not null and not exists (
    select 1 from public.team_members tm
    where tm.team_id = p_team_id and tm.person_id = p_person_id and tm.left_at is null
  ) then
    raise exception 'The captain must be a current member of the team.' using errcode = '23514';
  end if;

  update public.teams set captain_person_id = p_person_id where id = p_team_id;
end;
$$;

-- Captain, owner or admin invites a claimed free agent (prd.md T5, appflow.md 6a).
create function public.invite_player(p_team_id uuid, p_person_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.teams;
  v_invite uuid;
  v_account uuid;
  v_deleted timestamptz;
begin
  perform private.require_active();
  v_team := private.get_team(p_team_id);

  if not public.can_manage_team(p_team_id) then
    raise exception 'Only the team''s captain, owner or an admin can invite players.' using errcode = '42501';
  end if;
  if v_team.status <> 'active' then
    raise exception 'This team isn''t active yet.' using errcode = '22023';
  end if;

  select p.account_id, p.deleted_at into v_account, v_deleted
  from public.people p where p.id = p_person_id;
  if not found or v_deleted is not null then
    raise exception 'Player not found.' using errcode = 'P0002';
  end if;
  if v_account is null then
    raise exception 'This player hasn''t signed up, so he can''t accept an invite. Add him to the squad directly.'
      using errcode = '22023';
  end if;
  if exists (
    select 1 from public.team_members tm
    where tm.person_id = p_person_id and tm.sport = v_team.sport and tm.left_at is null
  ) then
    raise exception 'This player is already in a team.' using errcode = '23505';
  end if;
  if exists (
    select 1 from public.invites i
    where i.team_id = p_team_id and i.person_id = p_person_id and i.status = 'pending'
  ) then
    raise exception 'This player already has a pending invite from this team.' using errcode = '23505';
  end if;

  insert into public.invites (team_id, person_id, invited_by)
  values (p_team_id, p_person_id, (select auth.uid()))
  returning id into v_invite;

  return v_invite;
end;
$$;

-- The invited player accepts or declines (appflow.md 6a). Accepting joins the squad and cancels
-- his other pending invites.
create function public.respond_invite(p_invite_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.invites;
  v_team public.teams;
  v_person uuid;
begin
  perform private.require_active();
  v_person := public.my_person_id();

  select * into v_invite from public.invites i where i.id = p_invite_id;
  if not found or v_invite.person_id is distinct from v_person then
    raise exception 'Invite not found.' using errcode = 'P0002';
  end if;
  if v_invite.status <> 'pending' then
    raise exception 'This invite is no longer open.' using errcode = '22023';
  end if;

  if not coalesce(p_accept, false) then
    update public.invites set status = 'declined', responded_at = now() where id = p_invite_id;
    return;
  end if;

  v_team := private.get_team(v_invite.team_id);
  if v_team.status <> 'active' then
    raise exception 'This team is no longer active.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.team_members tm
    where tm.person_id = v_person and tm.sport = v_team.sport and tm.left_at is null
  ) then
    raise exception 'You''ve already joined another team.' using errcode = '23505';
  end if;

  insert into public.team_members (team_id, person_id, added_by)
  values (v_invite.team_id, v_person, v_invite.invited_by);

  update public.invites set status = 'accepted', responded_at = now() where id = p_invite_id;
  update public.invites set status = 'cancelled', responded_at = now()
  where person_id = v_person and status = 'pending';
end;
$$;

-- Captain, owner or admin withdraws a pending invite (appflow.md 6a).
create function public.cancel_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.invites;
begin
  perform private.require_active();
  select * into v_invite from public.invites i where i.id = p_invite_id;
  if not found or not public.can_manage_team(v_invite.team_id) then
    raise exception 'Invite not found.' using errcode = 'P0002';
  end if;
  if v_invite.status <> 'pending' then
    raise exception 'This invite is no longer open.' using errcode = '22023';
  end if;
  update public.invites set status = 'cancelled', responded_at = now() where id = p_invite_id;
end;
$$;

-- Captain, owner or admin adds a player who isn't on the app (prd.md T6, A3; appflow.md 6b).
-- Creates an unclaimed person + football profile and puts him in the squad.
create function public.add_unclaimed_player(
  p_team_id uuid,
  p_full_name text,
  p_batch_year integer,
  p_position public.football_position,
  p_jersey_number integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_team public.teams;
  v_person uuid;
  v_name text := private.check_person_name(p_full_name);
begin
  perform private.require_active();
  v_team := private.get_team(p_team_id);

  if not public.can_manage_team(p_team_id) then
    raise exception 'Only the team''s captain, owner or an admin can add players.' using errcode = '42501';
  end if;
  if v_team.status <> 'active' then
    raise exception 'This team isn''t active yet.' using errcode = '22023';
  end if;
  if p_position is null then
    raise exception 'Position is required.' using errcode = '22023';
  end if;
  perform private.check_batch_year(p_batch_year);
  if p_jersey_number is not null and p_jersey_number not between 0 and 99 then
    raise exception 'Jersey number must be 0–99.' using errcode = '22023';
  end if;
  if p_jersey_number is not null and exists (
    select 1 from public.team_members tm
    where tm.team_id = p_team_id and tm.jersey_number = p_jersey_number and tm.left_at is null
  ) then
    raise exception 'Jersey number % is already taken.', p_jersey_number using errcode = '23505';
  end if;

  insert into public.people (full_name, batch_year, created_by)
  values (v_name, p_batch_year, v_uid)
  returning id into v_person;

  insert into public.football_profiles (person_id, position) values (v_person, p_position);
  insert into public.people_private (person_id) values (v_person);

  insert into public.team_members (team_id, person_id, jersey_number, added_by)
  values (p_team_id, v_person, p_jersey_number, v_uid);

  return v_person;
end;
$$;

-- Captain, owner or admin removes a player (prd.md T7). The membership is ended, not deleted.
create function public.remove_member(p_team_id uuid, p_person_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_active();
  perform private.get_team(p_team_id);
  if not public.can_manage_team(p_team_id) then
    raise exception 'Only the team''s captain, owner or an admin can remove players.' using errcode = '42501';
  end if;
  perform private.end_membership(p_team_id, p_person_id, 'removed');
end;
$$;

-- A player leaves his team (prd.md T7, appflow.md 6c).
create function public.leave_team(p_team_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid;
begin
  perform private.require_active();
  v_person := public.my_person_id();
  if v_person is null then
    raise exception 'You don''t have a football ID yet.' using errcode = 'P0002';
  end if;
  perform private.end_membership(p_team_id, v_person, 'left');
end;
$$;

-- Captain, owner or admin sets a jersey number (prd.md T8, appflow.md 6d). Null clears it.
create function public.set_jersey(p_team_id uuid, p_person_id uuid, p_number integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_active();
  perform private.get_team(p_team_id);
  if not public.can_manage_team(p_team_id) then
    raise exception 'Only the team''s captain, owner or an admin can set jersey numbers.' using errcode = '42501';
  end if;
  if p_number is not null and p_number not between 0 and 99 then
    raise exception 'Jersey number must be 0–99.' using errcode = '22023';
  end if;
  if p_number is not null and exists (
    select 1 from public.team_members tm
    where tm.team_id = p_team_id and tm.jersey_number = p_number and tm.left_at is null
      and tm.person_id <> p_person_id
  ) then
    raise exception 'Jersey number % is already taken.', p_number using errcode = '23505';
  end if;

  update public.team_members
  set jersey_number = p_number
  where team_id = p_team_id and person_id = p_person_id and left_at is null;
  if not found then
    raise exception 'This player is not in the squad.' using errcode = 'P0002';
  end if;
end;
$$;

-- Admin, or the owner/captain of the player's current team, changes his position (appflow.md 6e).
-- The player changes his own via update_my_profile. Logged as person.position.
create function public.set_player_position(p_person_id uuid, p_position public.football_position)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team uuid;
  v_old public.football_position;
begin
  perform private.require_active();
  if p_position is null then
    raise exception 'Position is required.' using errcode = '22023';
  end if;

  select fp.position into v_old
  from public.football_profiles fp
  join public.people p on p.id = fp.person_id
  where fp.person_id = p_person_id and p.deleted_at is null;
  if not found then
    raise exception 'Player not found.' using errcode = 'P0002';
  end if;

  v_team := public.current_football_team(p_person_id);
  if not (public.is_admin() or (v_team is not null and public.can_manage_team(v_team))) then
    raise exception 'Only an admin or the player''s team managers can change his position.'
      using errcode = '42501';
  end if;

  if v_old is distinct from p_position then
    update public.football_profiles set position = p_position where person_id = p_person_id;
    perform private.write_audit('person.position', 'football_profiles', p_person_id::text,
      jsonb_build_object('position', v_old), jsonb_build_object('position', p_position));
  end if;
end;
$$;

-- Admin creates an unclaimed person without a football profile, e.g. an owner who won't use the
-- app (schema.md 6, appflow.md 4b). Phone goes into people_private.
create function public.admin_create_person(p_full_name text, p_batch_year integer, p_phone text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid;
  v_name text := private.check_person_name(p_full_name);
begin
  if not public.is_admin() then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  perform private.check_batch_year(p_batch_year);

  insert into public.people (full_name, batch_year, created_by)
  values (v_name, p_batch_year, (select auth.uid()))
  returning id into v_person;

  insert into public.people_private (person_id, phone)
  values (v_person, nullif(btrim(p_phone), ''));

  return v_person;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke all on function private.team_members_set_sport() from public;
revoke all on function private.check_team_captain() from public;
revoke all on function private.clear_captain_on_leave() from public;
revoke all on function private.bump_card_version_on_membership() from public;
revoke all on function private.bump_card_version_on_team() from public;
revoke all on function private.audit_teams() from public;
revoke all on function private.audit_team_members() from public;
revoke all on function private.audit_invites() from public;
revoke all on function private.require_active() from public;
revoke all on function private.check_short_name(text) from public;
revoke all on function private.check_team_name(text) from public;
revoke all on function private.check_team_color(text) from public;
revoke all on function private.check_team_media(uuid, text, text) from public;
revoke all on function private.check_person_name(text) from public;
revoke all on function private.check_batch_year(integer) from public;
revoke all on function private.get_team(uuid) from public;
revoke all on function private.end_membership(uuid, uuid, public.membership_end) from public;

revoke all on function public.register_team(text, text, text, text, text) from public, anon;
revoke all on function public.admin_create_team(text, text, text, text, text, uuid) from public, anon;
revoke all on function public.update_team(uuid, text, text, text, text, text) from public, anon;
revoke all on function public.review_team(uuid, boolean, text) from public, anon;
revoke all on function public.set_captain(uuid, uuid) from public, anon;
revoke all on function public.invite_player(uuid, uuid) from public, anon;
revoke all on function public.respond_invite(uuid, boolean) from public, anon;
revoke all on function public.cancel_invite(uuid) from public, anon;
revoke all on function public.add_unclaimed_player(uuid, text, integer, public.football_position, integer) from public, anon;
revoke all on function public.remove_member(uuid, uuid) from public, anon;
revoke all on function public.leave_team(uuid) from public, anon;
revoke all on function public.set_jersey(uuid, uuid, integer) from public, anon;
revoke all on function public.set_player_position(uuid, public.football_position) from public, anon;
revoke all on function public.admin_create_person(text, integer, text) from public, anon;

grant execute on function public.register_team(text, text, text, text, text) to authenticated;
grant execute on function public.admin_create_team(text, text, text, text, text, uuid) to authenticated;
grant execute on function public.update_team(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.review_team(uuid, boolean, text) to authenticated;
grant execute on function public.set_captain(uuid, uuid) to authenticated;
grant execute on function public.invite_player(uuid, uuid) to authenticated;
grant execute on function public.respond_invite(uuid, boolean) to authenticated;
grant execute on function public.cancel_invite(uuid) to authenticated;
grant execute on function public.add_unclaimed_player(uuid, text, integer, public.football_position, integer) to authenticated;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
grant execute on function public.leave_team(uuid) to authenticated;
grant execute on function public.set_jersey(uuid, uuid, integer) to authenticated;
grant execute on function public.set_player_position(uuid, public.football_position) to authenticated;
grant execute on function public.admin_create_person(text, integer, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security (schema.md 7). Reads only; there are no write policies at all.
-- ---------------------------------------------------------------------------
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.invites enable row level security;

create policy "teams: anyone can read active teams; requester and admin see all"
  on public.teams for select to anon, authenticated
  using (
    status = 'active'
    or requested_by = (select auth.uid())
    or public.is_admin()
  );

create policy "team_members: anyone can read"
  on public.team_members for select to anon, authenticated
  using (true);

create policy "invites: invited person, team managers or admin can read"
  on public.invites for select to authenticated
  using (person_id = public.my_person_id() or public.can_manage_team(team_id));

revoke insert, update, delete, truncate on public.teams, public.team_members, public.invites
  from anon, authenticated;
revoke select on public.invites from anon;
grant select on public.teams, public.team_members to anon, authenticated;
grant select on public.invites to authenticated;
