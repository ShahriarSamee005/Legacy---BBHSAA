-- Tournament builder rules (step 3.3; schema.md 4.3; appflow.md 7): publish checks, the status
-- path, unpublish and delete, the slug and settings locks, teams that have fixtures, media paths.
begin;
select plan(36);

-- ---------------------------------------------------------------- setup (as postgres)
-- X: admin · P: plain player · K: owner of T1, T2, T3 (active)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a3900000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x39@example.com', '{}', '{}', now(), now()),
  ('a3900000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p39@example.com', '{}', '{}', now(), now()),
  ('a3900000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k39@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a3900000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b3900000-0000-0000-0000-0000000000e0', 'a3900000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b3900000-0000-0000-0000-0000000000b0', 'a3900000-0000-0000-0000-0000000000b0', 'Player P', 2012),
  ('b3900000-0000-0000-0000-000000000020', 'a3900000-0000-0000-0000-000000000020', 'Owner K', 2001);
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c3900000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b3900000-0000-0000-0000-000000000020'),
  ('c3900000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b3900000-0000-0000-0000-000000000020'),
  ('c3900000-0000-0000-0000-000000000003', 'Third FC', 'THFC', 'active', 'b3900000-0000-0000-0000-000000000020');

-- ---------------------------------------------------------------- X: admin builds a draft
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3900000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year, status) values ('Sneaky Cup', 'sneaky-cup', 2026, 'upcoming') $$,
  '23514', null, 'a tournament made through the API starts as a draft');
insert into public.tournaments (id, name, slug, season_year) values
  ('e3900000-0000-0000-0000-000000000001', 'Alumni Cup', 'builder-cup-039', 2026);
select is(public.tournament_publish_problems('e3900000-0000-0000-0000-000000000001'),
  array['Add at least 2 teams.', 'Add at least one stage.', 'Add at least one fixture.'],
  'an empty draft lists what it needs');
select throws_ok(
  $$ update public.tournaments set status = 'upcoming' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'an empty draft can''t be published');
select lives_ok(
  $$ update public.tournaments set slug = 'alumni-cup' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  'a draft''s web address can change');
select throws_ok(
  $$ update public.tournaments set logo_path = 'somewhere/else.webp' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'the logo must sit in the tournament''s folder');
select throws_ok(
  $$ update public.tournaments set banner_path = 'e3900000-0000-0000-0000-000000000002/0b0b0b0b-0000-4000-8000-000000000001.webp' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'not another tournament''s folder');
select lives_ok(
  $$ update public.tournaments
     set logo_path = 'e3900000-0000-0000-0000-000000000001/0b0b0b0b-0000-4000-8000-000000000001.webp',
         banner_path = 'e3900000-0000-0000-0000-000000000001/0b0b0b0b-0000-4000-8000-000000000002.webp'
     where id = 'e3900000-0000-0000-0000-000000000001' $$,
  'logo and banner inside its own folder');

insert into public.tournament_teams (tournament_id, team_id) values
  ('e3900000-0000-0000-0000-000000000001', 'c3900000-0000-0000-0000-000000000001'),
  ('e3900000-0000-0000-0000-000000000001', 'c3900000-0000-0000-0000-000000000002'),
  ('e3900000-0000-0000-0000-000000000001', 'c3900000-0000-0000-0000-000000000003');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3900000-0000-0000-0000-000000000001', 'e3900000-0000-0000-0000-000000000001', 'Group stage', 'league', 1),
  ('f3900000-0000-0000-0000-000000000002', 'e3900000-0000-0000-0000-000000000001', 'Final', 'knockout', 2);
select is(public.tournament_publish_problems('e3900000-0000-0000-0000-000000000001'),
  array['Every league stage needs a group.', 'Add at least one fixture.'],
  'a league stage without groups is flagged');
insert into public.groups (id, stage_id, name) values
  ('f3900000-0000-0000-0000-00000000000a', 'f3900000-0000-0000-0000-000000000001', 'Group A');
insert into public.group_teams (group_id, team_id) values
  ('f3900000-0000-0000-0000-00000000000a', 'c3900000-0000-0000-0000-000000000001');
select is(public.tournament_publish_problems('e3900000-0000-0000-0000-000000000001'),
  array['Every group needs at least 2 teams.', 'Add at least one fixture.'],
  'a group with one team is flagged');
insert into public.group_teams (group_id, team_id) values
  ('f3900000-0000-0000-0000-00000000000a', 'c3900000-0000-0000-0000-000000000002');
create temp table fx (n int, id uuid);
grant all on fx to authenticated;
insert into fx select 1, public.create_match('e3900000-0000-0000-0000-000000000001', 'f3900000-0000-0000-0000-000000000001', 'f3900000-0000-0000-0000-00000000000a', 'Matchday 1', null, 1, 'c3900000-0000-0000-0000-000000000001', 'c3900000-0000-0000-0000-000000000002', null, null, null, null);
insert into fx select 2, public.create_match('e3900000-0000-0000-0000-000000000001', 'f3900000-0000-0000-0000-000000000002', null, 'Final', 1, 2, 'c3900000-0000-0000-0000-000000000001', 'c3900000-0000-0000-0000-000000000003', null, null, null, null);
select is(public.tournament_publish_problems('e3900000-0000-0000-0000-000000000001'), null, 'with teams, a grouped stage and fixtures, it''s ready');
select lives_ok(
  $$ update public.tournaments set status = 'upcoming' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  'the admin publishes it');
