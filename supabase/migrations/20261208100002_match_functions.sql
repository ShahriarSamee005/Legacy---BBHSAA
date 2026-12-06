-- Step 3.2 (part 2): match functions (schema.md 6; prd.md 5.5, 6.2, decided items on penalties
-- and reopening; appflow.md 8; teckstack.md 5.5, 6.2).
-- Fixtures: create_match, update_match, delete_match, cancel_match. Team sheets: save_team_sheet,
-- copy_last_lineup. Live: start_match, record_event, update_event, delete_event, finish_match,
-- reopen_match. Every console function takes an optional operation_key and returns jsonb, so a
-- retried call replays the first result (operation_keys). admin_delete_profile gains the
-- match-history check. Stats, ratings and card_version bumps arrive in 4.1.

-- ---------------------------------------------------------------------------
-- Shared checks
-- ---------------------------------------------------------------------------

create function private.require_admin()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do this.' using errcode = '42501';
  end if;
end;
$$;

create function private.get_match(p_match_id uuid)
returns public.matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.matches;
begin
  select * into v from public.matches m where m.id = p_match_id;
  if not found then
    raise exception 'Match not found.' using errcode = 'P0002';
  end if;
  return v;
end;
$$;

create function private.get_tournament(p_tournament_id uuid)
returns public.tournaments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.tournaments;
begin
  select * into v from public.tournaments t where t.id = p_tournament_id;
  if not found then
    raise exception 'Tournament not found.' using errcode = 'P0002';
  end if;
  return v;
end;
$$;

