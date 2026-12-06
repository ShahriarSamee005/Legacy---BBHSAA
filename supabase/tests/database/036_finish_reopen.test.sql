-- Full time and corrections (schema.md 6; prd.md 6.2, M8–M10, decided items; appflow.md 8d, 8e):
-- finish_match (who played, saves, overrides, awards, penalties, winner, knockout advance) and
-- reopen_match (refused once the next match has started; clears the slot; keeps the entries).
begin;
select plan(42);

-- ---------------------------------------------------------------- setup (as postgres), same cast as 034
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a3400000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x34@example.com', '{}', '{}', now(), now()),
  ('a3400000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k34@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a3400000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b3400000-0000-0000-0000-0000000000e0', 'a3400000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b3400000-0000-0000-0000-000000000020', 'a3400000-0000-0000-0000-000000000020', 'Owner K', 2001),
  ('b3400000-0000-0000-0000-000000000011', null, 'Home GK', 2005),
  ('b3400000-0000-0000-0000-000000000012', null, 'Home Striker', 2006),
  ('b3400000-0000-0000-0000-000000000013', null, 'Home Mid', 2007),
  ('b3400000-0000-0000-0000-000000000021', null, 'Away GK', 2005),
  ('b3400000-0000-0000-0000-000000000022', null, 'Away Back', 2006),
  ('b3400000-0000-0000-0000-000000000023', null, 'Away Mid', 2007),
  ('b3400000-0000-0000-0000-000000000031', null, 'Third Mid', 2009);
insert into public.football_profiles (person_id, position) values
  ('b3400000-0000-0000-0000-0000000000e0', 'MID'), ('b3400000-0000-0000-0000-000000000020', 'MID'),
  ('b3400000-0000-0000-0000-000000000011', 'GK'), ('b3400000-0000-0000-0000-000000000012', 'FWD'),
  ('b3400000-0000-0000-0000-000000000013', 'MID'),
  ('b3400000-0000-0000-0000-000000000021', 'GK'), ('b3400000-0000-0000-0000-000000000022', 'DEF'),
  ('b3400000-0000-0000-0000-000000000023', 'MID'), ('b3400000-0000-0000-0000-000000000031', 'MID');
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c3400000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b3400000-0000-0000-0000-000000000020'),
  ('c3400000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b3400000-0000-0000-0000-000000000020'),
  ('c3400000-0000-0000-0000-000000000003', 'Third FC', 'THFC', 'active', 'b3400000-0000-0000-0000-000000000020');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c3400000-0000-0000-0000-000000000001', 'b3400000-0000-0000-0000-000000000011', 1),
  ('c3400000-0000-0000-0000-000000000001', 'b3400000-0000-0000-0000-000000000012', 9),
  ('c3400000-0000-0000-0000-000000000001', 'b3400000-0000-0000-0000-000000000013', 14),
  ('c3400000-0000-0000-0000-000000000002', 'b3400000-0000-0000-0000-000000000021', 1),
  ('c3400000-0000-0000-0000-000000000002', 'b3400000-0000-0000-0000-000000000022', 4),
  ('c3400000-0000-0000-0000-000000000002', 'b3400000-0000-0000-0000-000000000023', 12),
  ('c3400000-0000-0000-0000-000000000003', 'b3400000-0000-0000-0000-000000000031', 7);
insert into public.tournaments (id, name, slug, season_year, status, players_on_field, squad_size) values
  ('e3400000-0000-0000-0000-000000000001', 'Alumni Cup', 'alumni-cup-34', 2026, 'upcoming', 2, 4);
insert into public.tournament_teams (tournament_id, team_id) values
  ('e3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001'),
  ('e3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002'),
  ('e3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000003');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3400000-0000-0000-0000-000000000001', 'e3400000-0000-0000-0000-000000000001', 'Group stage', 'league', 1),
  ('f3400000-0000-0000-0000-000000000002', 'e3400000-0000-0000-0000-000000000001', 'Knockouts', 'knockout', 2);
