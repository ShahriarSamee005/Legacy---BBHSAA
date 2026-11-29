-- Step 1.3: identity schema (schema.md 1, 3, 4.1, 4.6 audit_log, 6, 7).
-- Tables: accounts, blocked_emails, people, people_private, football_profiles, claims, audit_log.
-- Users never write these tables directly (schema.md principle 6): writes go through functions.

-- ---------------------------------------------------------------------------
-- Extensions and schemas
-- ---------------------------------------------------------------------------
create extension if not exists pg_trgm with schema extensions;

-- Internal functions live here; the Data API doesn't expose it (schema.md principle 8).
create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------------------
-- Enums (identity only; other enums arrive with their steps, schema.md 3)
-- ---------------------------------------------------------------------------
create type public.account_status as enum ('active', 'blocked');
create type public.football_position as enum ('GK', 'DEF', 'MID', 'FWD');
create type public.claim_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type public.card_photo_mode as enum ('cutout', 'original');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One row per login, created by the sign-up trigger below.
create table public.accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  email text check (email is null or email = lower(email)),
  display_name text,
  is_admin boolean not null default false,
  status public.account_status not null default 'active',
  blocked_reason text,
  blocked_at timestamptz,
  blocked_by uuid references public.accounts (id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index accounts_email_unique on public.accounts (lower(email)) where email is not null;

-- A real human: player, owner, or both. account_id null = unclaimed.
create table public.people (
  id uuid primary key default gen_random_uuid(),
  account_id uuid unique references public.accounts (id) on delete set null,
  full_name text not null
    check (full_name = btrim(full_name) and char_length(full_name) between 2 and 80),
  nickname text
    check (nickname is null or (nickname = btrim(nickname) and char_length(nickname) between 1 and 30)),
  batch_year smallint check (batch_year between 1961 and 2100),
  photo_path text,
  created_by uuid references public.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.accounts (id) on delete set null,
  delete_reason text
);

create index people_batch_year_idx on public.people (batch_year);
create index people_full_name_trgm_idx on public.people using gin (full_name extensions.gin_trgm_ops);

-- Emails that can never sign in, create or claim a profile again (prd.md 6.5).
create table public.blocked_emails (
  email text primary key check (email = lower(btrim(email))),
  reason text not null,
  person_id uuid references public.people (id) on delete set null,
  blocked_by uuid references public.accounts (id) on delete set null,
  blocked_at timestamptz not null default now()
);

-- Kept apart so RLS can hide it completely: only the person and admins can read it.
create table public.people_private (
  person_id uuid primary key references public.people (id) on delete cascade,
  phone text check (
    phone is null
    or (
      phone = btrim(phone)
      and char_length(phone) between 7 and 20
      and phone ~ '^\+?[0-9 ()-]+$'
    )
  )
);

-- The footballer's ID.
create table public.football_profiles (
  person_id uuid primary key references public.people (id) on delete cascade,
  position public.football_position not null,
  bio text check (bio is null or (bio = btrim(bio) and char_length(bio) between 1 and 300)),
  card_cutout_path text,
  card_photo_mode public.card_photo_mode not null default 'cutout',
  card_crop jsonb,
  card_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Requests to link an unclaimed profile to an account (table only in 1.3; functions in 2.6).
create table public.claims (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  account_id uuid not null references public.accounts (id) on delete cascade,
  status public.claim_status not null default 'pending',
  message text check (message is null or char_length(message) <= 500),
  reviewed_by uuid references public.accounts (id) on delete set null,
  reviewed_at timestamptz,
  reject_reason text,
  created_at timestamptz not null default now()
);

create unique index one_pending_claim_per_person on public.claims (person_id) where status = 'pending';
create unique index one_pending_claim_per_account on public.claims (account_id) where status = 'pending';

-- Who changed what (table only in 1.3; the triggers that write it arrive in 1.8).
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid references public.accounts (id) on delete set null,
  action text not null,
  table_name text,
  row_id text,
  before jsonb,
  after jsonb,
  reason text,
  created_at timestamptz not null default now()
);

create index audit_log_created_at_idx on public.audit_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Helpers (public: used by RLS policies and the app)
-- ---------------------------------------------------------------------------

-- One organisation, one timezone (schema.md principle 7).
create function public.app_timezone()
returns text
language sql
immutable
set search_path = ''
as $$ select 'Asia/Dhaka'::text $$;

-- True when the caller is signed in with an active (not blocked) account.
create function public.is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.accounts a
    where a.id = (select auth.uid()) and a.status = 'active'
  )
$$;

-- True when the caller is an active admin (a blocked admin has no powers).
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.accounts a
    where a.id = (select auth.uid()) and a.is_admin and a.status = 'active'
  )
$$;

-- The caller's own (not deleted) person id, or null.
create function public.my_person_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.people p
  where p.account_id = (select auth.uid()) and p.deleted_at is null
$$;

-- ---------------------------------------------------------------------------
-- Sign-up trigger (schema.md 4.1). Never raises: a failure would break Supabase sign-up.
-- ---------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(nullif(btrim(new.email), ''));
  v_name text := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), '')
  );
  v_status public.account_status := 'active';
  v_reason text;
begin
  begin
    if v_email is null then
      v_status := 'blocked';
      v_reason := 'no_email';
    elsif exists (select 1 from public.blocked_emails b where b.email = v_email) then
      v_status := 'blocked';
      v_reason := 'blocklisted';
    elsif exists (select 1 from public.accounts a where lower(a.email) = v_email) then
      -- identity linking didn't merge the two logins: block the second one
      v_status := 'blocked';
      v_reason := 'duplicate_email';
      v_email := null;
    end if;

    insert into public.accounts (id, email, display_name, status, blocked_reason, blocked_at)
    values (
      new.id, v_email, v_name, v_status, v_reason,
      case when v_status = 'blocked' then now() end
    );
  exception when others then
    -- No accounts row is written; the app treats a login without one as blocked (step 1.4).
    raise warning 'handle_new_user: could not create account for %: %', new.id, sqlerrm;
  end;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- updated_at and card_version triggers
