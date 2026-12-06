-- Tournament schema (schema.md 4.3): constraints, defaults, the entry rules (active team, same
-- sport), groups only on league stages, one group per team per stage, and cascades.
-- Everything here runs as postgres (the rules must hold whoever writes).
begin;
select plan(42);

-- ---------------------------------------------------------------- setup
-- X: admin · K: owner of every team · T1, T2 active · T3 pending · T4 archived · T5 active cricket
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a3000000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x3@example.com', '{}', '{}', now(), now()),
  ('a3000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k3@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a3000000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b3000000-0000-0000-0000-0000000000e0', 'a3000000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b3000000-0000-0000-0000-000000000020', 'a3000000-0000-0000-0000-000000000020', 'Owner K', 2001);
insert into public.teams (id, name, short_name, status, owner_person_id, sport) values
  ('c3000000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b3000000-0000-0000-0000-000000000020', 'football'),
  ('c3000000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b3000000-0000-0000-0000-000000000020', 'football'),
  ('c3000000-0000-0000-0000-000000000003', 'Pending FC', 'PFC', 'pending', 'b3000000-0000-0000-0000-000000000020', 'football'),
  ('c3000000-0000-0000-0000-000000000004', 'Archived FC', 'AFC', 'archived', 'b3000000-0000-0000-0000-000000000020', 'football'),
  ('c3000000-0000-0000-0000-000000000005', 'Cricket CC', 'CCC', 'active', 'b3000000-0000-0000-0000-000000000020', 'cricket');
-- D: a draft tournament made "yesterday", so updated_at can be seen to move
insert into public.tournaments (id, name, slug, season_year, created_by, created_at, updated_at) values
  ('e3000000-0000-0000-0000-000000000001', 'Alumni Cup', 'alumni-cup-2026', 2026, 'a3000000-0000-0000-0000-0000000000e0', now() - interval '1 day', now() - interval '1 day'),
  ('e3000000-0000-0000-0000-000000000002', 'Winter Sixes', 'winter-sixes-2026', 2026, 'a3000000-0000-0000-0000-0000000000e0', now() - interval '1 day', now() - interval '1 day');

-- ---------------------------------------------------------------- enums
select enum_has_labels('public', 'tournament_status', array['draft', 'upcoming', 'live', 'completed'], 'tournament_status labels');
select enum_has_labels('public', 'stage_type', array['league', 'knockout'], 'stage_type labels');

-- ---------------------------------------------------------------- tournaments constraints and defaults
select is((select status::text from public.tournaments where id = 'e3000000-0000-0000-0000-000000000001'), 'draft', 'a new tournament is a draft');
select is((select players_on_field || '/' || squad_size || '/' || match_minutes from public.tournaments where id = 'e3000000-0000-0000-0000-000000000001'),
  '6/10/30', 'default settings: 6 on the field, squad of 10, 30 minutes');
select is((select points_win || '/' || points_draw || '/' || points_loss from public.tournaments where id = 'e3000000-0000-0000-0000-000000000001'),
  '3/1/0', 'default points: 3/1/0');
select is((select tiebreakers from public.tournaments where id = 'e3000000-0000-0000-0000-000000000001'),
  '["points","goal_diff","goals_for","head_to_head"]'::jsonb, 'default tiebreaker order');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year) values ('Bad Slug', 'Alumni Cup', 2026) $$,
  '23514', null, 'a slug is lower-case letters, digits and hyphens');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year) values ('Bad Slug', '-alumni-', 2026) $$,
  '23514', null, 'a slug can''t start or end with a hyphen');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year) values ('Same Slug', 'alumni-cup-2026', 2026) $$,
  '23505', null, 'slugs are unique');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year) values (' Padded ', 'padded', 2026) $$,
  '23514', null, 'a name is trimmed');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year) values ('Old', 'old', 1800) $$,
  '23514', null, 'the season year must be sensible');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year, start_date, end_date) values ('Dates', 'dates', 2026, '2026-03-10', '2026-03-01') $$,
  '23514', null, 'the end date can''t be before the start date');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year, players_on_field, squad_size) values ('Squad', 'squad', 2026, 11, 10) $$,
  '23514', null, 'players on the field can''t exceed the squad size');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year, points_win) values ('Points', 'points', 2026, -1) $$,
  '23514', null, 'points can''t be negative');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year, tiebreakers) values ('Ties', 'ties', 2026, '{"a": 1}') $$,
  '23514', null, 'tiebreakers is a JSON array');
select lives_ok(
  $$ insert into public.tournaments (name, slug, season_year, start_date, end_date) values ('One Day', 'one-day', 2026, '2026-03-01', '2026-03-01') $$,
  'a one-day tournament starts and ends on the same date');
update public.tournaments set name = 'Alumni Cup 2026' where id = 'e3000000-0000-0000-0000-000000000001';
select ok((select updated_at > created_at from public.tournaments where id = 'e3000000-0000-0000-0000-000000000001'),
  'updated_at moves on update');

-- ---------------------------------------------------------------- tournament_teams: who may enter
select throws_ok(
  $$ insert into public.tournament_teams (tournament_id, team_id) values ('e3000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000003') $$,
  '23514', null, 'a pending team can''t enter a tournament');
select throws_ok(
  $$ insert into public.tournament_teams (tournament_id, team_id) values ('e3000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000004') $$,
  '23514', null, 'an archived team can''t enter a tournament');
select throws_ok(
  $$ insert into public.tournament_teams (tournament_id, team_id) values ('e3000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000005') $$,
  '23514', null, 'a cricket team can''t enter a football tournament');
select lives_ok(
  $$ insert into public.tournament_teams (tournament_id, team_id) values ('e3000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000001') $$,
  'an active football team enters');
