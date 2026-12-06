-- admin_delete_profile with match history (schema.md 6): a player who has been on a sheet or in an
-- event can't be deleted; "Unlink and block" is the way, and it keeps his history.
begin;
select plan(7);

-- ---------------------------------------------------------------- setup (as postgres)
-- X: admin · H2: a claimed player with match history · H3: a claimed player without
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a3800000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x38@example.com', '{}', '{}', now(), now()),
  ('a3800000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h2-38@example.com', '{}', '{}', now(), now()),
  ('a3800000-0000-0000-0000-000000000013', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h3-38@example.com', '{}', '{}', now(), now()),
  ('a3800000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k38@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a3800000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b3800000-0000-0000-0000-0000000000e0', 'a3800000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b3800000-0000-0000-0000-000000000020', 'a3800000-0000-0000-0000-000000000020', 'Owner K', 2001),
  ('b3800000-0000-0000-0000-000000000011', null, 'Home GK', 2005),
  ('b3800000-0000-0000-0000-000000000012', 'a3800000-0000-0000-0000-000000000012', 'Home Striker', 2006),
  ('b3800000-0000-0000-0000-000000000013', 'a3800000-0000-0000-0000-000000000013', 'Home Mid', 2007),
  ('b3800000-0000-0000-0000-000000000021', null, 'Away GK', 2005);
insert into public.football_profiles (person_id, position) values
  ('b3800000-0000-0000-0000-0000000000e0', 'MID'), ('b3800000-0000-0000-0000-000000000020', 'MID'),
  ('b3800000-0000-0000-0000-000000000011', 'GK'), ('b3800000-0000-0000-0000-000000000012', 'FWD'),
  ('b3800000-0000-0000-0000-000000000013', 'MID'), ('b3800000-0000-0000-0000-000000000021', 'GK');
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c3800000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b3800000-0000-0000-0000-000000000020'),
  ('c3800000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b3800000-0000-0000-0000-000000000020');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c3800000-0000-0000-0000-000000000001', 'b3800000-0000-0000-0000-000000000011', 1),
  ('c3800000-0000-0000-0000-000000000001', 'b3800000-0000-0000-0000-000000000012', 9),
  ('c3800000-0000-0000-0000-000000000001', 'b3800000-0000-0000-0000-000000000013', 14),
  ('c3800000-0000-0000-0000-000000000002', 'b3800000-0000-0000-0000-000000000021', 1);
insert into public.tournaments (id, name, slug, season_year, status) values
  ('e3800000-0000-0000-0000-000000000001', 'Alumni Cup', 'alumni-cup-38', 2026, 'live');
insert into public.tournament_teams (tournament_id, team_id) values
  ('e3800000-0000-0000-0000-000000000001', 'c3800000-0000-0000-0000-000000000001'),
  ('e3800000-0000-0000-0000-000000000001', 'c3800000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3800000-0000-0000-0000-000000000002', 'e3800000-0000-0000-0000-000000000001', 'Knockouts', 'knockout', 1);
insert into public.matches (id, tournament_id, stage_id, round_no, round_label, home_team_id, away_team_id, status, started_at) values
  ('d3800000-0000-0000-0000-000000000002', 'e3800000-0000-0000-0000-000000000001', 'f3800000-0000-0000-0000-000000000002', 1, 'Final', 'c3800000-0000-0000-0000-000000000001', 'c3800000-0000-0000-0000-000000000002', 'live', now());
insert into public.match_lineups (match_id, person_id, team_id, sheet_order, jersey_number, position, is_starter) values
  ('d3800000-0000-0000-0000-000000000002', 'b3800000-0000-0000-0000-000000000011', 'c3800000-0000-0000-0000-000000000001', 1, 1, 'GK', true),
  ('d3800000-0000-0000-0000-000000000002', 'b3800000-0000-0000-0000-000000000012', 'c3800000-0000-0000-0000-000000000001', 2, 9, 'FWD', true),
  ('d3800000-0000-0000-0000-000000000002', 'b3800000-0000-0000-0000-000000000021', 'c3800000-0000-0000-0000-000000000002', 1, 1, 'GK', true);
insert into public.match_events (match_id, team_id, type, person_id) values
  ('d3800000-0000-0000-0000-000000000002', 'c3800000-0000-0000-0000-000000000001', 'goal', 'b3800000-0000-0000-0000-000000000012');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3800000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok(
  $$ select public.admin_delete_profile('b3800000-0000-0000-0000-000000000012', 'Fake profile') $$,
  '22023', null, 'a player with match history can''t be deleted');
select throws_ok(
  $$ select public.admin_delete_profile('b3800000-0000-0000-0000-000000000011', 'Fake profile') $$,
  '22023', null, 'nor an unclaimed player who was on a sheet');
select lives_ok(
  $$ select public.admin_delete_profile('b3800000-0000-0000-0000-000000000013', 'Fake profile') $$,
  'a player without match history is deleted as before');
select lives_ok(
  $$ select public.admin_unlink_and_block('b3800000-0000-0000-0000-000000000012', 'Impersonation') $$,
  'the player with history is unlinked and blocked instead');
reset role;
select is((select account_id from public.people where id = 'b3800000-0000-0000-0000-000000000012'), null, 'his profile is unclaimed again');
select is((select count(*)::int from public.match_events where person_id = 'b3800000-0000-0000-0000-000000000012'), 1, 'and his goal is still his');
select is((select status::text from public.accounts where id = 'a3800000-0000-0000-0000-000000000012'), 'blocked', 'the login is blocked');

select * from finish();
rollback;