-- ---------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger people_set_updated_at
  before update on public.people
  for each row execute function private.set_updated_at();

create trigger football_profiles_set_updated_at
  before update on public.football_profiles
  for each row execute function private.set_updated_at();

-- Card-affecting profile fields changed → bump this card (schema.md 4.1 "card_version bumps").
create function private.bump_card_version_on_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.position is distinct from old.position
    or new.card_cutout_path is distinct from old.card_cutout_path
    or new.card_photo_mode is distinct from old.card_photo_mode
    or new.card_crop is distinct from old.card_crop then
    new.card_version := old.card_version + 1;
  end if;
  return new;
end;
$$;

create trigger football_profiles_bump_card_version
  before update on public.football_profiles
  for each row execute function private.bump_card_version_on_profile();

-- Card-affecting person fields changed → bump that person's card.
create function private.bump_card_version_on_person()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.full_name is distinct from old.full_name
    or new.batch_year is distinct from old.batch_year
    or new.photo_path is distinct from old.photo_path then
    update public.football_profiles fp
    set card_version = fp.card_version + 1
    where fp.person_id = new.id;
  end if;
  return null;
end;
$$;

create trigger people_bump_card_version
  after update on public.people
  for each row execute function private.bump_card_version_on_person();

-- ---------------------------------------------------------------------------
-- update_my_profile (schema.md 6): the only way users edit their own profile.
-- Saves every field at once; an empty optional field clears it.
-- ---------------------------------------------------------------------------
create function public.update_my_profile(
  p_full_name text,
  p_nickname text,
  p_batch_year integer,
  p_position public.football_position,
  p_bio text,
  p_phone text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid;
  v_name text := btrim(p_full_name);
  v_this_year integer := extract(year from now() at time zone public.app_timezone());
begin
  if not public.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;

  v_person := public.my_person_id();
  if v_person is null then
    raise exception 'You don''t have a football ID yet.' using errcode = 'P0002';
  end if;

  if v_name is null or char_length(v_name) not between 2 and 80 then
    raise exception 'Full name must be 2–80 characters.' using errcode = '22023';
  end if;
  if p_position is null then
    raise exception 'Position is required.' using errcode = '22023';
  end if;
  if p_batch_year is not null and (p_batch_year < 1961 or p_batch_year > v_this_year) then
    raise exception 'Batch year must be between 1961 and %.', v_this_year using errcode = '22023';
  end if;

  update public.people
  set full_name = v_name,
      nickname = nullif(btrim(p_nickname), ''),
      batch_year = p_batch_year
  where id = v_person;

  insert into public.football_profiles (person_id, position, bio)
  values (v_person, p_position, nullif(btrim(p_bio), ''))
  on conflict (person_id) do update
  set position = excluded.position,
      bio = excluded.bio;

  insert into public.people_private (person_id, phone)
  values (v_person, nullif(btrim(p_phone), ''))
  on conflict (person_id) do update
  set phone = excluded.phone;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke all on function private.handle_new_user() from public;
revoke all on function private.set_updated_at() from public;
revoke all on function private.bump_card_version_on_profile() from public;
revoke all on function private.bump_card_version_on_person() from public;

revoke all on function public.update_my_profile(text, text, integer, public.football_position, text, text)
  from public, anon;
grant execute on function public.update_my_profile(text, text, integer, public.football_position, text, text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security (schema.md 7). Reads only; there are no write policies at all.
-- ---------------------------------------------------------------------------
alter table public.accounts enable row level security;
alter table public.blocked_emails enable row level security;
alter table public.people enable row level security;
alter table public.people_private enable row level security;
alter table public.football_profiles enable row level security;
alter table public.claims enable row level security;
alter table public.audit_log enable row level security;

create policy "accounts: self or admin can read"
  on public.accounts for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

create policy "blocked_emails: admin can read"
  on public.blocked_emails for select to authenticated
  using (public.is_admin());

create policy "people: anyone can read profiles that aren't deleted"
  on public.people for select to anon, authenticated
  using (deleted_at is null);

create policy "people_private: self or admin can read"
  on public.people_private for select to authenticated
  using (person_id = public.my_person_id() or public.is_admin());

create policy "football_profiles: anyone can read, except deleted people's"
  on public.football_profiles for select to anon, authenticated
  using (
    exists (
      select 1 from public.people p
      where p.id = football_profiles.person_id and p.deleted_at is null
    )
  );

create policy "claims: claimant or admin can read"
  on public.claims for select to authenticated
  using (account_id = (select auth.uid()) or public.is_admin());

create policy "audit_log: admin can read"
  on public.audit_log for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Table permissions: no direct writes for app roles (belt and braces on top of RLS).
-- Visitors can only see the public tables.
-- ---------------------------------------------------------------------------
revoke insert, update, delete, truncate on
  public.accounts, public.blocked_emails, public.people, public.people_private,
  public.football_profiles, public.claims, public.audit_log
  from anon, authenticated;

revoke select on
  public.accounts, public.blocked_emails, public.people_private, public.claims, public.audit_log
  from anon;

grant select on public.people, public.football_profiles to anon, authenticated;
grant select on
  public.accounts, public.blocked_emails, public.people_private, public.claims, public.audit_log
  to authenticated;
