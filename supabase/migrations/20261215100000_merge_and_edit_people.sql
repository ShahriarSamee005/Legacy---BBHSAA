-- Step 5.2: merge people and admin edit (prd.md A6, 4; appflow.md 13e; schema.md 4.6, 6).
-- merge_people_preview (read-only), merge_people, admin_update_person.

-- ---------------------------------------------------------------------------
-- What blocks a merge (schema.md 6): shared by the preview and the merge
-- ---------------------------------------------------------------------------
create function private.merge_blockers(p_keep uuid, p_drop uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_blockers text[] := '{}';
  v_shared integer;
  v_keep_team text;
  v_drop_team text;
begin
  if (select count(*) from public.people p where p.id in (p_keep, p_drop) and p.account_id is not null) = 2 then
    v_blockers := v_blockers
      || 'Both profiles are claimed: each has its own login. Unlink one first.'::text;
  end if;

  select count(*) into v_shared
  from public.match_lineups k
  join public.match_lineups d on d.match_id = k.match_id
  where k.person_id = p_keep and d.person_id = p_drop;
  if v_shared > 0 then
    v_blockers := v_blockers || format(
      'Both are on a team sheet for the same match (%s %s), so they can''t be the same player.',
      v_shared, case when v_shared = 1 then 'match' else 'matches' end);
  end if;

  select t.name into v_keep_team
  from public.team_members tm join public.teams t on t.id = tm.team_id
  where tm.person_id = p_keep and tm.left_at is null;
  select t.name into v_drop_team
  from public.team_members tm join public.teams t on t.id = tm.team_id
  where tm.person_id = p_drop and tm.left_at is null;
  if v_keep_team is not null and v_drop_team is not null and exists (
    select 1
    from public.team_members k
    join public.team_members d on d.person_id = p_drop and d.left_at is null
    where k.person_id = p_keep and k.left_at is null and k.team_id <> d.team_id
  ) then
    v_blockers := v_blockers || format(
      'Both are in a squad right now (%s and %s). Remove one from his team first.',
      v_keep_team, v_drop_team);
  end if;

  return v_blockers;
end;
$$;

/** Both people must exist and not be deleted, and differ. */
create function private.merge_pair(p_keep uuid, p_drop uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_keep is null or p_drop is null or p_keep = p_drop then
    raise exception 'Pick two different people.' using errcode = '22023';
  end if;
  if (select count(*) from public.people p where p.id in (p_keep, p_drop) and p.deleted_at is null) <> 2 then
    raise exception 'Player not found.' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- merge_people_preview: what would move, and what blocks it
-- ---------------------------------------------------------------------------
create function public.merge_people_preview(p_keep_id uuid, p_drop_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_keep_team uuid;
  v_drop_team uuid;
begin
  if not public.is_admin() then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  perform private.merge_pair(p_keep_id, p_drop_id);

  select tm.team_id into v_keep_team from public.team_members tm
  where tm.person_id = p_keep_id and tm.left_at is null;
  select tm.team_id into v_drop_team from public.team_members tm
  where tm.person_id = p_drop_id and tm.left_at is null;

  return jsonb_build_object(
    'lineups', (select count(*) from public.match_lineups where person_id = p_drop_id),
    'goals_and_cards', (select count(*) from public.match_events where person_id = p_drop_id),
    'assists', (select count(*) from public.match_events where assist_person_id = p_drop_id),
    'match_awards', (select count(*) from public.match_awards where person_id = p_drop_id),
    'tournament_awards', (select count(*) from public.tournament_awards where person_id = p_drop_id),
    'memberships', (select count(*) from public.team_members where person_id = p_drop_id),
    'current_team_moves', v_drop_team is not null and v_keep_team is null,
    'same_team', coalesce(v_drop_team = v_keep_team, false),
    'teams_owned', (select count(*) from public.teams where owner_person_id = p_drop_id),
    'teams_captained', (select count(*) from public.teams where captain_person_id = p_drop_id),
    'reports', (select count(*) from public.profile_reports where person_id = p_drop_id),
    'pending_invites', (select count(*) from public.invites where person_id = p_drop_id and status = 'pending'),
    'pending_claims', (select count(*) from public.claims where person_id = p_drop_id and status = 'pending'),
    'account_moves', exists (select 1 from public.people where id = p_drop_id and account_id is not null)
      and exists (select 1 from public.people where id = p_keep_id and account_id is null),
    'blockers', to_jsonb(private.merge_blockers(p_keep_id, p_drop_id))
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- merge_people (schema.md 6)
-- ---------------------------------------------------------------------------
create function public.merge_people(p_keep_id uuid, p_drop_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := private.moderation_reason(p_reason);
  v_preview jsonb;
  v_blockers text[];
  v_keep public.people;
  v_drop public.people;
  v_drop_team uuid;
  v_keep_team uuid;
begin
  perform private.merge_pair(p_keep_id, p_drop_id);
  -- lock both rows, so two merges can't cross
  perform 1 from public.people where id in (p_keep_id, p_drop_id) order by id for update;

  v_blockers := private.merge_blockers(p_keep_id, p_drop_id);
  if cardinality(v_blockers) > 0 then
    raise exception '%', v_blockers[1] using errcode = '22023';
  end if;
  v_preview := public.merge_people_preview(p_keep_id, p_drop_id) - 'blockers';

  select * into v_keep from public.people where id = p_keep_id;
  select * into v_drop from public.people where id = p_drop_id;

  -- Match history: sheet lines first (the other tables' triggers check the sheet)
  update public.match_lineups set person_id = p_keep_id where person_id = p_drop_id;
  update public.match_events set person_id = p_keep_id where person_id = p_drop_id;
  update public.match_events set assist_person_id = p_keep_id where assist_person_id = p_drop_id;
  update public.match_player_stats set person_id = p_keep_id where person_id = p_drop_id;
  update public.match_awards set person_id = p_keep_id where person_id = p_drop_id;
  update public.tournament_awards set person_id = p_keep_id where person_id = p_drop_id;

  -- Memberships. Both in the same squad: the captaincy goes to the kept person (already a member),
  -- then the dropped person's row ends as 'merged'.
  select tm.team_id into v_keep_team from public.team_members tm
  where tm.person_id = p_keep_id and tm.left_at is null;
  select tm.team_id into v_drop_team from public.team_members tm
  where tm.person_id = p_drop_id and tm.left_at is null;
  if v_drop_team is not null and v_drop_team = v_keep_team then
    update public.teams set captain_person_id = p_keep_id
    where id = v_drop_team and captain_person_id = p_drop_id;
    update public.team_members set left_at = now(), end_reason = 'merged'
    where person_id = p_drop_id and left_at is null;
  end if;
  update public.team_members set person_id = p_keep_id where person_id = p_drop_id;
  update public.teams set captain_person_id = p_keep_id where captain_person_id = p_drop_id;
  update public.teams set owner_person_id = p_keep_id where owner_person_id = p_drop_id;

  update public.invites set status = 'cancelled', responded_at = now()
  where person_id = p_drop_id and status = 'pending';
  update public.claims set status = 'cancelled'
  where person_id = p_drop_id and status = 'pending';

  -- Reports: a reporter keeps one open report per person
  update public.profile_reports d
  set status = 'dismissed', action_taken = 'dismissed',
      resolved_by = (select auth.uid()), resolved_at = now()
  where d.person_id = p_drop_id and d.status = 'open' and exists (
    select 1 from public.profile_reports k
    where k.person_id = p_keep_id and k.reported_by = d.reported_by and k.status = 'open'
  );
  update public.profile_reports set person_id = p_keep_id where person_id = p_drop_id;
  update public.blocked_emails set person_id = p_keep_id where person_id = p_drop_id;

  -- The account follows when only the dropped person is claimed (blockers rule out two)
  if v_drop.account_id is not null then
    update public.people set account_id = null where id = p_drop_id;
    update public.people set account_id = v_drop.account_id where id = p_keep_id;
  end if;

  -- Details: the kept person's, gaps filled from the dropped person
  update public.people
  set nickname = coalesce(v_keep.nickname, v_drop.nickname),
      batch_year = coalesce(v_keep.batch_year, v_drop.batch_year)
  where id = p_keep_id
    and (v_keep.nickname is null and v_drop.nickname is not null
         or v_keep.batch_year is null and v_drop.batch_year is not null);

  insert into public.people_private (person_id, phone)
  select p_keep_id, dp.phone from public.people_private dp
  where dp.person_id = p_drop_id and dp.phone is not null
  on conflict (person_id) do update
    set phone = excluded.phone
    where public.people_private.phone is null;

  insert into public.football_profiles (person_id, position, bio)
  select p_keep_id, df.position, df.bio from public.football_profiles df
  where df.person_id = p_drop_id
  on conflict (person_id) do nothing;

  -- The dropped person goes
  perform private.clear_photo(p_drop_id);
  update public.people
  set deleted_at = now(), deleted_by = (select auth.uid()),
      delete_reason = 'Merged into ' || v_keep.full_name
  where id = p_drop_id;

  perform private.recalc_ratings(array[p_keep_id, p_drop_id]);
  update public.football_profiles set card_version = card_version + 1 where person_id = p_keep_id;

  perform private.write_audit('person.merge', 'people', p_keep_id::text,
    jsonb_build_object('drop_id', p_drop_id, 'drop_name', v_drop.full_name),
    v_preview);

  return v_preview;
end;
$$;

-- ---------------------------------------------------------------------------
-- admin_update_person (schema.md 6)
-- ---------------------------------------------------------------------------
create function public.admin_update_person(
  p_person_id uuid,
  p_full_name text,
  p_nickname text,
  p_batch_year integer,
  p_position public.football_position,
  p_bio text,
  p_phone text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := private.moderation_reason(p_reason);
  v_name text := btrim(p_full_name);
  v_nickname text := nullif(btrim(p_nickname), '');
  v_bio text := nullif(btrim(p_bio), '');
  v_phone text := nullif(btrim(p_phone), '');
  v_this_year integer := extract(year from now() at time zone public.app_timezone());
  v_before public.people;
  v_profile public.football_profiles;
  v_old_phone text;
begin
  select * into v_before from public.people where id = p_person_id and deleted_at is null;
  if not found then
    raise exception 'Player not found.' using errcode = 'P0002';
  end if;
  if p_person_id = public.my_person_id() then
    raise exception 'Edit your own profile on Me.' using errcode = '42501';
  end if;
  select * into v_profile from public.football_profiles where person_id = p_person_id;

  if v_name is null or char_length(v_name) not between 2 and 80 then
    raise exception 'Full name must be 2–80 characters.' using errcode = '22023';
  end if;
  if v_nickname is not null and char_length(v_nickname) > 30 then
    raise exception 'Nickname can be up to 30 characters.' using errcode = '22023';
  end if;
  if p_batch_year is not null and (p_batch_year < 1961 or p_batch_year > v_this_year) then
    raise exception 'Batch year must be between 1961 and %.', v_this_year using errcode = '22023';
  end if;
  if v_profile.person_id is not null and p_position is null then
    raise exception 'Position is required.' using errcode = '22023';
  end if;
  if v_profile.person_id is null and (p_position is not null or v_bio is not null) then
    raise exception 'This person has no football ID, so there''s no position or bio to set.'
      using errcode = '22023';
  end if;
  if v_bio is not null and char_length(v_bio) > 300 then
    raise exception 'Bio can be up to 300 characters.' using errcode = '22023';
  end if;
  if v_phone is not null and (char_length(v_phone) not between 7 and 20 or v_phone !~ '^\+?[0-9 ()-]+$') then
    raise exception 'Enter a phone number with 7–20 digits, spaces, dashes or brackets.' using errcode = '22023';
  end if;

  select phone into v_old_phone from public.people_private where person_id = p_person_id;

  update public.people
  set full_name = v_name, nickname = v_nickname, batch_year = p_batch_year
  where id = p_person_id;
  if v_profile.person_id is not null then
    update public.football_profiles set position = p_position, bio = v_bio
    where person_id = p_person_id;
  end if;
  insert into public.people_private (person_id, phone) values (p_person_id, v_phone)
  on conflict (person_id) do update set phone = excluded.phone;

  perform private.write_audit('person.update', 'people', p_person_id::text,
    jsonb_build_object('full_name', v_before.full_name, 'nickname', v_before.nickname,
      'batch_year', v_before.batch_year, 'position', v_profile.position, 'bio', v_profile.bio),
    jsonb_build_object('full_name', v_name, 'nickname', v_nickname, 'batch_year', p_batch_year,
      'position', p_position, 'bio', v_bio,
      'phone_changed', v_old_phone is distinct from v_phone));
end;
$$;

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke all on function private.merge_blockers(uuid, uuid) from public;
revoke all on function private.merge_pair(uuid, uuid) from public;

revoke all on function public.merge_people_preview(uuid, uuid) from public, anon;
revoke all on function public.merge_people(uuid, uuid, text) from public, anon;
revoke all on function public.admin_update_person(uuid, text, text, integer, public.football_position, text, text, text) from public, anon;
grant execute on function public.merge_people_preview(uuid, uuid) to authenticated;
grant execute on function public.merge_people(uuid, uuid, text) to authenticated;
grant execute on function public.admin_update_person(uuid, text, text, integer, public.football_position, text, text, text) to authenticated;
