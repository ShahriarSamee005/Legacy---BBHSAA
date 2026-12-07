-- Match schema (schema.md 4.4, 4.6): fixture consistency, lineup and event references, the score
-- cache, full-time entry rules, cascades and the audit triggers.
-- Everything here runs as postgres (the rules must hold whoever writes).
begin;
select plan(67);

-- ---------------------------------------------------------------- setup
-- X: admin · K: owner of every team · T1, T2, T3 active and entered · T5 active, not entered
-- U: upcoming tournament; S1 league (group A: T1, T2; T3 entered but ungrouped); S2 knockout
-- W: another tournament with its own league stage and group
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a3200000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x32@example.com', '{}', '{}', now(), now()),
  ('a3200000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k32@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a3200000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b3200000-0000-0000-0000-0000000000e0', 'a3200000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b3200000-0000-0000-0000-000000000020', 'a3200000-0000-0000-0000-000000000020', 'Owner K', 2001),
  ('b3200000-0000-0000-0000-000000000011', null, 'Home GK', 2005),
  ('b3200000-0000-0000-0000-000000000012', null, 'Home Striker', 2006),
  ('b3200000-0000-0000-0000-000000000013', null, 'Home Sub', 2007),
  ('b3200000-0000-0000-0000-000000000021', null, 'Away GK', 2005),
  ('b3200000-0000-0000-0000-000000000022', null, 'Away Defender', 2006),
  ('b3200000-0000-0000-0000-000000000023', null, 'Away Sub', 2007);
insert into public.football_profiles (person_id, position) values
  ('b3200000-0000-0000-0000-000000000011', 'GK'), ('b3200000-0000-0000-0000-000000000012', 'FWD'),
  ('b3200000-0000-0000-0000-000000000013', 'MID'), ('b3200000-0000-0000-0000-000000000021', 'GK'),
  ('b3200000-0000-0000-0000-000000000022', 'DEF'), ('b3200000-0000-0000-0000-000000000023', 'MID');
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c3200000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b3200000-0000-0000-0000-000000000020'),
  ('c3200000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b3200000-0000-0000-0000-000000000020'),
  ('c3200000-0000-0000-0000-000000000003', 'Third FC', 'THFC', 'active', 'b3200000-0000-0000-0000-000000000020'),
  ('c3200000-0000-0000-0000-000000000005', 'Outsiders FC', 'OUT', 'active', 'b3200000-0000-0000-0000-000000000020');
insert into public.tournaments (id, name, slug, season_year, status) values
  ('e3200000-0000-0000-0000-000000000001', 'Alumni Cup', 'alumni-cup-32', 2026, 'upcoming'),
  ('e3200000-0000-0000-0000-000000000002', 'Other Cup', 'other-cup-32', 2026, 'draft');
insert into public.tournament_teams (tournament_id, team_id) values
  ('e3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000001'),
  ('e3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000002'),
  ('e3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000003'),
  ('e3200000-0000-0000-0000-000000000002', 'c3200000-0000-0000-0000-000000000001');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3200000-0000-0000-0000-000000000001', 'e3200000-0000-0000-0000-000000000001', 'Group stage', 'league', 1),
  ('f3200000-0000-0000-0000-000000000002', 'e3200000-0000-0000-0000-000000000001', 'Knockouts', 'knockout', 2),
  ('f3200000-0000-0000-0000-000000000009', 'e3200000-0000-0000-0000-000000000002', 'League', 'league', 1);
insert into public.groups (id, stage_id, name) values
  ('f3200000-0000-0000-0000-00000000000a', 'f3200000-0000-0000-0000-000000000001', 'Group A'),
  ('f3200000-0000-0000-0000-00000000000f', 'f3200000-0000-0000-0000-000000000009', 'Group W');
insert into public.group_teams (group_id, team_id) values
  ('f3200000-0000-0000-0000-00000000000a', 'c3200000-0000-0000-0000-000000000001'),
  ('f3200000-0000-0000-0000-00000000000a', 'c3200000-0000-0000-0000-000000000002'),
  ('f3200000-0000-0000-0000-00000000000f', 'c3200000-0000-0000-0000-000000000001');
delete from public.audit_log;

