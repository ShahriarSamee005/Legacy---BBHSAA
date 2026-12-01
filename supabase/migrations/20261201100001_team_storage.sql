-- Step 2.1: team-logos and team-jerseys buckets, and the avatars rule for team managers
-- (schema.md 8).
-- Team images: public read; the team's owner (inside {team_id}/) or an admin can write.
-- Avatars: an owner or captain can now add a photo for an unclaimed current member of their team.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('team-logos', 'team-logos', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('team-jerseys', 'team-jerseys', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- The first folder of an object name as a uuid, or null when it isn't one.
create function private.folder_uuid(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when (storage.foldername(object_name))[1]
      ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then (storage.foldername(object_name))[1]::uuid
  end
$$;

-- Team images: active account, and either the team's owner or an admin.
create function private.can_write_team_media(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active()
    and (
      public.is_admin()
      or public.is_team_owner(private.folder_uuid(object_name))
    )
$$;

revoke all on function private.folder_uuid(text) from public;
revoke all on function private.can_write_team_media(text) from public;
grant execute on function private.folder_uuid(text) to authenticated;
grant execute on function private.can_write_team_media(text) to authenticated;

create policy "team media: owner or admin can read via API"
  on storage.objects for select to authenticated
  using (bucket_id in ('team-logos', 'team-jerseys') and private.can_write_team_media(name));

create policy "team media: owner or admin can upload"
  on storage.objects for insert to authenticated
  with check (bucket_id in ('team-logos', 'team-jerseys') and private.can_write_team_media(name));

create policy "team media: owner or admin can replace"
  on storage.objects for update to authenticated
  using (bucket_id in ('team-logos', 'team-jerseys') and private.can_write_team_media(name))
  with check (bucket_id in ('team-logos', 'team-jerseys') and private.can_write_team_media(name));

create policy "team media: owner or admin can delete"
  on storage.objects for delete to authenticated
  using (bucket_id in ('team-logos', 'team-jerseys') and private.can_write_team_media(name));

-- Avatars (replaces the 1.3 version; the existing policies keep pointing at this function):
-- your own folder, an admin anywhere, or a team manager for an unclaimed current member.
create or replace function private.can_write_avatar(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active()
    and (
      public.is_admin()
      or (storage.foldername(object_name))[1] = public.my_person_id()::text
      or exists (
        select 1
        from public.team_members tm
        join public.people p on p.id = tm.person_id
        where p.id = private.folder_uuid(object_name)
          and p.account_id is null
          and p.deleted_at is null
          and tm.left_at is null
          and public.can_manage_team(tm.team_id)
      )
    )
$$;
