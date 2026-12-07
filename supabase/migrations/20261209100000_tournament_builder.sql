-- Step 3.3: what the tournament builder needs from the database (schema.md 4.3, 8; appflow.md 7;
-- decided 2026-12-07). Admins write the tournament tables directly (schema.md 7), so the builder's
-- rules are triggers here and bind every writer:
--   * status moves only draft ⇄ upcoming → live → completed; publishing checks the format is
--     complete; unpublishing and deleting are for tournaments whose matches haven't started;
--   * the slug is fixed once published; players on field and squad size once a match has started;
--   * a team can't leave a tournament or a group while it has a match there;
--   * logo and banner paths point inside the tournament's own folder.
-- Plus the tournament-media bucket (public read, admins write).

-- ---------------------------------------------------------------------------
-- tournaments: status, slug, settings and media rules
-- ---------------------------------------------------------------------------

-- True when one of the tournament's matches has kicked off (live or finished).
create function private.tournament_has_started_match(p_tournament_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.matches m
    where m.tournament_id = p_tournament_id and m.status in ('live', 'finished')
  )
$$;

-- What still stops a draft from being published, or null when it's ready (appflow.md 7 step 6).
-- Used by the trigger and by the builder's Publish step (through tournament_publish_problems()).
create function private.tournament_publish_problems(p_tournament_id uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_problems text[] := '{}';
begin
  if (select count(*) from public.tournament_teams tt where tt.tournament_id = p_tournament_id) < 2 then
    v_problems := v_problems || 'Add at least 2 teams.'::text;
  end if;
  if not exists (select 1 from public.stages s where s.tournament_id = p_tournament_id) then
    v_problems := v_problems || 'Add at least one stage.'::text;
  end if;
  if exists (
    select 1 from public.stages s
    where s.tournament_id = p_tournament_id and s.type = 'league'
      and not exists (select 1 from public.groups g where g.stage_id = s.id)
  ) then
    v_problems := v_problems || 'Every league stage needs a group.'::text;
  end if;
  if exists (
    select 1 from public.groups g
    join public.stages s on s.id = g.stage_id
    where s.tournament_id = p_tournament_id
      and (select count(*) from public.group_teams gt where gt.group_id = g.id) < 2
  ) then
    v_problems := v_problems || 'Every group needs at least 2 teams.'::text;
  end if;
  if not exists (select 1 from public.matches m where m.tournament_id = p_tournament_id) then
    v_problems := v_problems || 'Add at least one fixture.'::text;
  end if;
  return nullif(v_problems, '{}');
end;
$$;

-- For the builder: the same list, admins only (null when ready, or for anyone else).
create function public.tournament_publish_problems(p_tournament_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_admin() then private.tournament_publish_problems(p_tournament_id) end
$$;

create function private.check_tournament_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_problems text[];
  v_media text := '^' || new.id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$';
begin
  -- Media stays inside the tournament's own folder (schema.md 8).
  if new.logo_path is not null and new.logo_path !~ v_media then
    raise exception 'The logo must be tournament-media/{tournament_id}/{uuid}.webp.' using errcode = '23514';
  end if;
  if new.banner_path is not null and new.banner_path !~ v_media then
    raise exception 'The banner must be tournament-media/{tournament_id}/{uuid}.webp.' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' then
    -- Through the API a tournament starts as a draft (sample data and tests write as postgres).
    if new.status <> 'draft' and (select auth.uid()) is not null then
      raise exception 'A new tournament starts as a draft.' using errcode = '23514';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if old.status = 'draft' and new.status = 'upcoming' then
      v_problems := private.tournament_publish_problems(new.id);
      if v_problems is not null then
        raise exception 'This tournament isn''t ready to publish: %', array_to_string(v_problems, ' ')
          using errcode = '23514', detail = array_to_json(v_problems)::text;
      end if;
    elsif old.status = 'upcoming' and new.status = 'draft' then
      if private.tournament_has_started_match(new.id) then
        raise exception 'A match has started, so the tournament can''t go back to draft.' using errcode = '23514';
      end if;
    elsif old.status = 'upcoming' and new.status = 'live' then
      if not private.tournament_has_started_match(new.id) then
        raise exception 'A tournament goes live when its first match starts.' using errcode = '23514';
      end if;
    elsif old.status = 'live' and new.status = 'completed' then
      if exists (select 1 from public.matches m where m.tournament_id = new.id and m.status = 'live') then
        raise exception 'A match is still live.' using errcode = '23514';
      end if;
    else
      raise exception 'A tournament can''t move from % to %.', old.status, new.status using errcode = '23514';
    end if;
  end if;

  if new.slug is distinct from old.slug and old.status <> 'draft' then
    raise exception 'The web address can''t change once the tournament is published.' using errcode = '23514';
  end if;

  if (new.players_on_field is distinct from old.players_on_field or new.squad_size is distinct from old.squad_size)
    and private.tournament_has_started_match(new.id) then
    raise exception 'Players on the field and squad size can''t change once a match has started.' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger tournaments_check_rules
  before insert or update on public.tournaments
  for each row execute function private.check_tournament_rules();

-- Only a draft can be deleted (a published tournament's link is out, and its matches are history).
-- A draft's fixtures can't have started, so they go with it; its group entries are cleared first
-- so the cascade to tournament_teams doesn't trip the "remove it from its group first" rule.
create function private.check_tournament_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status <> 'draft' then
    raise exception 'Only a draft tournament can be deleted. Unpublish it first.' using errcode = '23514';
  end if;
  delete from public.matches m where m.tournament_id = old.id;
  delete from public.group_teams gt
  using public.groups g, public.stages s
  where gt.group_id = g.id and g.stage_id = s.id and s.tournament_id = old.id;
  return old;
end;
$$;

create trigger tournaments_check_delete
  before delete on public.tournaments
  for each row execute function private.check_tournament_delete();

-- ---------------------------------------------------------------------------
-- Entries and groups: a team with a match there stays
-- ---------------------------------------------------------------------------

create function private.check_tournament_team_matches()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.matches m
    where m.tournament_id = old.tournament_id and old.team_id in (m.home_team_id, m.away_team_id)
  ) then
    raise exception 'This team has a fixture in this tournament. Remove it from the fixture first.' using errcode = '23503';
  end if;
  return case tg_op when 'DELETE' then old else new end;
end;
$$;

create trigger tournament_teams_check_matches
  before update or delete on public.tournament_teams
  for each row execute function private.check_tournament_team_matches();

create function private.check_group_team_matches()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.matches m
    where m.group_id = old.group_id and old.team_id in (m.home_team_id, m.away_team_id)
  ) then
    raise exception 'This team has a fixture in this group. Remove it from the fixture first.' using errcode = '23503';
  end if;
  return case tg_op when 'DELETE' then old else new end;
end;
$$;

create trigger group_teams_check_matches
  before update or delete on public.group_teams
  for each row execute function private.check_group_team_matches();

-- ---------------------------------------------------------------------------
-- tournament-media bucket (schema.md 8): public read; admins write inside an existing
-- tournament's folder. Logo 512×512, banner 1600×900 (16:9), both WebP.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tournament-media', 'tournament-media', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create function private.can_write_tournament_media(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    and array_length(storage.foldername(object_name), 1) = 1
    and exists (select 1 from public.tournaments t where t.id = private.folder_uuid(object_name))
$$;

create policy "tournament media: admin can read via API"
  on storage.objects for select to authenticated
  using (bucket_id = 'tournament-media' and private.can_write_tournament_media(name));

create policy "tournament media: admin can upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'tournament-media' and private.can_write_tournament_media(name));

create policy "tournament media: admin can replace"
  on storage.objects for update to authenticated
  using (bucket_id = 'tournament-media' and private.can_write_tournament_media(name))
  with check (bucket_id = 'tournament-media' and private.can_write_tournament_media(name));

create policy "tournament media: admin can delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'tournament-media' and private.can_write_tournament_media(name));

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke all on function private.tournament_has_started_match(uuid) from public;
revoke all on function private.tournament_publish_problems(uuid) from public;
revoke all on function private.check_tournament_rules() from public;
revoke all on function private.check_tournament_delete() from public;
revoke all on function private.check_tournament_team_matches() from public;
revoke all on function private.check_group_team_matches() from public;
revoke all on function private.can_write_tournament_media(text) from public;
grant execute on function private.can_write_tournament_media(text) to authenticated;

revoke all on function public.tournament_publish_problems(uuid) from public, anon;
grant execute on function public.tournament_publish_problems(uuid) to authenticated;