-- ---------------------------------------------------------------- enums
select enum_has_labels('public', 'match_status', array['scheduled', 'live', 'finished', 'cancelled'], 'match_status labels');
select enum_has_labels('public', 'match_side', array['home', 'away'], 'match_side labels');
select enum_has_labels('public', 'football_event', array['goal', 'own_goal', 'yellow_card', 'red_card'], 'football_event labels');
select enum_has_labels('public', 'match_award_type', array['motm', 'best_defender'], 'match_award_type labels');

-- ---------------------------------------------------------------- fixtures: league matches
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, group_id, home_team_id, away_team_id)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000009', 'f3200000-0000-0000-0000-00000000000f', 'c3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000002') $$,
  '23514', null, 'the stage must belong to the tournament');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, home_team_id, away_team_id)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000002') $$,
  '23514', null, 'a league match needs a group');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, group_id, home_team_id, away_team_id)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-00000000000f', 'c3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000002') $$,
  '23514', null, 'the group must belong to the stage');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, group_id, home_team_id, away_team_id)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-00000000000a', 'c3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000003') $$,
  '23514', null, 'both teams must be in the group (T3 is entered but not grouped)');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, group_id, home_team_id, away_team_id)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-00000000000a', 'c3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000001') $$,
  '23514', null, 'a team can''t play itself');
select lives_ok(
  $$ insert into public.matches (id, tournament_id, stage_id, group_id, home_team_id, away_team_id, round_label, venue, kickoff_at, created_at, updated_at)
     values ('d3200000-0000-0000-0000-000000000001', 'e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-00000000000a', 'c3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000002', 'Matchday 1', 'School ground', '2026-12-20 15:00+06', now() - interval '1 day', now() - interval '1 day') $$,
  'a group match between two grouped teams is created');
select is((select status::text from public.matches where id = 'd3200000-0000-0000-0000-000000000001'), 'scheduled', 'a new match is scheduled');
select is((select home_score || '-' || away_score from public.matches where id = 'd3200000-0000-0000-0000-000000000001'), '0-0', 'and starts 0-0');

-- ---------------------------------------------------------------- fixtures: knockout matches
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, group_id, round_no)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000002', 'f3200000-0000-0000-0000-00000000000a', 1) $$,
  '23514', null, 'a knockout match has no group');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000002') $$,
  '23514', null, 'a knockout match needs a round number');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, round_no, home_team_id)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000002', 1, 'c3200000-0000-0000-0000-000000000005') $$,
  '23514', null, 'a knockout team must be entered in the tournament');
select lives_ok(
  $$ insert into public.matches (id, tournament_id, stage_id, round_no, round_label)
     values ('d3200000-0000-0000-0000-000000000003', 'e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000002', 2, 'Final') $$,
  'a final with both teams TBD is created');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, round_no, next_match_id)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000002', 1, 'd3200000-0000-0000-0000-000000000003') $$,
  '23514', null, 'a next match needs a side (and the other way round)');
select throws_ok(
  $$ update public.matches set next_match_id = 'd3200000-0000-0000-0000-000000000003', next_match_side = 'home' where id = 'd3200000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a league match can''t link to a next match');
select throws_ok(
  $$ insert into public.matches (id, tournament_id, stage_id, round_no, next_match_id, next_match_side)
     values ('d3200000-0000-0000-0000-000000000004', 'e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000002', 1, 'd3200000-0000-0000-0000-000000000004', 'home') $$,
  '23514', null, 'a match can''t be its own next match');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, round_no, next_match_id, next_match_side)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000002', 2, 'd3200000-0000-0000-0000-000000000003', 'home') $$,
  '23514', null, 'the next match must be in a later round');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, round_no, next_match_id, next_match_side)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000002', 1, 'd3200000-0000-0000-0000-000000000001', 'home') $$,
  '23514', null, 'the next match must be a knockout match');