insert into public.groups (id, stage_id, name) values
  ('f3400000-0000-0000-0000-00000000000a', 'f3400000-0000-0000-0000-000000000001', 'Group A');
insert into public.group_teams (group_id, team_id) values
  ('f3400000-0000-0000-0000-00000000000a', 'c3400000-0000-0000-0000-000000000001'),
  ('f3400000-0000-0000-0000-00000000000a', 'c3400000-0000-0000-0000-000000000002');
-- M1: group match T1 v T2. SF1: T1 v T2 → Final home. SF2: T3 v T2 → Final away. Final: TBD v TBD.
insert into public.matches (id, tournament_id, stage_id, group_id, round_no, round_label, home_team_id, away_team_id, next_match_id, next_match_side) values
  ('d3400000-0000-0000-0000-000000000001', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-00000000000a', null, 'Matchday 1', 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', null, null),
  ('d3400000-0000-0000-0000-000000000003', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', null, 2, 'Final', null, null, null, null),
  ('d3400000-0000-0000-0000-000000000002', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', null, 1, 'Semi-final 1', 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', 'd3400000-0000-0000-0000-000000000003', 'home'),
  ('d3400000-0000-0000-0000-000000000004', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', null, 1, 'Semi-final 2', 'c3400000-0000-0000-0000-000000000003', 'c3400000-0000-0000-0000-000000000002', 'd3400000-0000-0000-0000-000000000003', 'away');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3400000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);

-- ---------------------------------------------------------------- M1: a league match, 1-1
select throws_ok($$ select public.finish_match('d3400000-0000-0000-0000-000000000001') $$, '22023', null, 'a scheduled match can''t be finished');
select lives_ok($$
  select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9, 14]);
  select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', array[1, 4, 12]);
  select public.start_match('d3400000-0000-0000-0000-000000000001');
  select public.record_event('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000012', null, 10);
  select public.record_event('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', 'goal', 'b3400000-0000-0000-0000-000000000023', null, 25);
  $$, 'M1 is played to 1-1 (the away sub scored)');
select throws_ok(
  $$ select public.finish_match('d3400000-0000-0000-0000-000000000001', '{"not_appeared": ["b3400000-0000-0000-0000-000000000011"]}') $$,
  '22023', null, 'a starter always played');
select throws_ok(
  $$ select public.finish_match('d3400000-0000-0000-0000-000000000001', '{"not_appeared": ["b3400000-0000-0000-0000-000000000031"]}') $$,
  '22023', null, 'only players on a sheet can be marked');
select throws_ok(
  $$ select public.finish_match('d3400000-0000-0000-0000-000000000001', '{"not_appeared": ["b3400000-0000-0000-0000-000000000023"]}') $$,
  '23514', null, 'a sub who scored played');
select throws_ok(
  $$ select public.finish_match('d3400000-0000-0000-0000-000000000001', '{"saves": [{"person_id": "b3400000-0000-0000-0000-000000000011", "saves": -2}]}') $$,
  '22023', null, 'saves can''t be negative');
select throws_ok(
  $$ select public.finish_match('d3400000-0000-0000-0000-000000000001', '{"not_appeared": ["b3400000-0000-0000-0000-000000000013"], "motm": "b3400000-0000-0000-0000-000000000013"}') $$,
  '23514', null, 'an award goes to a player who played');
select throws_ok(
  $$ select public.finish_match('d3400000-0000-0000-0000-000000000001', '{"home_pens": 3, "away_pens": 2}') $$,
  '22023', null, 'no penalties in a league match');
select throws_ok(
  $$ select public.finish_match('d3400000-0000-0000-0000-000000000001', '{"clean_sheet_overrides": [{"person_id": "b3400000-0000-0000-0000-000000000011", "value": "yes"}]}') $$,
  '22023', null, 'an override is true or false');