select throws_ok(
  $$ insert into public.tournament_teams (tournament_id, team_id) values ('e3000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000001') $$,
  '23505', null, 'a team enters once');
select throws_ok(
  $$ update public.tournaments set sport = 'cricket' where id = 'e3000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'the sport can''t change once teams have entered');
select lives_ok(
  $$ update public.tournaments set sport = 'cricket' where id = 'e3000000-0000-0000-0000-000000000002' $$,
  'but a tournament with no teams can change sport');

-- ---------------------------------------------------------------- stages
select throws_ok(
  $$ insert into public.stages (tournament_id, name, type, order_no) values ('e3000000-0000-0000-0000-000000000001', 'Zero', 'league', 0) $$,
  '23514', null, 'stage order starts at 1');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3000000-0000-0000-0000-000000000001', 'e3000000-0000-0000-0000-000000000001', 'Group stage', 'league', 1),
  ('f3000000-0000-0000-0000-000000000002', 'e3000000-0000-0000-0000-000000000001', 'Knockouts', 'knockout', 2);
select throws_ok(
  $$ insert into public.stages (tournament_id, name, type, order_no) values ('e3000000-0000-0000-0000-000000000001', 'Again', 'knockout', 2) $$,
  '23505', null, 'stage order is unique within a tournament');
select lives_ok(
  $$ insert into public.stages (tournament_id, name, type, order_no) values ('e3000000-0000-0000-0000-000000000002', 'League', 'league', 1) $$,
  'another tournament can use the same order number');

-- ---------------------------------------------------------------- groups
select throws_ok(
  $$ insert into public.groups (stage_id, name) values ('f3000000-0000-0000-0000-000000000002', 'Group A') $$,
  '23514', null, 'a knockout stage has no groups');
insert into public.groups (id, stage_id, name) values
  ('f3000000-0000-0000-0000-00000000000a', 'f3000000-0000-0000-0000-000000000001', 'Group A'),
  ('f3000000-0000-0000-0000-00000000000b', 'f3000000-0000-0000-0000-000000000001', 'Group B');
select throws_ok(
  $$ insert into public.groups (stage_id, name) values ('f3000000-0000-0000-0000-000000000001', 'group a') $$,
  '23505', null, 'group names are unique within a stage, ignoring case');
select throws_ok(
  $$ update public.stages set type = 'knockout' where id = 'f3000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a stage with groups stays a league stage');
select lives_ok(
  $$ update public.stages set type = 'league' where id = 'f3000000-0000-0000-0000-000000000002' $$,
  'a knockout stage can become a league stage');
update public.stages set type = 'knockout' where id = 'f3000000-0000-0000-0000-000000000002';

-- ---------------------------------------------------------------- group_teams
select throws_ok(
  $$ insert into public.group_teams (group_id, team_id) values ('f3000000-0000-0000-0000-00000000000a', 'c3000000-0000-0000-0000-000000000002') $$,
  '23514', null, 'a team must enter the tournament before joining a group');
select lives_ok(
  $$ insert into public.group_teams (group_id, team_id) values ('f3000000-0000-0000-0000-00000000000a', 'c3000000-0000-0000-0000-000000000001') $$,
  'an entered team joins Group A');
select throws_ok(
  $$ insert into public.group_teams (group_id, team_id) values ('f3000000-0000-0000-0000-00000000000b', 'c3000000-0000-0000-0000-000000000001') $$,
  '23505', null, 'a team sits in one group per stage');
-- a second league stage (e.g. a second round-robin) may group the same team again
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3000000-0000-0000-0000-000000000003', 'e3000000-0000-0000-0000-000000000001', 'Second round', 'league', 3);
insert into public.groups (id, stage_id, name) values
  ('f3000000-0000-0000-0000-00000000000c', 'f3000000-0000-0000-0000-000000000003', 'Group A');
select lives_ok(
  $$ insert into public.group_teams (group_id, team_id) values ('f3000000-0000-0000-0000-00000000000c', 'c3000000-0000-0000-0000-000000000001') $$,
  'the same team can be in a group of another stage');
select throws_ok(
  $$ delete from public.tournament_teams where tournament_id = 'e3000000-0000-0000-0000-000000000001' and team_id = 'c3000000-0000-0000-0000-000000000001' $$,
  '23503', null, 'a team in a group can''t leave the tournament');
delete from public.group_teams where team_id = 'c3000000-0000-0000-0000-000000000001';
select lives_ok(
  $$ delete from public.tournament_teams where tournament_id = 'e3000000-0000-0000-0000-000000000001' and team_id = 'c3000000-0000-0000-0000-000000000001' $$,
  'once out of its groups, the team can leave the tournament');

-- ---------------------------------------------------------------- cascades
insert into public.tournament_teams (tournament_id, team_id) values ('e3000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000001');
insert into public.group_teams (group_id, team_id) values ('f3000000-0000-0000-0000-00000000000a', 'c3000000-0000-0000-0000-000000000001');
delete from public.groups where id = 'f3000000-0000-0000-0000-00000000000a';
select is((select count(*)::int from public.group_teams where group_id = 'f3000000-0000-0000-0000-00000000000a'), 0,
  'deleting a group removes its team rows');
delete from public.tournaments where id = 'e3000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.stages where tournament_id = 'e3000000-0000-0000-0000-000000000001'), 0,
  'deleting a tournament removes its stages');
select is((select count(*)::int from public.groups where id::text like 'f3000000-%'), 0,
  'and their groups');
select is((select count(*)::int from public.tournament_teams where tournament_id = 'e3000000-0000-0000-0000-000000000001'), 0,
  'and its entries');
select is((select count(*)::int from public.teams where id::text like 'c3000000-%'), 5,
  'the teams themselves are untouched');

select * from finish();
rollback;
