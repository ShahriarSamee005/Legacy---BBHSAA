-- Fixture functions and team sheets (schema.md 6; appflow.md 7 step 5, 8b): create_match,
-- update_match, delete_match, cancel_match, save_team_sheet, copy_last_lineup.
begin;
select plan(48);

-- ---------------------------------------------------------------- setup (as postgres)
-- X: admin · P: plain player · K: owner of every team
-- T1: H1 GK #1, H2 FWD #9, H3 MID #14, H4 DEF (no number) · T2: A1 GK #1, A2 DEF #4, A3 MID #12 · T3: C1 MID #7
-- U (upcoming, 2 on the field, squad of 4): S1 league, group A (T1, T2); S2 knockout: SF1 T1 v T2 → Final home,
-- SF2 T3 v T1 → Final away. M0: a finished group match (T1 sheet H1, H2, H3). M1: scheduled group match.
-- D (draft): MD, a knockout match T1 v T2.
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
  ('b3400000-0000-0000-0000-000000000014', null, 'Home Back', 2008),
  ('b3400000-0000-0000-0000-000000000021', null, 'Away GK', 2005),
  ('b3400000-0000-0000-0000-000000000022', null, 'Away Back', 2006),
  ('b3400000-0000-0000-0000-000000000023', null, 'Away Mid', 2007),
  ('b3400000-0000-0000-0000-000000000031', null, 'Third Mid', 2009);
insert into public.football_profiles (person_id, position) values
  ('b3400000-0000-0000-0000-0000000000e0', 'MID'), ('b3400000-0000-0000-0000-0000000000b0', 'MID'),
  ('b3400000-0000-0000-0000-000000000020', 'MID'),
  ('b3400000-0000-0000-0000-000000000011', 'GK'), ('b3400000-0000-0000-0000-000000000012', 'FWD'),
  ('b3400000-0000-0000-0000-000000000013', 'MID'), ('b3400000-0000-0000-0000-000000000014', 'DEF'),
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
  ('c3400000-0000-0000-0000-000000000001', 'b3400000-0000-0000-0000-000000000014', null),
  ('c3400000-0000-0000-0000-000000000002', 'b3400000-0000-0000-0000-000000000021', 1),
  ('c3400000-0000-0000-0000-000000000002', 'b3400000-0000-0000-0000-000000000022', 4),
  ('c3400000-0000-0000-0000-000000000002', 'b3400000-0000-0000-0000-000000000023', 12),
  ('c3400000-0000-0000-0000-000000000003', 'b3400000-0000-0000-0000-000000000031', 7);
insert into public.tournaments (id, name, slug, season_year, status, players_on_field, squad_size) values
  ('e3400000-0000-0000-0000-000000000001', 'Alumni Cup', 'alumni-cup-34', 2026, 'upcoming', 2, 4),
  ('e3400000-0000-0000-0000-000000000002', 'Draft Cup', 'draft-cup-34', 2026, 'draft', 2, 4),
  ('e3400000-0000-0000-0000-000000000003', 'Done Cup', 'done-cup-34', 2025, 'completed', 2, 4);
insert into public.tournament_teams (tournament_id, team_id) values
  ('e3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001'),
  ('e3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002'),
  ('e3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000003'),
  ('e3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001'),
  ('e3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002'),
  ('e3400000-0000-0000-0000-000000000003', 'c3400000-0000-0000-0000-000000000001');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3400000-0000-0000-0000-000000000001', 'e3400000-0000-0000-0000-000000000001', 'Group stage', 'league', 1),
  ('f3400000-0000-0000-0000-000000000002', 'e3400000-0000-0000-0000-000000000001', 'Knockouts', 'knockout', 2),
  ('f3400000-0000-0000-0000-00000000000d', 'e3400000-0000-0000-0000-000000000002', 'Knockouts', 'knockout', 1),
  ('f3400000-0000-0000-0000-00000000000e', 'e3400000-0000-0000-0000-000000000003', 'Knockouts', 'knockout', 1);
insert into public.groups (id, stage_id, name) values
  ('f3400000-0000-0000-0000-00000000000a', 'f3400000-0000-0000-0000-000000000001', 'Group A');