select lives_ok(
  $$ insert into public.matches (id, tournament_id, stage_id, round_no, round_label, home_team_id, away_team_id, next_match_id, next_match_side)
     values ('d3200000-0000-0000-0000-000000000002', 'e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000002', 1, 'Semi-final 1', 'c3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000003', 'd3200000-0000-0000-0000-000000000003', 'home') $$,
  'a semi-final sends its winner to the final''s home side');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, round_no, round_label, next_match_id, next_match_side)
     values ('e3200000-0000-0000-0000-000000000001', 'f3200000-0000-0000-0000-000000000002', 1, 'Semi-final 2', 'd3200000-0000-0000-0000-000000000003', 'home') $$,
  '23505', null, 'two matches can''t feed the same side of the final');
select throws_ok(
  $$ update public.matches set winner_team_id = 'c3200000-0000-0000-0000-000000000002' where id = 'd3200000-0000-0000-0000-000000000002' $$,
  '23514', null, 'the winner must be one of the two teams');
select throws_ok(
  $$ update public.matches set home_pens = 4 where id = 'd3200000-0000-0000-0000-000000000002' $$,
  '23514', null, 'penalties are entered for both sides or neither');
update public.matches set venue = 'Main pitch' where id = 'd3200000-0000-0000-0000-000000000001';
select ok((select updated_at > created_at from public.matches where id = 'd3200000-0000-0000-0000-000000000001'), 'updated_at moves on update');

-- ---------------------------------------------------------------- team sheets and lineups
select throws_ok(
  $$ insert into public.match_team_sheets (match_id, team_id) values ('d3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000003') $$,
  '23514', null, 'a sheet belongs to one of the match''s teams');
select lives_ok(
  $$ insert into public.match_team_sheets (match_id, team_id, photo_path) values ('d3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000001', 'd3200000-0000-0000-0000-000000000001/c3200000-0000-0000-0000-000000000001.jpg') $$,
  'the home sheet is saved');
select throws_ok(
  $$ insert into public.match_lineups (match_id, person_id, team_id, sheet_order, position, is_starter)
     values ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000011', 'c3200000-0000-0000-0000-000000000003', 1, 'GK', true) $$,
  '23514', null, 'a lineup row belongs to one of the match''s teams');
insert into public.match_lineups (match_id, person_id, team_id, sheet_order, jersey_number, position, is_starter) values
  ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000011', 'c3200000-0000-0000-0000-000000000001', 1, 1, 'GK', true),
  ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000012', 'c3200000-0000-0000-0000-000000000001', 2, 9, 'FWD', true),
  ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000013', 'c3200000-0000-0000-0000-000000000001', 3, 14, 'MID', false),
  ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000021', 'c3200000-0000-0000-0000-000000000002', 1, 1, 'GK', true),
  ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000022', 'c3200000-0000-0000-0000-000000000002', 2, 4, 'DEF', true),
  ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000023', 'c3200000-0000-0000-0000-000000000002', 3, 12, 'MID', false);
select throws_ok(
  $$ insert into public.match_lineups (match_id, person_id, team_id, sheet_order, position, is_starter)
     values ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000020', 'c3200000-0000-0000-0000-000000000001', 1, 'MID', true) $$,
  '23505', null, 'one player per sheet line');
select throws_ok(
  $$ insert into public.match_lineups (match_id, person_id, team_id, sheet_order, position, is_starter, appeared)
     values ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000020', 'c3200000-0000-0000-0000-000000000001', 4, 'MID', true, false) $$,
  '23514', null, 'a starter always appears');

-- ---------------------------------------------------------------- events and the score cache
select throws_ok(
  $$ insert into public.match_events (match_id, team_id, type, person_id)
     values ('d3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000001', 'goal', 'b3200000-0000-0000-0000-000000000021') $$,
  '23514', null, 'the scorer must be on that team''s sheet (the away GK isn''t on the home sheet)');
select throws_ok(
  $$ insert into public.match_events (match_id, team_id, type, person_id, assist_person_id)
     values ('d3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000001', 'goal', 'b3200000-0000-0000-0000-000000000012', 'b3200000-0000-0000-0000-000000000022') $$,
  '23514', null, 'the assist must come from the same sheet');
select throws_ok(
  $$ insert into public.match_events (match_id, team_id, type, person_id, assist_person_id)
     values ('d3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000001', 'goal', 'b3200000-0000-0000-0000-000000000012', 'b3200000-0000-0000-0000-000000000012') $$,
  '23514', null, 'a player can''t assist his own goal');