-- Idempotency (teckstack.md 6.2). op_replay: the stored result when this caller already ran this
-- operation with this key, else null (a key used for another operation or by another account is
-- refused). op_store: records the result under the key and returns it. A key is optional.
create function private.op_replay(p_key uuid, p_operation text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.operation_keys;
begin
  if p_key is null then
    return null;
  end if;
  select * into v from public.operation_keys k where k.key = p_key;
  if not found then
    return null;
  end if;
  if v.actor is distinct from (select auth.uid()) or v.operation <> p_operation then
    raise exception 'This operation key was already used for something else.' using errcode = '23505';
  end if;
  return v.result;
end;
$$;

create function private.op_store(p_key uuid, p_operation text, p_result jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_key is not null then
    insert into public.operation_keys (key, actor, operation, result)
    values (p_key, (select auth.uid()), p_operation, p_result);
  end if;
  return p_result;
end;
$$;

-- The match's current state as the console shows it.
create function private.match_state(p_match_id uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'match_id', m.id, 'status', m.status, 'started_at', m.started_at,
    'home_score', m.home_score, 'away_score', m.away_score,
    'home_pens', m.home_pens, 'away_pens', m.away_pens,
    'winner_team_id', m.winner_team_id, 'finished_at', m.finished_at)
  from public.matches m where m.id = p_match_id
$$;

-- ---------------------------------------------------------------------------
-- Fixtures (admin; appflow.md 7 step 5)
-- ---------------------------------------------------------------------------

-- A new fixture. Teams may be null (TBD) in a knockout match. The fixture trigger checks the
-- stage, group, teams and knockout link.
create function public.create_match(
  p_tournament_id uuid,
  p_stage_id uuid,
  p_group_id uuid,
  p_round_label text,
  p_round_no integer,
  p_match_no integer,
  p_home_team_id uuid,
  p_away_team_id uuid,
  p_kickoff_at timestamptz,
  p_venue text,
  p_next_match_id uuid,
  p_next_match_side public.match_side
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tournament public.tournaments;
  v_id uuid;
begin
  perform private.require_admin();
  v_tournament := private.get_tournament(p_tournament_id);
  if v_tournament.status = 'completed' then
    raise exception 'This tournament is completed.' using errcode = '22023';
  end if;

  insert into public.matches (tournament_id, stage_id, group_id, round_label, round_no, match_no,
    home_team_id, away_team_id, kickoff_at, venue, next_match_id, next_match_side)
  values (p_tournament_id, p_stage_id, p_group_id, nullif(btrim(p_round_label), ''), p_round_no, p_match_no,
    p_home_team_id, p_away_team_id, p_kickoff_at, nullif(btrim(p_venue), ''), p_next_match_id, p_next_match_side)
  returning id into v_id;
  return v_id;
end;
$$;

-- Edits every fixture field of a scheduled match. A team that is replaced loses its saved sheet
-- (a scheduled match has no events, so nothing else refers to it).
create function public.update_match(
  p_match_id uuid,
  p_stage_id uuid,
  p_group_id uuid,
  p_round_label text,
  p_round_no integer,
  p_match_no integer,
  p_home_team_id uuid,
  p_away_team_id uuid,
  p_kickoff_at timestamptz,
  p_venue text,
  p_next_match_id uuid,
  p_next_match_side public.match_side
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches;
begin
  perform private.require_admin();
  v_match := private.get_match(p_match_id);
  if v_match.status <> 'scheduled' then
    raise exception 'Only a scheduled match can be edited.' using errcode = '22023';
  end if;

  -- A team that leaves the fixture (not one that merely swaps side) loses its sheet.
  if v_match.home_team_id is not null
    and v_match.home_team_id is distinct from p_home_team_id and v_match.home_team_id is distinct from p_away_team_id then
    delete from public.match_lineups where match_id = p_match_id and team_id = v_match.home_team_id;
    delete from public.match_team_sheets where match_id = p_match_id and team_id = v_match.home_team_id;
  end if;
  if v_match.away_team_id is not null
    and v_match.away_team_id is distinct from p_home_team_id and v_match.away_team_id is distinct from p_away_team_id then
    delete from public.match_lineups where match_id = p_match_id and team_id = v_match.away_team_id;
    delete from public.match_team_sheets where match_id = p_match_id and team_id = v_match.away_team_id;
  end if;

  update public.matches
  set stage_id = p_stage_id, group_id = p_group_id, round_label = nullif(btrim(p_round_label), ''),
      round_no = p_round_no, match_no = p_match_no, home_team_id = p_home_team_id,
      away_team_id = p_away_team_id, kickoff_at = p_kickoff_at, venue = nullif(btrim(p_venue), ''),
      next_match_id = p_next_match_id, next_match_side = p_next_match_side
  where id = p_match_id;
end;
$$;

-- Removes a scheduled or cancelled fixture. Matches that feed it must be unlinked first.
create function public.delete_match(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches;
begin
  perform private.require_admin();
  v_match := private.get_match(p_match_id);
  if v_match.status not in ('scheduled', 'cancelled') then
    raise exception 'A match that has been played can''t be deleted.' using errcode = '22023';
  end if;
  if exists (select 1 from public.matches m where m.next_match_id = p_match_id) then
    raise exception 'Other matches send their winner here. Unlink them first.' using errcode = '23503';
  end if;
  delete from public.matches where id = p_match_id;
end;
$$;

-- Scheduled → cancelled, with a reason (appflow.md 8a).
create function public.cancel_match(p_match_id uuid, p_reason text, p_operation_key uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches;
  v_prev jsonb;
begin
  perform private.require_admin();
  v_prev := private.op_replay(p_operation_key, 'cancel_match');
  if v_prev is not null then
    return v_prev;
  end if;
  v_match := private.get_match(p_match_id);
  if v_match.status <> 'scheduled' then
    raise exception 'Only a scheduled match can be cancelled.' using errcode = '22023';
  end if;
  perform private.moderation_reason(p_reason);
  update public.matches set status = 'cancelled' where id = p_match_id;
  return private.op_store(p_operation_key, 'cancel_match', private.match_state(p_match_id));
end;
$$;

-- ---------------------------------------------------------------------------
-- Team sheets (appflow.md 8b)
-- ---------------------------------------------------------------------------

-- Writes a team's sheet for a match: replaces the lineup rows (keeping "appeared" for players
-- who stay on it), records the sheet, and logs lineup.save. Used by save_team_sheet and
-- copy_last_lineup. The arrays are parallel, in sheet order.
create function private.write_lineup(
  p_match public.matches,
  p_team_id uuid,
  p_person_ids uuid[],
  p_jersey_numbers integer[],
  p_positions public.football_position[],
  p_photo_path text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tournament public.tournaments;
  v_uid uuid := (select auth.uid());
  v_count integer := coalesce(array_length(p_person_ids, 1), 0);
  v_i integer;
  v_profile_position public.football_position;
  v_rows jsonb;
begin
  if p_match.status not in ('scheduled', 'live') then
    raise exception 'The team sheet can only be entered before or during the match.' using errcode = '22023';
  end if;
  if p_team_id is null or p_team_id not in (p_match.home_team_id, p_match.away_team_id) then
    raise exception 'The team is not playing this match.' using errcode = '22023';
  end if;
  v_tournament := private.get_tournament(p_match.tournament_id);
  if v_count < 1 or v_count > v_tournament.squad_size then
    raise exception 'A team sheet has 1–% players.', v_tournament.squad_size using errcode = '22023';
  end if;
  if (select count(distinct x) from unnest(p_person_ids) x) <> v_count then
    raise exception 'A player appears on the sheet once.' using errcode = '22023';
  end if;
  if p_photo_path is not null then
    if p_photo_path !~ ('^' || p_match.id::text || '/' || p_team_id::text || '\.(jpg|jpeg|png|webp)$') then
      raise exception 'The sheet photo must be team-sheets/{match_id}/{team_id}.jpg.' using errcode = '22023';
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'team-sheets' and o.name = p_photo_path) then
      raise exception 'The sheet photo has not been uploaded.' using errcode = '22023';
    end if;
  end if;

  -- Players taken off the sheet (the trigger refuses anyone with events).
  delete from public.match_lineups l
  where l.match_id = p_match.id and l.team_id = p_team_id and not (l.person_id = any (p_person_ids));

  -- Two passes so the unique (match, team, sheet_order) index never trips while rows move: the
  -- rows that stay are parked above any real sheet line, then written back in their new order.
  update public.match_lineups l set sheet_order = l.sheet_order + 1000
  where l.match_id = p_match.id and l.team_id = p_team_id;

  for v_i in 1 .. v_count loop
    select fp.position into v_profile_position
    from public.football_profiles fp where fp.person_id = p_person_ids[v_i];
    if not found then
      raise exception 'Player % has no football profile.', p_person_ids[v_i] using errcode = '22023';
    end if;
    insert into public.match_lineups (match_id, person_id, team_id, sheet_order, jersey_number, position, is_starter)
    values (p_match.id, p_person_ids[v_i], p_team_id, v_i, p_jersey_numbers[v_i],
      coalesce(p_positions[v_i], v_profile_position), v_i <= v_tournament.players_on_field)
    on conflict (match_id, person_id) do update
      set team_id = excluded.team_id, sheet_order = excluded.sheet_order,
          jersey_number = excluded.jersey_number, position = excluded.position,
          is_starter = excluded.is_starter,
          appeared = case when excluded.is_starter then true else public.match_lineups.appeared end;
  end loop;

  insert into public.match_team_sheets (match_id, team_id, photo_path, entered_by, entered_at)
  values (p_match.id, p_team_id, p_photo_path, v_uid, now())
  on conflict (match_id, team_id) do update
    set photo_path = coalesce(excluded.photo_path, public.match_team_sheets.photo_path),
        entered_by = excluded.entered_by, entered_at = excluded.entered_at;

  select jsonb_agg(jsonb_build_object('person_id', l.person_id, 'sheet_order', l.sheet_order,
    'jersey_number', l.jersey_number, 'position', l.position, 'is_starter', l.is_starter,
    'appeared', l.appeared) order by l.sheet_order)
  into v_rows
  from public.match_lineups l where l.match_id = p_match.id and l.team_id = p_team_id;

  perform private.write_audit('lineup.save', 'match_lineups', p_match.id::text || '/' || p_team_id::text,
    null, jsonb_build_object('team_id', p_team_id, 'players', v_rows, 'photo_path', p_photo_path));

  return jsonb_build_object('match_id', p_match.id, 'team_id', p_team_id, 'players', v_rows);
end;
$$;

-- The sheet typed as jersey numbers in sheet order (prd.md M2). Numbers map to the team's current
-- squad; an unknown number is an error naming it (the console then quick-adds the player, M4).
-- p_positions (optional, parallel) overrides the profile position for that match; null entries
-- keep it. A null photo keeps the one already saved.
create function public.save_team_sheet(
  p_match_id uuid,
  p_team_id uuid,
  p_jersey_numbers integer[],
  p_positions public.football_position[] default null,
  p_photo_path text default null,
  p_operation_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches;
  v_prev jsonb;
  v_count integer := coalesce(array_length(p_jersey_numbers, 1), 0);
  v_people uuid[] := '{}';
  v_person uuid;
  v_unknown text[] := '{}';
  v_i integer;
  v_result jsonb;
begin
  perform private.require_admin();
  v_prev := private.op_replay(p_operation_key, 'save_team_sheet');
  if v_prev is not null then
    return v_prev;
  end if;
  v_match := private.get_match(p_match_id);

  if v_count = 0 then
    raise exception 'Enter at least one jersey number.' using errcode = '22023';
  end if;
  if p_positions is not null and array_length(p_positions, 1) <> v_count then
    raise exception 'Positions must match the jersey numbers one to one.' using errcode = '22023';
  end if;
  if (select count(distinct n) from unnest(p_jersey_numbers) n) <> v_count then
    raise exception 'A jersey number appears on the sheet once.' using errcode = '22023';
  end if;

  for v_i in 1 .. v_count loop
    if p_jersey_numbers[v_i] is null or p_jersey_numbers[v_i] not between 0 and 99 then
      raise exception 'Jersey numbers are 0–99.' using errcode = '22023';
    end if;
    select tm.person_id into v_person
    from public.team_members tm
    where tm.team_id = p_team_id and tm.left_at is null and tm.jersey_number = p_jersey_numbers[v_i];
    if not found then
      v_unknown := v_unknown || p_jersey_numbers[v_i]::text;
    else
      v_people := v_people || v_person;
    end if;
  end loop;
  if array_length(v_unknown, 1) > 0 then
    raise exception 'No player in the squad wears %.', array_to_string(v_unknown, ', ')
      using errcode = 'P0002', detail = array_to_json(v_unknown)::text;
  end if;

  v_result := private.write_lineup(v_match, p_team_id, v_people, p_jersey_numbers, p_positions, p_photo_path);
  return private.op_store(p_operation_key, 'save_team_sheet', v_result);
end;
$$;

-- "Same as last match" (prd.md M3): the team's sheet from its most recent finished match, with
-- players who have since left the squad dropped (listed as "skipped") and current jersey numbers.
create function public.copy_last_lineup(p_match_id uuid, p_team_id uuid, p_operation_key uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches;
  v_prev jsonb;
  v_last uuid;
  v_people uuid[];
  v_numbers integer[];
  v_positions public.football_position[];
  v_skipped jsonb;
  v_result jsonb;
begin
  perform private.require_admin();
  v_prev := private.op_replay(p_operation_key, 'copy_last_lineup');
  if v_prev is not null then
    return v_prev;
  end if;
  v_match := private.get_match(p_match_id);

  select m.id into v_last
  from public.matches m
  where m.status = 'finished' and m.id <> p_match_id
    and p_team_id in (m.home_team_id, m.away_team_id)
    and exists (select 1 from public.match_lineups l where l.match_id = m.id and l.team_id = p_team_id)
  order by m.finished_at desc nulls last, m.kickoff_at desc nulls last
  limit 1;
  if v_last is null then
    raise exception 'This team has no previous match to copy.' using errcode = 'P0002';
  end if;

  select array_agg(l.person_id order by l.sheet_order),
         array_agg(tm.jersey_number order by l.sheet_order),
         array_agg(l.position order by l.sheet_order)
  into v_people, v_numbers, v_positions
  from public.match_lineups l
  join public.team_members tm on tm.person_id = l.person_id and tm.team_id = p_team_id and tm.left_at is null
  where l.match_id = v_last and l.team_id = p_team_id;

  select coalesce(jsonb_agg(jsonb_build_object('person_id', l.person_id, 'full_name', p.full_name)
    order by l.sheet_order), '[]'::jsonb)
  into v_skipped
  from public.match_lineups l
  join public.people p on p.id = l.person_id
  where l.match_id = v_last and l.team_id = p_team_id
    and not exists (
      select 1 from public.team_members tm
      where tm.person_id = l.person_id and tm.team_id = p_team_id and tm.left_at is null
    );

  if v_people is null then
    raise exception 'Nobody from the last sheet is still in the squad.' using errcode = 'P0002';
  end if;

  v_result := private.write_lineup(v_match, p_team_id, v_people, v_numbers, v_positions, null)
    || jsonb_build_object('copied_from', v_last, 'skipped', v_skipped);
  return private.op_store(p_operation_key, 'copy_last_lineup', v_result);
end;
$$;

-- ---------------------------------------------------------------------------
-- Live (appflow.md 8a, 8c)
-- ---------------------------------------------------------------------------

-- Scheduled → live once both sheets are in; a published tournament goes live with its first match.
create function public.start_match(p_match_id uuid, p_operation_key uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches;
  v_tournament public.tournaments;
  v_prev jsonb;
begin
  perform private.require_admin();
  v_prev := private.op_replay(p_operation_key, 'start_match');
  if v_prev is not null then
    return v_prev;
  end if;
  v_match := private.get_match(p_match_id);
  if v_match.status <> 'scheduled' then
    raise exception 'Only a scheduled match can be started.' using errcode = '22023';
  end if;
  if v_match.home_team_id is null or v_match.away_team_id is null then
    raise exception 'Both teams must be known before the match starts.' using errcode = '22023';
  end if;
  v_tournament := private.get_tournament(v_match.tournament_id);
  if v_tournament.status = 'draft' then
    raise exception 'Publish the tournament before starting a match.' using errcode = '22023';
  end if;
  if v_tournament.status = 'completed' then
    raise exception 'This tournament is completed.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.match_team_sheets s where s.match_id = p_match_id and s.team_id = v_match.home_team_id)
    or not exists (select 1 from public.match_lineups l where l.match_id = p_match_id and l.team_id = v_match.home_team_id) then
    raise exception 'The home team sheet is missing.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.match_team_sheets s where s.match_id = p_match_id and s.team_id = v_match.away_team_id)
    or not exists (select 1 from public.match_lineups l where l.match_id = p_match_id and l.team_id = v_match.away_team_id) then
    raise exception 'The away team sheet is missing.' using errcode = '22023';
  end if;

  update public.matches set status = 'live', started_at = now() where id = p_match_id;
  update public.tournaments set status = 'live' where id = v_match.tournament_id and status = 'upcoming';

  return private.op_store(p_operation_key, 'start_match', private.match_state(p_match_id));
end;
$$;

-- A live match, or an error.
create function private.get_live_match(p_match_id uuid)
returns public.matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.matches := private.get_match(p_match_id);
begin
  if v.status <> 'live' then
    raise exception 'Events can only be changed while the match is live.' using errcode = '22023';
  end if;
  return v;
end;
$$;

create function private.event_result(p_event_id uuid, p_match_id uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object('event_id', p_event_id) || private.match_state(p_match_id)
$$;

-- Goal, own goal, yellow or red card (prd.md M6). The lineup trigger checks the players.
create function public.record_event(
  p_match_id uuid,
  p_team_id uuid,
  p_type public.football_event,
  p_person_id uuid,
  p_assist_person_id uuid default null,
  p_minute integer default null,
  p_operation_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev jsonb;
  v_id uuid;
begin
  perform private.require_admin();
  v_prev := private.op_replay(p_operation_key, 'record_event');
  if v_prev is not null then
    return v_prev;
  end if;
  perform private.get_live_match(p_match_id);
  if p_type <> 'goal' and p_assist_person_id is not null then
    raise exception 'Only goals have assists.' using errcode = '22023';
  end if;

  insert into public.match_events (match_id, team_id, type, person_id, assist_person_id, minute)
  values (p_match_id, p_team_id, p_type, p_person_id, p_assist_person_id, p_minute)
  returning id into v_id;

  return private.op_store(p_operation_key, 'record_event', private.event_result(v_id, p_match_id));
end;
$$;

-- Edits an event's type, players or minute (appflow.md 8c). The team stays as it was.
create function public.update_event(
  p_event_id uuid,
  p_type public.football_event,
  p_person_id uuid,
  p_assist_person_id uuid default null,
  p_minute integer default null,
  p_operation_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev jsonb;
  v_event public.match_events;
begin
  perform private.require_admin();
  v_prev := private.op_replay(p_operation_key, 'update_event');
  if v_prev is not null then
    return v_prev;
  end if;
  select * into v_event from public.match_events e where e.id = p_event_id;
  if not found then
    raise exception 'Event not found.' using errcode = 'P0002';
  end if;
  perform private.get_live_match(v_event.match_id);
  if p_type <> 'goal' and p_assist_person_id is not null then
    raise exception 'Only goals have assists.' using errcode = '22023';
  end if;

  update public.match_events
  set type = p_type, person_id = p_person_id, assist_person_id = p_assist_person_id, minute = p_minute
  where id = p_event_id;

  return private.op_store(p_operation_key, 'update_event', private.event_result(p_event_id, v_event.match_id));
end;
$$;

-- Removes an event ("Undo", or from the timeline).
create function public.delete_event(p_event_id uuid, p_operation_key uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev jsonb;
  v_event public.match_events;
begin
  perform private.require_admin();
  v_prev := private.op_replay(p_operation_key, 'delete_event');
  if v_prev is not null then
    return v_prev;
  end if;
  select * into v_event from public.match_events e where e.id = p_event_id;
  if not found then
    raise exception 'Event not found.' using errcode = 'P0002';
  end if;
  perform private.get_live_match(v_event.match_id);

  delete from public.match_events where id = p_event_id;

  return private.op_store(p_operation_key, 'delete_event', private.event_result(p_event_id, v_event.match_id));
end;
$$;

-- ---------------------------------------------------------------------------
-- Full time and corrections (appflow.md 8d, 8e; teckstack.md 5.5)
-- ---------------------------------------------------------------------------

-- One transaction: who played, saves, clean-sheet overrides, awards, penalties, the winner, the
-- knockout advance and status finished. Payload (every key optional):
--   { "not_appeared": [person_id, …],                      subs who never came on
--     "saves": [{ "person_id": …, "saves": n }, …],
--     "clean_sheet_overrides": [{ "person_id": …, "value": true|false }, …],
--     "motm": person_id | null, "best_defender": person_id | null,
--     "home_pens": n | null, "away_pens": n | null }      knockout matches that end level only
-- Confirming again after a reopen replaces the previous full-time entries with this payload.
create function public.finish_match(p_match_id uuid, p_payload jsonb default '{}', p_operation_key uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches;
  v_stage public.stages;
  v_prev jsonb;
  v_payload jsonb := coalesce(p_payload, '{}'::jsonb);
  v_person uuid;
  v_entry jsonb;
  v_home_pens integer := (v_payload->>'home_pens')::integer;
  v_away_pens integer := (v_payload->>'away_pens')::integer;
  v_winner uuid;
  v_next public.matches;
begin
  perform private.require_admin();
  v_prev := private.op_replay(p_operation_key, 'finish_match');
  if v_prev is not null then
    return v_prev;
  end if;
  v_match := private.get_match(p_match_id);
  if v_match.status <> 'live' then
    raise exception 'Only a live match can be finished.' using errcode = '22023';
  end if;
  if jsonb_typeof(v_payload) <> 'object' then
    raise exception 'The full-time payload must be an object.' using errcode = '22023';
  end if;
  select * into v_stage from public.stages s where s.id = v_match.stage_id;

  -- Who played: everyone on the sheets, minus the subs listed (the triggers refuse starters and
  -- anyone with events or an award).
  update public.match_lineups set appeared = true where match_id = p_match_id and not appeared;
  for v_person in select (x#>>'{}')::uuid from jsonb_array_elements(coalesce(v_payload->'not_appeared', '[]'::jsonb)) x loop
    if exists (select 1 from public.match_lineups l where l.match_id = p_match_id and l.person_id = v_person and l.is_starter) then
      raise exception 'A starter always plays.' using errcode = '22023';
    end if;
    update public.match_lineups set appeared = false where match_id = p_match_id and person_id = v_person;
    if not found then
      raise exception 'Player % is not on a sheet for this match.', v_person using errcode = '22023';
    end if;
  end loop;

  -- Saves and clean-sheet overrides replace the previous entries.
  delete from public.match_player_stats where match_id = p_match_id;
  for v_entry in select x from jsonb_array_elements(coalesce(v_payload->'saves', '[]'::jsonb)) x loop
    if (v_entry->>'saves')::integer < 0 then
      raise exception 'Saves can''t be negative.' using errcode = '22023';
    end if;
    insert into public.match_player_stats (match_id, person_id, saves)
    values (p_match_id, (v_entry->>'person_id')::uuid, coalesce((v_entry->>'saves')::integer, 0))
    on conflict (match_id, person_id) do update set saves = excluded.saves;
  end loop;
  for v_entry in select x from jsonb_array_elements(coalesce(v_payload->'clean_sheet_overrides', '[]'::jsonb)) x loop
    if jsonb_typeof(v_entry->'value') <> 'boolean' then
      raise exception 'A clean-sheet override is true or false.' using errcode = '22023';
    end if;
    insert into public.match_player_stats (match_id, person_id, clean_sheet_override)
    values (p_match_id, (v_entry->>'person_id')::uuid, (v_entry->>'value')::boolean)
    on conflict (match_id, person_id) do update set clean_sheet_override = excluded.clean_sheet_override;
  end loop;

  -- Awards (one of each; the trigger checks the player appeared).
  delete from public.match_awards where match_id = p_match_id;
  if v_payload->>'motm' is not null then
    insert into public.match_awards (match_id, type, person_id) values (p_match_id, 'motm', (v_payload->>'motm')::uuid);
  end if;
  if v_payload->>'best_defender' is not null then
    insert into public.match_awards (match_id, type, person_id) values (p_match_id, 'best_defender', (v_payload->>'best_defender')::uuid);
  end if;

  -- Winner: normal time, or the shootout in a level knockout match (prd.md 10 "Decided").
  v_match := private.get_match(p_match_id); -- fresh score cache
  if (v_home_pens is null) <> (v_away_pens is null) then
    raise exception 'Enter the shootout score for both teams.' using errcode = '22023';
  end if;
  if v_match.home_score <> v_match.away_score then
    if v_home_pens is not null then
      raise exception 'The match was not level, so there is no shootout.' using errcode = '22023';
    end if;
    v_winner := case when v_match.home_score > v_match.away_score then v_match.home_team_id else v_match.away_team_id end;
  elsif v_stage.type = 'knockout' then
    if v_home_pens is null then
      raise exception 'A level knockout match is decided on penalties: enter the shootout score.' using errcode = '22023';
    end if;
    if v_home_pens = v_away_pens then
      raise exception 'A shootout has a winner: the scores can''t be level.' using errcode = '22023';
    end if;
    v_winner := case when v_home_pens > v_away_pens then v_match.home_team_id else v_match.away_team_id end;
  else
    if v_home_pens is not null then
      raise exception 'Penalties are only for knockout matches.' using errcode = '22023';
    end if;
    v_winner := null;
  end if;

  -- Knockout advance (prd.md R5): the winner takes its slot in the next match, which must not
  -- have started.
  if v_match.next_match_id is not null then
    v_next := private.get_match(v_match.next_match_id);
    if v_next.status <> 'scheduled' then
      raise exception 'The next match has already started.' using errcode = '22023';
    end if;
    if v_match.next_match_side = 'home' then
      if v_next.home_team_id is distinct from v_winner then
        delete from public.match_lineups where match_id = v_next.id and team_id = v_next.home_team_id;
        delete from public.match_team_sheets where match_id = v_next.id and team_id = v_next.home_team_id;
        update public.matches set home_team_id = v_winner where id = v_next.id;
      end if;
    else
      if v_next.away_team_id is distinct from v_winner then
        delete from public.match_lineups where match_id = v_next.id and team_id = v_next.away_team_id;
        delete from public.match_team_sheets where match_id = v_next.id and team_id = v_next.away_team_id;
        update public.matches set away_team_id = v_winner where id = v_next.id;
      end if;
    end if;
  end if;

  update public.matches
  set status = 'finished', home_pens = v_home_pens, away_pens = v_away_pens, winner_team_id = v_winner,
      finished_at = now(), finished_by = (select auth.uid())
  where id = p_match_id;

  perform private.write_audit('fulltime.save', 'matches', p_match_id::text, null, v_payload);

  return private.op_store(p_operation_key, 'finish_match', private.match_state(p_match_id));
end;
$$;

-- Finished → live, with a reason (prd.md M10). Refused once the match the winner went to has
-- left scheduled. The winner, shootout and next-match slot are cleared; the full-time entries stay
-- for the admin to correct and confirm again.
create function public.reopen_match(p_match_id uuid, p_reason text, p_operation_key uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches;
  v_next public.matches;
  v_prev jsonb;
begin
  perform private.require_admin();
  v_prev := private.op_replay(p_operation_key, 'reopen_match');
  if v_prev is not null then
    return v_prev;
  end if;
  v_match := private.get_match(p_match_id);
  if v_match.status <> 'finished' then
    raise exception 'Only a finished match can be reopened.' using errcode = '22023';
  end if;
  perform private.moderation_reason(p_reason);

  if v_match.next_match_id is not null then
    v_next := private.get_match(v_match.next_match_id);
    if v_next.status <> 'scheduled' then
      raise exception 'The next match has already started, so this result can''t be reopened.' using errcode = '22023';
    end if;
    if v_match.winner_team_id is not null then
      if v_match.next_match_side = 'home' and v_next.home_team_id = v_match.winner_team_id then
        delete from public.match_lineups where match_id = v_next.id and team_id = v_next.home_team_id;
        delete from public.match_team_sheets where match_id = v_next.id and team_id = v_next.home_team_id;
        update public.matches set home_team_id = null where id = v_next.id;
      elsif v_match.next_match_side = 'away' and v_next.away_team_id = v_match.winner_team_id then
        delete from public.match_lineups where match_id = v_next.id and team_id = v_next.away_team_id;
        delete from public.match_team_sheets where match_id = v_next.id and team_id = v_next.away_team_id;
        update public.matches set away_team_id = null where id = v_next.id;
      end if;
    end if;
  end if;

  update public.matches
  set status = 'live', home_pens = null, away_pens = null, winner_team_id = null,
      finished_at = null, finished_by = null
  where id = p_match_id;

  return private.op_store(p_operation_key, 'reopen_match', private.match_state(p_match_id));
end;
$$;

-- ---------------------------------------------------------------------------
-- admin_delete_profile: only without match history (schema.md 6)
-- ---------------------------------------------------------------------------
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

  update public.people
  set deleted_at = now(), deleted_by = (select auth.uid()), delete_reason = v_reason
  where id = p_person_id;

  if v_account is not null then
    perform private.block_account(v_account, p_person_id, v_reason);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke all on function private.require_admin() from public;
revoke all on function private.get_match(uuid) from public;
revoke all on function private.get_tournament(uuid) from public;
revoke all on function private.op_replay(uuid, text) from public;
revoke all on function private.op_store(uuid, text, jsonb) from public;
revoke all on function private.match_state(uuid) from public;
revoke all on function private.write_lineup(public.matches, uuid, uuid[], integer[], public.football_position[], text) from public;
revoke all on function private.get_live_match(uuid) from public;
revoke all on function private.event_result(uuid, uuid) from public;

revoke all on function public.create_match(uuid, uuid, uuid, text, integer, integer, uuid, uuid, timestamptz, text, uuid, public.match_side) from public, anon;
revoke all on function public.update_match(uuid, uuid, uuid, text, integer, integer, uuid, uuid, timestamptz, text, uuid, public.match_side) from public, anon;
revoke all on function public.delete_match(uuid) from public, anon;
revoke all on function public.cancel_match(uuid, text, uuid) from public, anon;
revoke all on function public.save_team_sheet(uuid, uuid, integer[], public.football_position[], text, uuid) from public, anon;
revoke all on function public.copy_last_lineup(uuid, uuid, uuid) from public, anon;
revoke all on function public.start_match(uuid, uuid) from public, anon;
revoke all on function public.record_event(uuid, uuid, public.football_event, uuid, uuid, integer, uuid) from public, anon;
revoke all on function public.update_event(uuid, public.football_event, uuid, uuid, integer, uuid) from public, anon;
revoke all on function public.delete_event(uuid, uuid) from public, anon;
revoke all on function public.finish_match(uuid, jsonb, uuid) from public, anon;
revoke all on function public.reopen_match(uuid, text, uuid) from public, anon;

grant execute on function public.create_match(uuid, uuid, uuid, text, integer, integer, uuid, uuid, timestamptz, text, uuid, public.match_side) to authenticated;
grant execute on function public.update_match(uuid, uuid, uuid, text, integer, integer, uuid, uuid, timestamptz, text, uuid, public.match_side) to authenticated;
grant execute on function public.delete_match(uuid) to authenticated;
grant execute on function public.cancel_match(uuid, text, uuid) to authenticated;
grant execute on function public.save_team_sheet(uuid, uuid, integer[], public.football_position[], text, uuid) to authenticated;
grant execute on function public.copy_last_lineup(uuid, uuid, uuid) to authenticated;
grant execute on function public.start_match(uuid, uuid) to authenticated;
grant execute on function public.record_event(uuid, uuid, public.football_event, uuid, uuid, integer, uuid) to authenticated;
grant execute on function public.update_event(uuid, public.football_event, uuid, uuid, integer, uuid) to authenticated;
grant execute on function public.delete_event(uuid, uuid) to authenticated;
grant execute on function public.finish_match(uuid, jsonb, uuid) to authenticated;
grant execute on function public.reopen_match(uuid, text, uuid) to authenticated;