select is(
  (public.finish_match('d3400000-0000-0000-0000-000000000001', '{
    "not_appeared": ["b3400000-0000-0000-0000-000000000013"],
    "saves": [{"person_id": "b3400000-0000-0000-0000-000000000011", "saves": 4}, {"person_id": "b3400000-0000-0000-0000-000000000021", "saves": 2}],
    "clean_sheet_overrides": [{"person_id": "b3400000-0000-0000-0000-000000000022", "value": false}],
    "motm": "b3400000-0000-0000-0000-000000000012", "best_defender": "b3400000-0000-0000-0000-000000000022"
  }')) ->> 'status', 'finished', 'a drawn league match finishes');
select is((select winner_team_id from public.matches where id = 'd3400000-0000-0000-0000-000000000001'), null, 'a league draw has no winner');
select is((select finished_by from public.matches where id = 'd3400000-0000-0000-0000-000000000001'), 'a3400000-0000-0000-0000-0000000000e0', 'and records who confirmed it');
select is((select appeared from public.match_lineups where match_id = 'd3400000-0000-0000-0000-000000000001' and person_id = 'b3400000-0000-0000-0000-000000000013'), false, 'the unused sub did not appear');
select results_eq(
  $$ select person_id, saves, clean_sheet_override from public.match_player_stats where match_id = 'd3400000-0000-0000-0000-000000000001' order by saves desc $$,
  $$ values ('b3400000-0000-0000-0000-000000000011'::uuid, 4::smallint, null::boolean), ('b3400000-0000-0000-0000-000000000021'::uuid, 2::smallint, null::boolean), ('b3400000-0000-0000-0000-000000000022'::uuid, 0::smallint, false) $$,
  'saves and the override are stored');
select is((select count(*)::int from public.match_awards where match_id = 'd3400000-0000-0000-0000-000000000001'), 2, 'both awards are stored');
select is((select count(*)::int from public.audit_log where action = 'fulltime.save' and row_id = 'd3400000-0000-0000-0000-000000000001'), 1, 'full time is logged');
select throws_ok(
  $$ select public.record_event('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000012') $$,
  '22023', null, 'no events after full time');

-- ---------------------------------------------------------------- SF1: a level knockout match
select lives_ok($$
  select public.save_team_sheet('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', array[1, 9, 14]);
  select public.save_team_sheet('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002', array[1, 4, 12]);
  select public.start_match('d3400000-0000-0000-0000-000000000002');
  $$, 'SF1 kicks off, 0-0');
select throws_ok($$ select public.finish_match('d3400000-0000-0000-0000-000000000002') $$, '22023', null, 'a level knockout match needs a shootout');
select throws_ok($$ select public.finish_match('d3400000-0000-0000-0000-000000000002', '{"home_pens": 3}') $$, '22023', null, 'both shootout scores');
select throws_ok($$ select public.finish_match('d3400000-0000-0000-0000-000000000002', '{"home_pens": 3, "away_pens": 3}') $$, '22023', null, 'a shootout has a winner');
select is((public.finish_match('d3400000-0000-0000-0000-000000000002', '{"home_pens": 4, "away_pens": 3}')) ->> 'winner_team_id', 'c3400000-0000-0000-0000-000000000001', 'T1 wins SF1 on penalties');
select is((select home_team_id from public.matches where id = 'd3400000-0000-0000-0000-000000000003'), 'c3400000-0000-0000-0000-000000000001', 'T1 takes the home slot of the final');
select is((select home_pens || '-' || away_pens from public.matches where id = 'd3400000-0000-0000-0000-000000000002'), '4-3', 'the shootout is stored');

-- ---------------------------------------------------------------- reopen SF1 and change the result
select throws_ok($$ select public.reopen_match('d3400000-0000-0000-0000-000000000003', 'Not finished yet') $$, '22023', null, 'only a finished match can be reopened');
select throws_ok($$ select public.reopen_match('d3400000-0000-0000-0000-000000000002', 'x') $$, '22023', null, 'reopening needs a reason');
select is((public.reopen_match('d3400000-0000-0000-0000-000000000002', 'Shootout score was entered the wrong way round')) ->> 'status', 'live', 'SF1 is reopened');
select is((select reason from public.audit_log where action = 'match.live' and row_id = 'd3400000-0000-0000-0000-000000000002' order by id desc limit 1),
  'Shootout score was entered the wrong way round', 'the reason is logged');
select is((select home_team_id from public.matches where id = 'd3400000-0000-0000-0000-000000000003'), null, 'the final''s home slot is TBD again');
select is((select winner_team_id is null and home_pens is null and finished_at is null from public.matches where id = 'd3400000-0000-0000-0000-000000000002'), true, 'winner, shootout and full time are cleared');
select is((select count(*)::int from public.match_lineups where match_id = 'd3400000-0000-0000-0000-000000000002'), 6, 'the sheets stay');
select is((public.finish_match('d3400000-0000-0000-0000-000000000002', '{"home_pens": 3, "away_pens": 4}')) ->> 'winner_team_id', 'c3400000-0000-0000-0000-000000000002', 'confirmed again: T2 wins');
select is((select home_team_id from public.matches where id = 'd3400000-0000-0000-0000-000000000003'), 'c3400000-0000-0000-0000-000000000002', 'the final''s home slot now holds T2');
select throws_ok($$ select public.finish_match('d3400000-0000-0000-0000-000000000002', '{"home_pens": 1, "away_pens": 2}') $$, '22023', null, 'a finished match can''t be finished again');

-- ---------------------------------------------------------------- SF2 decided in normal time, then the final starts
select lives_ok($$
  select public.save_team_sheet('d3400000-0000-0000-0000-000000000004', 'c3400000-0000-0000-0000-000000000003', array[7]);
  select public.save_team_sheet('d3400000-0000-0000-0000-000000000004', 'c3400000-0000-0000-0000-000000000002', array[1, 4]);
  select public.start_match('d3400000-0000-0000-0000-000000000004');
  select public.record_event('d3400000-0000-0000-0000-000000000004', 'c3400000-0000-0000-0000-000000000003', 'goal', 'b3400000-0000-0000-0000-000000000031', null, 3);
  $$, 'SF2 is played, 1-0 to T3');
select throws_ok($$ select public.finish_match('d3400000-0000-0000-0000-000000000004', '{"home_pens": 5, "away_pens": 4}') $$, '22023', null, 'no shootout when the match was not level');
select is((public.finish_match('d3400000-0000-0000-0000-000000000004')) ->> 'winner_team_id', 'c3400000-0000-0000-0000-000000000003', 'T3 wins SF2');
select is((select home_team_id::text || ' v ' || away_team_id::text from public.matches where id = 'd3400000-0000-0000-0000-000000000003'),
  'c3400000-0000-0000-0000-000000000002 v c3400000-0000-0000-0000-000000000003', 'the final is T2 v T3');
select lives_ok($$
  select public.save_team_sheet('d3400000-0000-0000-0000-000000000003', 'c3400000-0000-0000-0000-000000000002', array[1, 4]);
  select public.save_team_sheet('d3400000-0000-0000-0000-000000000003', 'c3400000-0000-0000-0000-000000000003', array[7]);
  select public.start_match('d3400000-0000-0000-0000-000000000003');
  $$, 'the final kicks off');
select throws_ok($$ select public.reopen_match('d3400000-0000-0000-0000-000000000002', 'Found another mistake') $$, '22023', null, 'SF1 can''t be reopened once the final has started');
select throws_ok($$ select public.reopen_match('d3400000-0000-0000-0000-000000000004', 'Found another mistake') $$, '22023', null, 'nor SF2');
select is((public.reopen_match('d3400000-0000-0000-0000-000000000001', 'Wrong scorer')) ->> 'status', 'live', 'the group match, which feeds nothing, can still be reopened');
reset role;

select * from finish();
rollback;
