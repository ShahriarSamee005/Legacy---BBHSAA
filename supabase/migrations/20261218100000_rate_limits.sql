-- Step 5.6: abuse limits (plan.md 5.6; schema.md 6 report_profile, 8 storage; decided 2026-12-08).
-- 10 profile reports per account per 24 hours; 10 files per hour into one storage folder of
-- avatars, team-logos or team-jerseys. Admins are exempt from both.

-- ---------------------------------------------------------------------------
-- report_profile (5.1) + the daily limit
-- ---------------------------------------------------------------------------
create or replace function public.report_profile(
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
  if not public.is_admin() and (
    select count(*) from public.profile_reports r
    where r.reported_by = (select auth.uid()) and r.created_at > now() - interval '24 hours'
  ) >= 10 then
    raise exception 'You''ve sent a lot of reports today. Try again tomorrow.' using errcode = '54000';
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
-- Upload limit: at most 10 files added per hour to one folder (the first path segment: a person
-- or team id). Counting recent files rather than all of them means an abandoned upload can't lock
-- anyone out for more than an hour. Used in the insert policies only, so reading, replacing and
-- deleting are never limited. Storage upserts go through the insert policy too, so the file being
-- replaced isn't counted.
-- ---------------------------------------------------------------------------
create function private.under_upload_limit(p_bucket text, p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or (
    select count(*) from storage.objects o
    where o.bucket_id = p_bucket
      and split_part(o.name, '/', 1) = split_part(p_name, '/', 1)
      and o.name <> p_name -- an upsert of an existing file (the Sharp re-encode) adds nothing
      and o.created_at > now() - interval '1 hour'
  ) < 10
$$;

revoke all on function private.under_upload_limit(text, text) from public;
grant execute on function private.under_upload_limit(text, text) to authenticated;

drop policy "avatars: own folder or admin can upload" on storage.objects;
create policy "avatars: own folder or admin can upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and private.can_write_avatar(name)
    and private.under_upload_limit(bucket_id, name)
  );

drop policy "team media: owner or admin can upload" on storage.objects;
create policy "team media: owner or admin can upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('team-logos', 'team-jerseys')
    and private.can_write_team_media(name)
    and private.under_upload_limit(bucket_id, name)
  );
