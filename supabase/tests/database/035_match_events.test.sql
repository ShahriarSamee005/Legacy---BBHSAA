-- Starting a match and recording events (schema.md 6; appflow.md 8a, 8c): start_match,
-- record_event, update_event, delete_event.
begin;
select plan(30);

-- ---------------------------------------------------------------- setup (as postgres), same cast as 034
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a3400000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x34@example.com', '{}', '{}', now(), now()),
  ('a3400000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p34@example.com', '{}', '{}', now(), now()),
  ('a3400000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k34@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a3400000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b3400000-0000-0000-0000-0000000000e0', 'a3400000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b3400000-0000-0000-0000-0000000000b0', 'a3400000-0000-0000-0000-0000000000b0', 'Player P', 2012),
  ('b3400000-0000-0000-0000-000000000020', 'a3400000-0000-0000-0000-000000000020', 'Owner K', 2001),
  ('b3400000-0000-0000-0000-000000000011', null, 'Home GK', 2005),
  ('b3400000-0000-0000-0000-000000000012', null, 'Home Striker', 2006),
  ('b3400000-0000-0000-0000-000000000013', null, 'Home Mid', 2007),
  ('b3400000-0000-0000-0000-000000000021', null, 'Away GK', 2005),
  ('b3400000-0000-0000-0000-000000000022', null, 'Away Back', 2006),
  ('b3400000-0000-0000-0000-000000000023', null, 'Away Mid', 2007);
insert into public.football_profiles (person_id, position) values
  ('b3400000-0000-0000-0000-0000000000e0', 'MID'), ('b3400000-0000-0000-0000-0000000000b0', 'MID'),
  ('b3400000-0000-0000-0000-000000000020', 'MID'),
  ('b3400000-0000-0000-0000-000000000011', 'GK'), ('b3400000-0000-0000-0000-000000000012', 'FWD'),
  ('b3400000-0000-0000-0000-000000000013', 'MID'),
  ('b3400000-0000-0000-0000-000000000021', 'GK'), ('b3400000-0000-0000-0000-000000000022', 'DEF'),
  ('b3400000-0000-0000-0000-000000000023', 'MID');
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c3400000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b3400000-0000-0000-0000-000000000020'),
  ('c3400000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b3400000-0000-0000-0000-000000000020');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c3400000-0000-0000-0000-000000000001', 'b3400000-0000-0000-0000-000000000011', 1),
  ('c3400000-0000-0000-0000-000000000001', 'b3400000-0000-0000-0000-000000000012', 9),
  ('c3400000-0000-0000-0000-000000000001', 'b3400000-0000-0000-0000-000000000013', 14),
  ('c3400000-0000-0000-0000-000000000002', 'b3400000-0000-0000-0000-000000000021', 1),
  ('c3400000-0000-0000-0000-000000000002', 'b3400000-0000-0000-0000-000000000022', 4),
  ('c3400000-0000-0000-0000-000000000002', 'b3400000-0000-0000-0000-000000000023', 12);
insert into public.tournaments (id, name, slug, season_year, status, players_on_field, squad_size) values
  ('e3400000-0000-0000-0000-000000000001', 'Alumni Cup', 'alumni-cup-34', 2026, 'upcoming', 2, 4),
  ('e3400000-0000-0000-0000-000000000002', 'Draft Cup', 'draft-cup-34', 2026, 'draft', 2, 4);
insert into public.tournament_teams (tournament_id, team_id) values
  ('e3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001'),
  ('e3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002'),
  ('e3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001'),
  ('e3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3400000-0000-0000-0000-000000000002', 'e3400000-0000-0000-0000-000000000001', 'Knockouts', 'knockout', 1),
  ('f3400000-0000-0000-0000-00000000000d', 'e3400000-0000-0000-0000-000000000002', 'Knockouts', 'knockout', 1);
-- SF1 T1 v T2 → Final (home). MD: a match in the draft tournament, sheets already in.
insert into public.matches (id, tournament_id, stage_id, round_no, round_label, home_team_id, away_team_id, next_match_id, next_match_side) values
  ('d3400000-0000-0000-0000-000000000003', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', 2, 'Final', null, null, null, null),
  ('d3400000-0000-0000-0000-000000000002', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', 1, 'Semi-final 1', 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', 'd3400000-0000-0000-0000-000000000003', 'home'),
  ('d3400000-0000-0000-0000-00000000000d', 'e3400000-0000-0000-0000-000000000002', 'f3400000-0000-0000-0000-00000000000d', 1, 'Final', 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', null, null);
insert into public.match_team_sheets (match_id, team_id) values
  ('d3400000-0000-0000-0000-00000000000d', 'c3400000-0000-0000-0000-000000000001'),
  ('d3400000-0000-0000-0000-00000000000d', 'c3400000-0000-0000-0000-000000000002');
insert into public.match_lineups (match_id, person_id, team_id, sheet_order, jersey_number, position, is_starter) values
  ('d3400000-0000-0000-0000-00000000000d', 'b3400000-0000-0000-0000-000000000011', 'c3400000-0000-0000-0000-000000000001', 1, 1, 'GK', true),
  ('d3400000-0000-0000-0000-00000000000d', 'b3400000-0000-0000-0000-000000000021', 'c3400000-0000-0000-0000-000000000002', 1, 1, 'GK', true);

-- ---------------------------------------------------------------- P: a plain player
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3400000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok($$ select public.start_match('d3400000-0000-0000-0000-000000000002') $$, '42501', null, 'a player can''t start a match');
select throws_ok(
  $$ select public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000012') $$,
  '42501', null, 'a player can''t record events');
reset role;

-- ---------------------------------------------------------------- X: admin — starting
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3400000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok($$ select public.start_match('d3400000-0000-0000-0000-000000000003') $$, '22023', null, 'a match with a TBD team can''t start');
select throws_ok($$ select public.start_match('d3400000-0000-0000-0000-00000000000d') $$, '22023', null, 'a match in a draft tournament can''t start');
select throws_ok($$ select public.start_match('d3400000-0000-0000-0000-000000000002') $$, '22023', null, 'no start without the home sheet');
select lives_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', array[1, 9, 14]) $$,
  'home sheet in');
select throws_ok($$ select public.start_match('d3400000-0000-0000-0000-000000000002') $$, '22023', null, 'no start without the away sheet');
select throws_ok(
  $$ select public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000012') $$,
  '22023', null, 'no events before kickoff');
select lives_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002', array[1, 4, 12]) $$,
  'away sheet in');
