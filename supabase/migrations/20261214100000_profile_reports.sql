-- Step 5.1: profile reports (prd.md A10, 6.5; appflow.md 13; schema.md 3, 4.5, 4.6, 6, 7).
-- Table profile_reports; report_profile (any active account), admin_dismiss_reports; the three
-- admin_* moderation functions now resolve the person's open reports; audit trigger.

-- ---------------------------------------------------------------------------
-- Enums and table (schema.md 3, 4.5)
-- ---------------------------------------------------------------------------
create type public.report_reason as enum ('fake_or_impersonation', 'inappropriate_photo', 'other');
create type public.report_status as enum ('open', 'dismissed', 'actioned');

create table public.profile_reports (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  reported_by uuid not null references public.accounts (id) on delete cascade,
  reason public.report_reason not null,
  note text check (note is null or (note = btrim(note) and char_length(note) between 1 and 500)),
  status public.report_status not null default 'open',
  action_taken text check (
    action_taken is null
    or action_taken in ('photo_removed', 'profile_deleted', 'unlinked', 'dismissed')
  ),
  resolved_by uuid references public.accounts (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  -- open ⇔ not resolved; dismissed ⇔ action 'dismissed'
  check ((status = 'open') = (action_taken is null and resolved_at is null)),
  check ((status = 'dismissed') = (action_taken is not distinct from 'dismissed'))
);

create unique index one_open_report_per_user
  on public.profile_reports (person_id, reported_by) where status = 'open';
create index profile_reports_open_idx
  on public.profile_reports (person_id, created_at desc) where status = 'open';

-- ---------------------------------------------------------------------------
-- RLS (schema.md 7): reporters read their own reports, admins read all; writes through functions
-- ---------------------------------------------------------------------------
alter table public.profile_reports enable row level security;

create policy "profile_reports: reporter or admin can read"
  on public.profile_reports for select to authenticated
  using (reported_by = (select auth.uid()) or public.is_admin());

revoke all on public.profile_reports from anon;
revoke insert, update, delete, truncate on public.profile_reports from authenticated;
grant select on public.profile_reports to authenticated;

-- ---------------------------------------------------------------------------
-- Audit (schema.md 4.6 "Reports")
-- ---------------------------------------------------------------------------
create function private.audit_profile_reports()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('report.open', 'profile_reports', new.id::text, null,
      jsonb_build_object('person_id', new.person_id, 'reason', new.reason, 'note', new.note));
  elsif new.status is distinct from old.status then
    perform private.write_audit('report.' || new.status, 'profile_reports', new.id::text,
      jsonb_build_object('status', old.status),
      jsonb_build_object('status', new.status, 'action_taken', new.action_taken));
  end if;
  return new;
end;
$$;

create trigger profile_reports_audit
  after insert or update of status on public.profile_reports
  for each row execute function private.audit_profile_reports();

-- ---------------------------------------------------------------------------
-- report_profile: any active account, not its own profile (schema.md 6)
-- ---------------------------------------------------------------------------
create function public.report_profile(
  p_person_id uuid,
  p_reason public.report_reason,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := nullif(btrim(p_note), '');
  v_id uuid;
begin
  if (select auth.uid()) is null or not public.is_active() then
    raise exception 'Sign in to report a profile.' using errcode = '42501';
  end if;
  if p_reason is null then
    raise exception 'Pick a reason.' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'The note can be up to 500 characters.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.people p where p.id = p_person_id and p.deleted_at is null
  ) then
    raise exception 'Player not found.' using errcode = 'P0002';
  end if;
  if p_person_id = public.my_person_id() then
    raise exception 'You can''t report your own profile.' using errcode = '42501';
  end if;

  begin
    insert into public.profile_reports (person_id, reported_by, reason, note)
    values (p_person_id, (select auth.uid()), p_reason, v_note)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'You''ve already reported this profile. An admin will review it.'
      using errcode = '23505';
  end;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Resolving reports (schema.md 4.5)
-- ---------------------------------------------------------------------------

/** Closes a person's open reports (only the given reason's when p_only is set). */
create function private.resolve_reports(
  p_person_id uuid,
  p_action text,
  p_only public.report_reason default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.profile_reports
  set status = case when p_action = 'dismissed' then 'dismissed' else 'actioned' end::public.report_status,
      action_taken = p_action,
      resolved_by = (select auth.uid()),
      resolved_at = now()
  where person_id = p_person_id
    and status = 'open'
    and (p_only is null or reason = p_only);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Dismiss: "not a problem". Also allowed on another admin's profile (the only action there).
create function public.admin_dismiss_reports(p_person_id uuid, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform private.moderation_reason(p_reason);
  if not exists (
    select 1 from public.people p where p.id = p_person_id and p.deleted_at is null
  ) then
    raise exception 'Player not found.' using errcode = 'P0002';
  end if;
  if p_person_id = public.my_person_id() then
    raise exception 'You can''t moderate your own profile.' using errcode = '42501';
  end if;
  v_count := private.resolve_reports(p_person_id, 'dismissed');
  if v_count = 0 then
    raise exception 'This profile has no open reports.' using errcode = 'P0002';
  end if;
  return v_count;
end;
$$;

-- Remove photo (1.8) + resolves the open photo reports.
create or replace function public.admin_remove_photo(p_person_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.moderation_reason(p_reason);
  perform private.moderation_target(p_person_id);
  perform private.clear_photo(p_person_id);
  perform private.resolve_reports(p_person_id, 'photo_removed', 'inappropriate_photo');
end;
$$;

-- Delete profile + block email (3.2 version) + resolves every open report.
create or replace function public.admin_delete_profile(p_person_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := private.moderation_reason(p_reason);
  v_account uuid := private.moderation_target(p_person_id);
  v_admin_person uuid := public.my_person_id();
begin
  if exists (select 1 from public.match_lineups l where l.person_id = p_person_id)
    or exists (select 1 from public.match_events e where p_person_id in (e.person_id, e.assist_person_id)) then
    raise exception 'This player has match history, so the profile can''t be deleted. Use "Unlink and block" instead.'
      using errcode = '22023';
  end if;
  if v_admin_person is null and exists (
    select 1 from public.teams t where t.owner_person_id = p_person_id
  ) then
    raise exception 'This person owns a team. Create your own football ID first so the team can be handed to you.'
      using errcode = '22023';
  end if;

  perform private.clear_photo(p_person_id);

  update public.team_members
  set left_at = now(), end_reason = 'removed'
  where person_id = p_person_id and left_at is null;

  update public.invites
  set status = 'cancelled', responded_at = now()
  where person_id = p_person_id and status = 'pending';

  update public.teams
  set owner_person_id = v_admin_person
  where owner_person_id = p_person_id;

  perform private.resolve_reports(p_person_id, 'profile_deleted');

  update public.people
  set deleted_at = now(), deleted_by = (select auth.uid()), delete_reason = v_reason
  where id = p_person_id;

  if v_account is not null then
    perform private.block_account(v_account, p_person_id, v_reason);
  end if;
end;
$$;

-- Unlink + block email (1.8) + resolves every open report.
create or replace function public.admin_unlink_and_block(p_person_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := private.moderation_reason(p_reason);
  v_account uuid := private.moderation_target(p_person_id);
begin
  if v_account is null then
    raise exception 'This profile isn''t claimed, so there''s no account to unlink.'
      using errcode = '22023';
  end if;
  perform private.clear_photo(p_person_id);
  update public.people set account_id = null where id = p_person_id;
  perform private.block_account(v_account, p_person_id, v_reason);
  perform private.resolve_reports(p_person_id, 'unlinked');
end;
$$;

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke all on function private.audit_profile_reports() from public;
revoke all on function private.resolve_reports(uuid, text, public.report_reason) from public;

revoke all on function public.report_profile(uuid, public.report_reason, text) from public, anon;
revoke all on function public.admin_dismiss_reports(uuid, text) from public, anon;
grant execute on function public.report_profile(uuid, public.report_reason, text) to authenticated;
grant execute on function public.admin_dismiss_reports(uuid, text) to authenticated;