reset role;

-- ---------------------------------------------------------------- P: plain player
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3900000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select is(public.tournament_publish_problems('e3900000-0000-0000-0000-000000000001'), null, 'the publish list is for admins only');
reset role;

-- ---------------------------------------------------------------- X: admin, after publishing
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3900000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok(
  $$ update public.tournaments set slug = 'alumni-cup-renamed' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'the web address is fixed once published');
select lives_ok(
  $$ update public.tournaments set name = 'Alumni Cup 2026', players_on_field = 7 where id = 'e3900000-0000-0000-0000-000000000001' $$,
  'the name and settings can still change before kickoff');
select throws_ok(
  $$ update public.tournaments set status = 'live' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a tournament doesn''t go live by hand');
select throws_ok(
  $$ update public.tournaments set status = 'completed' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'nor jump to completed');
select throws_ok(
  $$ delete from public.tournaments where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a published tournament can''t be deleted');
select lives_ok(
  $$ update public.tournaments set status = 'draft' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  'it can be unpublished before kickoff');
select lives_ok(
  $$ update public.tournaments set status = 'upcoming' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  'and published again');
select throws_ok(
  $$ delete from public.group_teams where team_id = 'c3900000-0000-0000-0000-000000000002' $$,
  '23503', null, 'a team with a fixture in the group stays in the group');
select throws_ok(
  $$ delete from public.tournament_teams where team_id = 'c3900000-0000-0000-0000-000000000003' $$,
  '23503', null, 'a team with a fixture stays in the tournament');
select lives_ok(
  $$ select public.update_match((select id from fx where n = 2), 'f3900000-0000-0000-0000-000000000002', null, 'Final', 1, 2, 'c3900000-0000-0000-0000-000000000001', null, null, null, null, null) $$,
  'once the final''s away slot is TBD again');
select lives_ok(
  $$ delete from public.tournament_teams where team_id = 'c3900000-0000-0000-0000-000000000003' $$,
  'Third FC can leave');
reset role;

-- ---------------------------------------------------------------- the first match kicks off
update public.matches set status = 'live', started_at = now() where id = (select id from fx where n = 1);
update public.tournaments set status = 'live' where id = 'e3900000-0000-0000-0000-000000000001';
select is((select status::text from public.tournaments where id = 'e3900000-0000-0000-0000-000000000001'), 'live', 'with a match started, the tournament is live');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3900000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok(
  $$ update public.tournaments set status = 'draft' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a live tournament can''t go back to draft');
select throws_ok(
  $$ update public.tournaments set squad_size = 12 where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'squad size is fixed once a match has started');
select throws_ok(
  $$ update public.tournaments set players_on_field = 6 where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'and players on the field');
select lives_ok(
  $$ update public.tournaments set points_win = 2, end_date = '2026-12-31' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  'points and dates can still change');
select throws_ok(
  $$ update public.tournaments set status = 'completed' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'not completed while a match is live');
reset role;
update public.matches set status = 'finished', finished_at = now() where id = (select id from fx where n = 1);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3900000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok(
  $$ update public.tournaments set status = 'completed' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  'with no match live, it can be completed');
select throws_ok(
  $$ update public.tournaments set status = 'live' where id = 'e3900000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a completed tournament stays completed');

-- ---------------------------------------------------------------- deleting a draft with fixtures and groups
insert into public.tournaments (id, name, slug, season_year) values
  ('e3900000-0000-0000-0000-000000000002', 'Scrapped Cup', 'scrapped-cup', 2026);
insert into public.tournament_teams (tournament_id, team_id) values
  ('e3900000-0000-0000-0000-000000000002', 'c3900000-0000-0000-0000-000000000001'),
  ('e3900000-0000-0000-0000-000000000002', 'c3900000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3900000-0000-0000-0000-000000000003', 'e3900000-0000-0000-0000-000000000002', 'League', 'league', 1);
insert into public.groups (id, stage_id, name) values
  ('f3900000-0000-0000-0000-00000000000b', 'f3900000-0000-0000-0000-000000000003', 'League');
insert into public.group_teams (group_id, team_id) values
  ('f3900000-0000-0000-0000-00000000000b', 'c3900000-0000-0000-0000-000000000001'),
  ('f3900000-0000-0000-0000-00000000000b', 'c3900000-0000-0000-0000-000000000002');
select lives_ok(
  $$ select public.create_match('e3900000-0000-0000-0000-000000000002', 'f3900000-0000-0000-0000-000000000003', 'f3900000-0000-0000-0000-00000000000b', null, null, null, 'c3900000-0000-0000-0000-000000000001', 'c3900000-0000-0000-0000-000000000002', null, null, null, null) $$,
  'the scrapped draft has a fixture');
select lives_ok(
  $$ delete from public.tournaments where id = 'e3900000-0000-0000-0000-000000000002' $$,
  'a draft is deleted with its teams, stages, groups and fixtures');
reset role;
select is((select count(*)::int from public.matches where tournament_id = 'e3900000-0000-0000-0000-000000000002'), 0, 'its fixtures are gone');
select is((select count(*)::int from public.group_teams where group_id = 'f3900000-0000-0000-0000-00000000000b'), 0, 'and its group entries');
select is((select count(*)::int from public.teams where id::text like 'c3900000-%'), 3, 'the teams themselves stay');

select * from finish();
rollback;