select is((public.start_match('d3400000-0000-0000-0000-000000000002')) ->> 'status', 'live', 'the match starts');
select ok((select started_at is not null from public.matches where id = 'd3400000-0000-0000-0000-000000000002'), 'the clock has a start time');
select is((select status::text from public.tournaments where id = 'e3400000-0000-0000-0000-000000000001'), 'live', 'the tournament went live with its first match');
select throws_ok($$ select public.start_match('d3400000-0000-0000-0000-000000000002') $$, '22023', null, 'a live match can''t be started again');
select lives_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002', array[1, 4]) $$,
  'a sheet can still be corrected during the match');

-- ---------------------------------------------------------------- X: admin — events
select throws_ok(
  $$ select public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000021') $$,
  '23514', null, 'the scorer must be on that team''s sheet');
select throws_ok(
  $$ select public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000012', 'b3400000-0000-0000-0000-000000000022') $$,
  '23514', null, 'the assist must be on the same sheet');
select throws_ok(
  $$ select public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'yellow_card', 'b3400000-0000-0000-0000-000000000012', 'b3400000-0000-0000-0000-000000000011') $$,
  '22023', null, 'a card has no assist');
select throws_ok(
  $$ select public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000012', null, 999) $$,
  '23514', null, 'the minute is 0–200');
create temp table ev (n int, id uuid);
insert into ev select 1, ((public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000012', 'b3400000-0000-0000-0000-000000000011', 7)) ->> 'event_id')::uuid;
select is((select home_score || '-' || away_score from public.matches where id = 'd3400000-0000-0000-0000-000000000002'), '1-0', 'a home goal with an assist: 1-0');
insert into ev select 2, ((public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002', 'own_goal', 'b3400000-0000-0000-0000-000000000022', null, 15)) ->> 'event_id')::uuid;
select is((select home_score || '-' || away_score from public.matches where id = 'd3400000-0000-0000-0000-000000000002'), '2-0', 'an away own goal: 2-0');
insert into ev select 3, ((public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002', 'goal', 'b3400000-0000-0000-0000-000000000022', null, 20)) ->> 'event_id')::uuid;
select is((public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002', 'red_card', 'b3400000-0000-0000-0000-000000000021', null, 21)) ->> 'home_score', '2',
  'the result carries the live score');
select is((select home_score || '-' || away_score from public.matches where id = 'd3400000-0000-0000-0000-000000000002'), '2-1', 'an away goal; a red card doesn''t score: 2-1');
select throws_ok(
  $$ select public.update_event((select id from ev where n = 3), 'goal', 'b3400000-0000-0000-0000-000000000023') $$,
  '23514', null, 'an event can''t move to a player who is no longer on the sheet');
select is((public.update_event((select id from ev where n = 1), 'goal', 'b3400000-0000-0000-0000-000000000011', 'b3400000-0000-0000-0000-000000000012', 8)) ->> 'home_score', '2',
  'the scorer and assist can be swapped');
select is((public.update_event((select id from ev where n = 1), 'yellow_card', 'b3400000-0000-0000-0000-000000000011', null, 8)) ->> 'home_score', '1',
  'a goal turned into a card comes off the score');
select is((public.delete_event((select id from ev where n = 2))) ->> 'home_score', '0', 'deleting the own goal: 0-1');
select is((select count(*)::int from public.match_events where match_id = 'd3400000-0000-0000-0000-000000000002'), 3, 'three events remain');
select throws_ok(
  $$ select public.delete_event('00000000-0000-0000-0000-000000000000') $$,
  'P0002', null, 'an unknown event');
select throws_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002', array[1, 12]) $$,
  '23503', null, 'a player with events can''t be taken off the sheet mid-match');
select is((select count(*)::int from public.audit_log where action like 'event.%' and table_name = 'match_events' and 'd3400000-0000-0000-0000-000000000002' in (after->>'match_id', before->>'match_id')), 7,
  'creations, updates and the deletion are logged (4 + 2 + 1)');
reset role;

select * from finish();
rollback;