insert into public.group_teams (group_id, team_id) values
  ('f3400000-0000-0000-0000-00000000000a', 'c3400000-0000-0000-0000-000000000001'),
  ('f3400000-0000-0000-0000-00000000000a', 'c3400000-0000-0000-0000-000000000002');
insert into public.matches (id, tournament_id, stage_id, group_id, round_no, round_label, home_team_id, away_team_id, next_match_id, next_match_side, status, finished_at) values
  ('d3400000-0000-0000-0000-000000000000', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-00000000000a', null, 'Matchday 1', 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', null, null, 'finished', now() - interval '1 day'),
  ('d3400000-0000-0000-0000-000000000001', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-00000000000a', null, 'Matchday 2', 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', null, null, 'scheduled', null),
  ('d3400000-0000-0000-0000-000000000003', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', null, 2, 'Final', null, null, null, null, 'scheduled', null),
  ('d3400000-0000-0000-0000-000000000002', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', null, 1, 'Semi-final 1', 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', 'd3400000-0000-0000-0000-000000000003', 'home', 'scheduled', null),
  ('d3400000-0000-0000-0000-000000000004', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', null, 1, 'Semi-final 2', 'c3400000-0000-0000-0000-000000000003', 'c3400000-0000-0000-0000-000000000001', 'd3400000-0000-0000-0000-000000000003', 'away', 'scheduled', null),
  ('d3400000-0000-0000-0000-00000000000d', 'e3400000-0000-0000-0000-000000000002', 'f3400000-0000-0000-0000-00000000000d', null, 1, 'Final', 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', null, null, 'scheduled', null);
insert into public.match_lineups (match_id, person_id, team_id, sheet_order, jersey_number, position, is_starter) values
  ('d3400000-0000-0000-0000-000000000000', 'b3400000-0000-0000-0000-000000000011', 'c3400000-0000-0000-0000-000000000001', 1, 1, 'GK', true),
  ('d3400000-0000-0000-0000-000000000000', 'b3400000-0000-0000-0000-000000000012', 'c3400000-0000-0000-0000-000000000001', 2, 9, 'FWD', true),
  ('d3400000-0000-0000-0000-000000000000', 'b3400000-0000-0000-0000-000000000013', 'c3400000-0000-0000-0000-000000000001', 3, 14, 'DEF', false);
delete from public.audit_log;

-- ---------------------------------------------------------------- P: a plain player
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3400000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok(
  $$ select public.create_match('e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', null, 'Extra', 1, null, null, null, null, null, null, null) $$,
  '42501', null, 'a player can''t create fixtures');
select throws_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9]) $$,
  '42501', null, 'a player can''t enter a team sheet');
select throws_ok(
  $$ select public.cancel_match('d3400000-0000-0000-0000-000000000001', 'rain, rain, rain') $$,
  '42501', null, 'a player can''t cancel a match');
reset role;

-- ---------------------------------------------------------------- X: admin — fixtures
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3400000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok(
  $$ select public.create_match('e3400000-0000-0000-0000-000000000003', 'f3400000-0000-0000-0000-00000000000e', null, 'Final', 1, null, null, null, null, null, null, null) $$,
  '22023', null, 'no new fixtures in a completed tournament');
select throws_ok(
  $$ select public.create_match('e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', null, 'Third place', null, null, null, null, null, null, null, null) $$,
  '23514', null, 'the fixture rules apply (a knockout match needs a round number)');
select lives_ok(
  $$ select public.create_match('e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', null, '  Third place  ', 2, 3, 'c3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000003', '2026-12-21 10:00+06', '  Pitch 2 ', null, null) $$,
  'an admin creates a fixture');
select is((select round_label || '|' || venue || '|' || status from public.matches where round_label = 'Third place'),
  'Third place|Pitch 2|scheduled', 'the fixture is trimmed and scheduled');
select throws_ok(
  $$ select public.update_match('d3400000-0000-0000-0000-000000000000', 'f3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-00000000000a', 'Matchday 1', null, null, 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', null, null, null, null) $$,
  '22023', null, 'a finished match can''t be edited');
-- a sheet saved for T1 on M1 goes when T1 is replaced
select lives_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9]) $$,
  'T1''s sheet for M1 is saved');
