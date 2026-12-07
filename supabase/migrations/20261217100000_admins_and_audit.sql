-- Step 5.4: admins and the audit log viewer (prd.md 4, 6.5; appflow.md 13f; schema.md 4.6, 6).
-- admin_set_admin, its audit trigger, and admin_audit_entries (the /admin/audit read).

-- ---------------------------------------------------------------------------
-- admin_set_admin (schema.md 6)
-- ---------------------------------------------------------------------------
create function public.admin_set_admin(p_account_id uuid, p_is_admin boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.account_status;
  v_is_admin boolean;
begin
  perform private.moderation_reason(p_reason); -- active admin + reason, stored for the audit
  if p_is_admin is null then
    raise exception 'Say whether to grant or remove admin.' using errcode = '22023';
  end if;

  -- one change at a time, so two admins can't remove each other as the last two
  perform 1 from public.accounts a where a.is_admin for update;
  select a.status, a.is_admin into v_status, v_is_admin
  from public.accounts a where a.id = p_account_id for update;
  if not found then
    raise exception 'Account not found.' using errcode = 'P0002';
  end if;

  if p_is_admin then
    if v_is_admin then
      raise exception 'This account is already an admin.' using errcode = '22023';
    end if;
    if v_status <> 'active' then
      raise exception 'This account is blocked, so it can''t be made an admin.' using errcode = '22023';
    end if;
  else
    if not v_is_admin then
      raise exception 'This account isn''t an admin.' using errcode = '22023';
    end if;
    if not exists (
      select 1 from public.accounts a
      where a.is_admin and a.status = 'active' and a.id <> p_account_id
    ) then
      raise exception 'You can''t remove the last admin.' using errcode = '22023';
    end if;
  end if;

  update public.accounts set is_admin = p_is_admin where id = p_account_id;
end;
$$;

create function private.audit_accounts_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_admin is distinct from old.is_admin then
    perform private.write_audit(
      case when new.is_admin then 'account.admin_grant' else 'account.admin_remove' end,
      'accounts', new.id::text,
      jsonb_build_object('is_admin', old.is_admin), jsonb_build_object('is_admin', new.is_admin));
  end if;
  return new;
end;
$$;

create trigger accounts_audit_admin
  after update of is_admin on public.accounts
  for each row execute function private.audit_accounts_admin();

-- ---------------------------------------------------------------------------
-- admin_audit_entries (schema.md 6): the log, newest first, with the actor's name. Ids are uuids,
-- so "the details mention it" is a plain text search of before / after; the log is small.
-- ---------------------------------------------------------------------------
create function public.admin_audit_entries(
  p_match_id uuid default null,
  p_person_id uuid default null,
  p_actor_id uuid default null,
  p_before_id bigint default null,
  p_page_size integer default 50
)
returns table (
  id bigint,
  actor uuid,
  actor_name text,
  actor_email text,
  action text,
  table_name text,
  row_id text,
  before jsonb,
  after jsonb,
  reason text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_match text := p_match_id::text;
  v_person text := p_person_id::text;
  v_account text;
  v_limit integer := least(greatest(coalesce(p_page_size, 50), 1), 100);
begin
  if not public.is_admin() then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  if p_person_id is not null then
    select p.account_id::text into v_account from public.people p where p.id = p_person_id;
  end if;

  return query
    select l.id, l.actor,
           coalesce(ap.full_name, ac.display_name, ac.email),
           ac.email,
           l.action, l.table_name, l.row_id, l.before, l.after, l.reason, l.created_at
    from public.audit_log l
    left join public.accounts ac on ac.id = l.actor
    left join public.people ap on ap.account_id = l.actor
    where (p_before_id is null or l.id < p_before_id)
      and (p_actor_id is null or l.actor = p_actor_id)
      and (v_match is null
           or l.row_id = v_match
           or l.row_id like v_match || '/%'
           or coalesce(l.before::text, '') like '%' || v_match || '%'
           or coalesce(l.after::text, '') like '%' || v_match || '%')
      and (v_person is null
           or l.row_id = v_person
           or coalesce(l.before::text, '') like '%' || v_person || '%'
           or coalesce(l.after::text, '') like '%' || v_person || '%'
           or (v_account is not null and (
                l.row_id = v_account
                or l.actor::text = v_account
                or coalesce(l.before::text, '') like '%' || v_account || '%'
                or coalesce(l.after::text, '') like '%' || v_account || '%')))
    order by l.id desc
    limit v_limit;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke all on function private.audit_accounts_admin() from public;
revoke all on function public.admin_set_admin(uuid, boolean, text) from public, anon;
revoke all on function public.admin_audit_entries(uuid, uuid, uuid, bigint, integer) from public, anon;
grant execute on function public.admin_set_admin(uuid, boolean, text) to authenticated;
grant execute on function public.admin_audit_entries(uuid, uuid, uuid, bigint, integer) to authenticated;
