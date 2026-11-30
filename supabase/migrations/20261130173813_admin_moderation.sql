-- Step 1.8: admin moderation, Phase 1 version (prd.md 6.5, appflow.md 13, schema.md 4.6, 6).
-- Functions: admin_remove_photo, admin_delete_profile, admin_unlink_and_block, admin_unblock_email.
-- Audit triggers on people, accounts, blocked_emails and claims.
-- Extended later: 2.1 (memberships, captain/owner links), 3.2 (match-history check),
-- 5.1 (resolving reports). Photo files are deleted by the calling server action, because
-- Supabase doesn't allow deleting Storage files with SQL (schema.md 6).

-- ---------------------------------------------------------------------------
-- Audit log (schema.md 4.6): actor = auth.uid(); reason from the transaction setting
-- app.audit_reason, set by the function that makes the change.
-- ---------------------------------------------------------------------------
create function private.write_audit(
  p_action text,
  p_table text,
  p_row text,
  p_before jsonb,
  p_after jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (actor, action, table_name, row_id, before, after, reason)
  values (
    (select auth.uid()),
    p_action,
    p_table,
    p_row,
    p_before,
    p_after,
    nullif(current_setting('app.audit_reason', true), '')
  );
$$;

create function private.audit_people()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.deleted_at is null and new.deleted_at is not null then
    perform private.write_audit('person.delete', 'people', new.id::text,
      jsonb_build_object('deleted_at', old.deleted_at, 'account_id', old.account_id),
      jsonb_build_object('deleted_at', new.deleted_at, 'deleted_by', new.deleted_by,
        'delete_reason', new.delete_reason));
  end if;
  if old.account_id is not null and new.account_id is null then
    perform private.write_audit('person.unlink', 'people', new.id::text,
      jsonb_build_object('account_id', old.account_id), jsonb_build_object('account_id', null));
  end if;
  if old.photo_path is not null and new.photo_path is null then
    perform private.write_audit('person.photo_remove', 'people', new.id::text,
      jsonb_build_object('photo_path', old.photo_path), jsonb_build_object('photo_path', null));
  end if;
  return new;
end;
$$;

create trigger people_audit
  after update on public.people
  for each row execute function private.audit_people();

create function private.audit_accounts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform private.write_audit(
      case when new.status = 'blocked' then 'account.block' else 'account.unblock' end,
      'accounts', new.id::text,
      jsonb_build_object('status', old.status, 'blocked_reason', old.blocked_reason),
      jsonb_build_object('status', new.status, 'blocked_reason', new.blocked_reason,
        'blocked_by', new.blocked_by));
  end if;
  return new;
end;
$$;

create trigger accounts_audit
  after update of status on public.accounts
  for each row execute function private.audit_accounts();

create function private.audit_blocked_emails()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('email.block', 'blocked_emails', new.email, null, to_jsonb(new));
    return new;
  end if;
  perform private.write_audit('email.unblock', 'blocked_emails', old.email, to_jsonb(old), null);
  return old;
end;
$$;

create trigger blocked_emails_audit
  after insert or delete on public.blocked_emails
  for each row execute function private.audit_blocked_emails();

create function private.audit_claims()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('claim.' || new.status, 'claims', new.id::text, null,
      jsonb_build_object('person_id', new.person_id, 'account_id', new.account_id,
        'status', new.status));
  elsif new.status is distinct from old.status then
    perform private.write_audit('claim.' || new.status, 'claims', new.id::text,
      jsonb_build_object('status', old.status), jsonb_build_object('status', new.status));
  end if;
  return new;
end;
$$;

create trigger claims_audit
  after insert or update of status on public.claims
  for each row execute function private.audit_claims();

-- ---------------------------------------------------------------------------
-- Shared rules for the moderation functions (schema.md 6 "Rules for every admin_* …")
-- ---------------------------------------------------------------------------

/** Checks the caller and reason, stores the reason for the audit triggers. */
create function private.moderation_reason(p_reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(p_reason);
begin
  if not public.is_admin() then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) not between 3 and 500 then
    raise exception 'A reason of 3–500 characters is needed.' using errcode = '22023';
  end if;
  perform set_config('app.audit_reason', v_reason, true);
  return v_reason;
end;
$$;

/** The person to moderate: must exist, not be deleted, not be the caller or an admin. */
create function private.moderation_target(p_person_id uuid)
returns uuid -- the linked account, or null for an unclaimed profile
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account uuid;
  v_deleted timestamptz;
begin
  select p.account_id, p.deleted_at into v_account, v_deleted
  from public.people p
  where p.id = p_person_id;

  if not found or v_deleted is not null then
    raise exception 'Player not found.' using errcode = 'P0002';
  end if;
  if p_person_id = public.my_person_id() then
    raise exception 'You can''t moderate your own profile.' using errcode = '42501';
  end if;
  if exists (select 1 from public.accounts a where a.id = v_account and a.is_admin) then
    raise exception 'This player is an admin. Admins can''t be moderated.' using errcode = '42501';
  end if;
  return v_account;
end;
$$;

/** Clears a person's card photo fields (the files are deleted by the server action). */
create function private.clear_photo(p_person_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.people set photo_path = null where id = p_person_id and photo_path is not null;
  update public.football_profiles
  set card_cutout_path = null, card_crop = null, card_photo_mode = 'cutout'
  where person_id = p_person_id
    and (card_cutout_path is not null or card_crop is not null or card_photo_mode <> 'cutout');
$$;

/** Blocks an account and adds its email to the blocklist (prd.md 6.5). */
create function private.block_account(p_account uuid, p_person_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  update public.accounts
  set status = 'blocked',
      blocked_reason = p_reason,
      blocked_at = now(),
      blocked_by = (select auth.uid())
  where id = p_account
  returning lower(btrim(email)) into v_email;

  if v_email is not null then
    insert into public.blocked_emails (email, reason, person_id, blocked_by)
    values (v_email, p_reason, p_person_id, (select auth.uid()))
    on conflict (email) do update
      set reason = excluded.reason,
          person_id = excluded.person_id,
          blocked_by = excluded.blocked_by,
          blocked_at = now();
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- The functions the admin screens call
-- ---------------------------------------------------------------------------

-- Remove photo: bad photo, otherwise real profile. The profile stays.
create function public.admin_remove_photo(p_person_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.moderation_reason(p_reason);
  perform private.moderation_target(p_person_id);
  perform private.clear_photo(p_person_id);
end;
$$;

-- Delete profile + block email: fake / impersonation / abuse. Hidden everywhere; the linked
-- account (if any) is blocked and its email blocklisted. (3.2 adds: refused with match history.)
create function public.admin_delete_profile(p_person_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := private.moderation_reason(p_reason);
  v_account uuid := private.moderation_target(p_person_id);
begin
  perform private.clear_photo(p_person_id);
  update public.people
  set deleted_at = now(), deleted_by = (select auth.uid()), delete_reason = v_reason
  where id = p_person_id;
  if v_account is not null then
    perform private.block_account(v_account, p_person_id, v_reason);
  end if;
end;
$$;

-- Unlink + block email: abuse on a profile that has (or will keep) match history. The profile
-- goes back to unclaimed; the account is blocked and its email blocklisted.
create function public.admin_unlink_and_block(p_person_id uuid, p_reason text)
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
end;
$$;

-- Unblock: the email may sign in again. A deleted profile is detached from the account so the
-- person can start fresh with a new football ID (appflow.md 13d).
create function public.admin_unblock_email(p_email text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
begin
  perform private.moderation_reason(p_reason);

  delete from public.blocked_emails where email = v_email;
  if not found then
    raise exception 'That email isn''t blocked.' using errcode = 'P0002';
  end if;

  update public.people
  set account_id = null
  where deleted_at is not null
    and account_id in (select a.id from public.accounts a where lower(a.email) = v_email);

  update public.accounts
  set status = 'active', blocked_reason = null, blocked_at = null, blocked_by = null
  where lower(email) = v_email and status = 'blocked';
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissions: internal helpers are not callable; the four functions are for signed-in
-- users (each checks is_admin() itself).
-- ---------------------------------------------------------------------------
revoke all on function private.write_audit(text, text, text, jsonb, jsonb) from public;
revoke all on function private.audit_people() from public;
revoke all on function private.audit_accounts() from public;
revoke all on function private.audit_blocked_emails() from public;
revoke all on function private.audit_claims() from public;
revoke all on function private.moderation_reason(text) from public;
revoke all on function private.moderation_target(uuid) from public;
revoke all on function private.clear_photo(uuid) from public;
revoke all on function private.block_account(uuid, uuid, text) from public;

revoke all on function public.admin_remove_photo(uuid, text) from public, anon;
revoke all on function public.admin_delete_profile(uuid, text) from public, anon;
revoke all on function public.admin_unlink_and_block(uuid, text) from public, anon;
revoke all on function public.admin_unblock_email(text, text) from public, anon;
grant execute on function public.admin_remove_photo(uuid, text) to authenticated;
grant execute on function public.admin_delete_profile(uuid, text) to authenticated;
grant execute on function public.admin_unlink_and_block(uuid, text) to authenticated;
grant execute on function public.admin_unblock_email(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- /admin/blocked list: the linked profile's name, even when that profile is deleted (the
-- people RLS hides deleted rows from everyone, admins included).
-- ---------------------------------------------------------------------------
create function public.admin_blocked_list()
returns table (
  email text,
  reason text,
  blocked_at timestamptz,
  blocked_by_name text,
  person_id uuid,
  person_name text,
  person_deleted boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  return query
    select b.email, b.reason, b.blocked_at, a.display_name, p.id, p.full_name,
           p.deleted_at is not null
    from public.blocked_emails b
    left join public.accounts a on a.id = b.blocked_by
    left join public.people p on p.id = b.person_id
    order by b.blocked_at desc;
end;
$$;

revoke all on function public.admin_blocked_list() from public, anon;
grant execute on function public.admin_blocked_list() to authenticated;