select throws_ok(
  $$ insert into public.match_events (match_id, team_id, type, person_id, assist_person_id)
     values ('d3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000001', 'yellow_card', 'b3200000-0000-0000-0000-000000000012', 'b3200000-0000-0000-0000-000000000011') $$,
  '23514', null, 'only goals have assists');
select throws_ok(
  $$ insert into public.match_events (match_id, team_id, type, person_id, minute)
     values ('d3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000001', 'goal', 'b3200000-0000-0000-0000-000000000012', 300) $$,
  '23514', null, 'the minute is 0–200 or null');
insert into public.match_events (id, match_id, team_id, type, person_id, assist_person_id, minute) values
  ('e3210000-0000-0000-0000-000000000001', 'd3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000001', 'goal', 'b3200000-0000-0000-0000-000000000012', 'b3200000-0000-0000-0000-000000000011', 5);
select is((select home_score || '-' || away_score from public.matches where id = 'd3200000-0000-0000-0000-000000000001'), '1-0', 'a home goal: 1-0');
insert into public.match_events (id, match_id, team_id, type, person_id, minute) values
  ('e3210000-0000-0000-0000-000000000002', 'd3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000002', 'own_goal', 'b3200000-0000-0000-0000-000000000022', 12);
select is((select home_score || '-' || away_score from public.matches where id = 'd3200000-0000-0000-0000-000000000001'), '2-0', 'an away own goal counts for the home team: 2-0');
insert into public.match_events (id, match_id, team_id, type, person_id, minute) values
  ('e3210000-0000-0000-0000-000000000003', 'd3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000001', 'own_goal', 'b3200000-0000-0000-0000-000000000011', 20),
  ('e3210000-0000-0000-0000-000000000004', 'd3200000-0000-0000-0000-000000000001', 'c3200000-0000-0000-0000-000000000002', 'yellow_card', 'b3200000-0000-0000-0000-000000000023', 22);
select is((select home_score || '-' || away_score from public.matches where id = 'd3200000-0000-0000-0000-000000000001'), '2-1', 'a home own goal counts for the away team; cards don''t score: 2-1');
update public.match_events set type = 'yellow_card', assist_person_id = null where id = 'e3210000-0000-0000-0000-000000000001';
select is((select home_score || '-' || away_score from public.matches where id = 'd3200000-0000-0000-0000-000000000001'), '1-1', 'changing a goal into a card recounts: 1-1');
delete from public.match_events where id = 'e3210000-0000-0000-0000-000000000002';
select is((select home_score || '-' || away_score from public.matches where id = 'd3200000-0000-0000-0000-000000000001'), '0-1', 'deleting an own goal recounts: 0-1');

-- ---------------------------------------------------------------- who played, full-time entries
select throws_ok(
  $$ update public.match_lineups set appeared = false where match_id = 'd3200000-0000-0000-0000-000000000001' and person_id = 'b3200000-0000-0000-0000-000000000023' $$,
  '23514', null, 'a sub with a card played');
select lives_ok(
  $$ update public.match_lineups set appeared = false where match_id = 'd3200000-0000-0000-0000-000000000001' and person_id = 'b3200000-0000-0000-0000-000000000013' $$,
  'a sub without events can be marked as not having played');
select throws_ok(
  $$ update public.match_lineups set appeared = false where match_id = 'd3200000-0000-0000-0000-000000000001' and person_id = 'b3200000-0000-0000-0000-000000000011' $$,
  '23514', null, 'a starter can''t be marked as not having played');
select throws_ok(
  $$ delete from public.match_lineups where match_id = 'd3200000-0000-0000-0000-000000000001' and person_id = 'b3200000-0000-0000-0000-000000000011' $$,
  '23503', null, 'a player with events stays on the sheet');
select throws_ok(
  $$ insert into public.match_player_stats (match_id, person_id, saves) values ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000020', 3) $$,
  '23514', null, 'full-time entries are for players on a sheet');
select lives_ok(
  $$ insert into public.match_player_stats (match_id, person_id, saves) values ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000021', 3) $$,
  'saves for the away GK');
select throws_ok(
  $$ insert into public.match_player_stats (match_id, person_id, saves) values ('d3200000-0000-0000-0000-000000000001', 'b3200000-0000-0000-0000-000000000011', -1) $$,
  '23514', null, 'saves can''t be negative');