select lives_ok(
  $$ select public.update_match('d3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-00000000000a', 'Matchday 2', null, 2, 'c3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', '2026-12-20 16:00+06', 'School ground', null, null) $$,
  'the admin swaps home and away');
select is((select count(*)::int from public.match_lineups where match_id = 'd3400000-0000-0000-0000-000000000001'), 2, 'T1 is still playing, so its sheet stays');
select throws_ok(
  $$ select public.update_match('d3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-00000000000a', 'Matchday 2', null, 2, 'c3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000003', null, null, null, null) $$,
  '23514', null, 'a group match can''t take a team from outside the group');
select lives_ok(
  $$ select public.update_match('d3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-00000000000a', 'Matchday 2', null, 2, 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', '2026-12-20 16:00+06', null, null, null) $$,
  'and puts T1 v T2 back');
-- in the semi-final, T1's sheet goes when T3 takes its place
select lives_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', array[1, 9]) $$,
  'T1''s sheet for SF1 is saved');
select lives_ok(
  $$ select public.update_match('d3400000-0000-0000-0000-000000000002', 'f3400000-0000-0000-0000-000000000002', null, 'Semi-final 1', 1, null, 'c3400000-0000-0000-0000-000000000003', 'c3400000-0000-0000-0000-000000000002', null, null, 'd3400000-0000-0000-0000-000000000003', 'home') $$,
  'then T3 replaces T1');
select is((select count(*)::int from public.match_lineups where match_id = 'd3400000-0000-0000-0000-000000000002'), 0, 'the replaced team''s sheet is gone');
select is((select count(*)::int from public.match_team_sheets where match_id = 'd3400000-0000-0000-0000-000000000002'), 0, 'and its sheet record');
select lives_ok(
  $$ select public.update_match('d3400000-0000-0000-0000-000000000002', 'f3400000-0000-0000-0000-000000000002', null, 'Semi-final 1', 1, null, 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002', null, null, 'd3400000-0000-0000-0000-000000000003', 'home') $$,
  'and T1 v T2 is restored');
select throws_ok(
  $$ select public.delete_match('d3400000-0000-0000-0000-000000000003') $$,
  '23503', null, 'the final can''t be deleted while the semi-finals feed it');
select throws_ok(
  $$ select public.delete_match('d3400000-0000-0000-0000-000000000000') $$,
  '22023', null, 'a finished match can''t be deleted');
select lives_ok(
  $$ select public.delete_match((select id from public.matches where round_label = 'Third place')) $$,
  'a scheduled fixture is deleted');
select throws_ok(
  $$ select public.cancel_match('d3400000-0000-0000-0000-000000000001', 'no') $$,
  '22023', null, 'cancelling needs a reason');
select throws_ok(
  $$ select public.cancel_match('d3400000-0000-0000-0000-000000000000', 'Rained off') $$,
  '22023', null, 'only a scheduled match can be cancelled');
select is((public.cancel_match('d3400000-0000-0000-0000-000000000004', 'Third FC withdrew')) ->> 'status', 'cancelled', 'SF2 is cancelled');
select is((select reason from public.audit_log where action = 'match.cancelled' and row_id = 'd3400000-0000-0000-0000-000000000004'),
  'Third FC withdrew', 'with the reason in the log');
select lives_ok(
  $$ select public.delete_match('d3400000-0000-0000-0000-000000000004') $$,
  'a cancelled match can be deleted');

-- ---------------------------------------------------------------- X: admin — team sheets
select throws_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9, 23]) $$,
  'P0002', null, 'an unknown jersey number is refused (quick add first)');
select throws_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9, 9]) $$,
  '22023', null, 'a number appears once');
select throws_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9, 14, 100]) $$,
  '22023', null, 'numbers are 0–99');
select throws_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[]::integer[]) $$,
  '22023', null, 'an empty sheet is refused');
select throws_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9], array['GK']::public.football_position[]) $$,
  '22023', null, 'positions must match the numbers one to one');
select throws_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000003', array[7]) $$,
  '22023', null, 'the team must be playing the match');
