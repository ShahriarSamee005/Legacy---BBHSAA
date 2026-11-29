-- Step 1.3: the avatars bucket (schema.md 8).
-- Public read (photos appear on public profiles and cards). Writes, Phase 1 version:
-- the person inside his own {person_id}/ folder, or an admin anywhere.
-- Team managers (photos for unclaimed players) are added in step 2.1.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  10485760, -- 10 MB before processing (schema.md 8)
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Shared rule: active account, and either your own folder or you're an admin.
create function private.can_write_avatar(object_name text)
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
    )
$$;

revoke all on function private.can_write_avatar(text) from public;
grant usage on schema private to authenticated;
grant execute on function private.can_write_avatar(text) to authenticated;

-- Reading through the API (needed for upsert); public URLs work without it.
create policy "avatars: own folder or admin can read via API"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and private.can_write_avatar(name));

create policy "avatars: own folder or admin can upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and private.can_write_avatar(name));

create policy "avatars: own folder or admin can replace"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and private.can_write_avatar(name))
  with check (bucket_id = 'avatars' and private.can_write_avatar(name));

create policy "avatars: own folder or admin can delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and private.can_write_avatar(name));