select throws_ok(
  $$ insert into public.match_awards (match_id, type, person_id) values ('d3200000-0000-0000-0000-000000000001', 'motm', 'b3200000-0000-0000-0000-000000000013') $$,
  '23514', null, 'an award goes to a player who appeared');
select lives_ok(
  $$ insert into public.match_awards (match_id, type, person_id) values ('d3200000-0000-0000-0000-000000000001', 'motm', 'b3200000-0000-0000-0000-000000000022') $$,
  'Man of the Match');
select throws_ok(
  $$ insert into public.match_awards (match_id, type, person_id) values ('d3200000-0000-0000-0000-000000000001', 'motm', 'b3200000-0000-0000-0000-000000000012') $$,
  '23505', null, 'one Man of the Match per match');
select throws_ok(
  $$ update public.match_lineups set appeared = true where match_id = 'd3200000-0000-0000-0000-000000000001' and person_id = 'b3200000-0000-0000-0000-000000000013';
     update public.match_lineups set appeared = false where match_id = 'd3200000-0000-0000-0000-000000000001' and person_id = 'b3200000-0000-0000-0000-000000000022' $$,
  '23514', null, 'an award winner can''t be marked as not having played');

-- ---------------------------------------------------------------- tournament awards
select throws_ok(
  $$ insert into public.tournament_awards (tournament_id, award, person_id) values ('e3200000-0000-0000-0000-000000000001', 'best_player', 'b3200000-0000-0000-0000-000000000022') $$,
  '23514', null, 'no tournament award before a finished match');
update public.matches set status = 'finished' where id = 'd3200000-0000-0000-0000-000000000001';
select lives_ok(
  $$ insert into public.tournament_awards (tournament_id, award, person_id) values ('e3200000-0000-0000-0000-000000000001', 'best_player', 'b3200000-0000-0000-0000-000000000022') $$,
  'an award for a player who appeared in a finished match');
select throws_ok(
  $$ insert into public.tournament_awards (tournament_id, award, person_id) values ('e3200000-0000-0000-0000-000000000001', 'Best Player', 'b3200000-0000-0000-0000-000000000022') $$,
  '23514', null, 'award keys are snake_case');

-- ---------------------------------------------------------------- audit log
select is((select count(*)::int from public.audit_log where action = 'match.scheduled' and table_name = 'matches'), 3, 'every fixture is logged');
select is((select count(*)::int from public.audit_log where action = 'match.update' and row_id = 'd3200000-0000-0000-0000-000000000001'), 1, 'the venue change is logged');
select is((select count(*)::int from public.audit_log where action = 'match.finished' and row_id = 'd3200000-0000-0000-0000-000000000001'), 1, 'the status change is logged');
select is((select count(*)::int from public.audit_log where action = 'event.create'), 4, 'every event is logged');
select is((select count(*)::int from public.audit_log where action in ('event.update', 'event.delete')), 2, 'and every change or deletion of one');

-- ---------------------------------------------------------------- cascades
select throws_ok(
  $$ delete from public.tournaments where id = 'e3200000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a published tournament with matches can''t be deleted (only drafts, since 3.3)');
select throws_ok(
  $$ delete from public.stages where id = 'f3200000-0000-0000-0000-000000000001' $$,
  '23503', null, 'nor a stage with matches');
delete from public.match_events where match_id = 'd3200000-0000-0000-0000-000000000001';
delete from public.matches where id = 'd3200000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.match_lineups where match_id = 'd3200000-0000-0000-0000-000000000001'), 0, 'deleting a match removes its lineups');
select is((select count(*)::int from public.match_player_stats where match_id = 'd3200000-0000-0000-0000-000000000001'), 0, 'its full-time entries');
select is((select count(*)::int from public.match_awards where match_id = 'd3200000-0000-0000-0000-000000000001'), 0, 'its awards');
select is((select count(*)::int from public.match_team_sheets where match_id = 'd3200000-0000-0000-0000-000000000001'), 0, 'and its sheets');
select is((select count(*)::int from public.audit_log where action = 'match.delete'), 1, 'the deletion is logged');

select * from finish();
rollback;
