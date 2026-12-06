-- Step 3.2 (part 1b): the team-sheets bucket (schema.md 8). Private: a sheet photo is read by
-- admins and by the managers of the team on the sheet; only admins write. Objects are named
-- {match_id}/{team_id}.jpg.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('team-sheets', 'team-sheets', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- The team id from a {match_id}/{team_id}.<ext> object name, or null.
create function private.team_sheet_team(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when array_length(storage.foldername(object_name), 1) = 1
      and regexp_replace(storage.filename(object_name), '\.[A-Za-z0-9]+$', '')
        ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then regexp_replace(storage.filename(object_name), '\.[A-Za-z0-9]+$', '')::uuid
  end
$$;

create function private.can_read_team_sheet(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active()
    and private.folder_uuid(object_name) is not null
    and public.can_manage_team(private.team_sheet_team(object_name))
$$;

create function private.can_write_team_sheet(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    and private.folder_uuid(object_name) is not null
    and private.team_sheet_team(object_name) is not null
$$;

revoke all on function private.team_sheet_team(text) from public;
revoke all on function private.can_read_team_sheet(text) from public;
revoke all on function private.can_write_team_sheet(text) from public;
grant execute on function private.team_sheet_team(text) to authenticated;
grant execute on function private.can_read_team_sheet(text) to authenticated;
grant execute on function private.can_write_team_sheet(text) to authenticated;

create policy "team sheets: admin or that team's managers can read"
  on storage.objects for select to authenticated
  using (bucket_id = 'team-sheets' and private.can_read_team_sheet(name));

create policy "team sheets: admin can upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'team-sheets' and private.can_write_team_sheet(name));

create policy "team sheets: admin can replace"
  on storage.objects for update to authenticated
  using (bucket_id = 'team-sheets' and private.can_write_team_sheet(name))
  with check (bucket_id = 'team-sheets' and private.can_write_team_sheet(name));

create policy "team sheets: admin can delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'team-sheets' and private.can_write_team_sheet(name));