select throws_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000000', 'c3400000-0000-0000-0000-000000000001', array[1, 9]) $$,
  '22023', null, 'no sheet for a finished match');
select throws_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9, 14], null, 'wrong/path.jpg') $$,
  '22023', null, 'the sheet photo path must be {match_id}/{team_id}.jpg');
select throws_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9, 14], null, 'd3400000-0000-0000-0000-000000000001/c3400000-0000-0000-0000-000000000001.jpg') $$,
  '22023', null, 'and the photo must have been uploaded');
select results_eq(
  $$ select x->>'jersey_number', x->>'position', (x->>'is_starter')::boolean
     from jsonb_array_elements((public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9, 14])) -> 'players') x $$,
  $$ values ('1', 'GK', true), ('9', 'FWD', true), ('14', 'MID', false) $$,
  'the sheet is saved in order: the first 2 are starters, positions from the profiles');
select is((select entered_by from public.match_team_sheets where match_id = 'd3400000-0000-0000-0000-000000000001' and team_id = 'c3400000-0000-0000-0000-000000000001'),
  'a3400000-0000-0000-0000-0000000000e0', 'the sheet records who entered it');
select results_eq(
  $$ select x->>'jersey_number', x->>'position'
     from jsonb_array_elements((public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[9, 1, 14], array[null, null, 'DEF']::public.football_position[])) -> 'players') x $$,
  $$ values ('9', 'FWD'), ('1', 'GK'), ('14', 'DEF') $$,
  'saving again reorders the sheet and applies a per-match position');
select is((select count(*)::int from public.match_lineups where match_id = 'd3400000-0000-0000-0000-000000000001'), 3, 'no duplicate rows after a re-save');
select lives_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9]) $$,
  'a shorter sheet drops the missing player');
select is((select count(*)::int from public.match_lineups where match_id = 'd3400000-0000-0000-0000-000000000001'), 2, 'two players remain');
reset role;
insert into storage.objects (bucket_id, name) values ('team-sheets', 'd3400000-0000-0000-0000-000000000001/c3400000-0000-0000-0000-000000000001.jpg');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3400000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9, 14], null, 'd3400000-0000-0000-0000-000000000001/c3400000-0000-0000-0000-000000000001.jpg') $$,
  'with the photo uploaded, the sheet saves with it');
select lives_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001', array[1, 9, 14]) $$,
  'a later save without a photo');
select is((select photo_path from public.match_team_sheets where match_id = 'd3400000-0000-0000-0000-000000000001' and team_id = 'c3400000-0000-0000-0000-000000000001'),
  'd3400000-0000-0000-0000-000000000001/c3400000-0000-0000-0000-000000000001.jpg', 'keeps the photo');
select is((select count(*)::int from public.audit_log where action = 'lineup.save'), 7, 'every sheet save is logged');

-- ---------------------------------------------------------------- X: admin — same as last match
select throws_ok(
  $$ select public.copy_last_lineup('d3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002') $$,
  'P0002', null, 'T2 has no previous sheet to copy');
reset role;
-- H3 has left T1 since M0; H2 now wears 10
update public.team_members set left_at = now(), end_reason = 'left' where person_id = 'b3400000-0000-0000-0000-000000000013';
update public.team_members set jersey_number = 10 where person_id = 'b3400000-0000-0000-0000-000000000012';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3400000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select results_eq(
  $$ with r as (select public.copy_last_lineup('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001') as j)
     select (j->>'copied_from')::uuid, jsonb_array_length(j->'players'), j->'skipped'->0->>'full_name',
            j->'players'->1->>'jersey_number', j->'players'->1->>'position'
     from r $$,
  $$ values ('d3400000-0000-0000-0000-000000000000'::uuid, 2, 'Home Mid', '10', 'FWD') $$,
  'the last sheet is copied: the leaver is skipped, the current number is used, the positions kept');
select is((select count(*)::int from public.match_lineups where match_id = 'd3400000-0000-0000-0000-000000000002' and team_id = 'c3400000-0000-0000-0000-000000000001'), 2,
  'the copied sheet is saved on the semi-final');
reset role;

select * from finish();
rollback;
