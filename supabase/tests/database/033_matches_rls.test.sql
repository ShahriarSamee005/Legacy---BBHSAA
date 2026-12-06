-- Match RLS and the team-sheets bucket (schema.md 7, 8): matches and their lineups, events,
-- full-time entries and awards are public with their tournament; sheets are for admins and that
-- team's managers; nobody writes match tables directly (functions only); tournament awards are
-- written by admins; operation keys are invisible.
begin;
select plan(37);

-- ---------------------------------------------------------------- setup (as postgres)
-- X: admin · C: captain of T1 · P: plain player · B: blocked admin
-- U: upcoming tournament with match M1 (T1 v T2, finished, sheets for both) · D: draft with match M2
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a3300000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x33@example.com', '{}', '{}', now(), now()),
  ('a3300000-0000-0000-0000-0000000000c0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c33@example.com', '{}', '{}', now(), now()),
  ('a3300000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p33@example.com', '{}', '{}', now(), now()),
  ('a3300000-0000-0000-0000-0000000000f0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b33@example.com', '{}', '{}', now(), now()),
  ('a3300000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k33@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id in ('a3300000-0000-0000-0000-0000000000e0', 'a3300000-0000-0000-0000-0000000000f0');
update public.accounts set status = 'blocked', blocked_reason = 'test' where id = 'a3300000-0000-0000-0000-0000000000f0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b3300000-0000-0000-0000-0000000000e0', 'a3300000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b3300000-0000-0000-0000-0000000000c0', 'a3300000-0000-0000-0000-0000000000c0', 'Captain C', 2010),
  ('b3300000-0000-0000-0000-0000000000b0', 'a3300000-0000-0000-0000-0000000000b0', 'Player P', 2012),
  ('b3300000-0000-0000-0000-0000000000f0', 'a3300000-0000-0000-0000-0000000000f0', 'Blocked B', 2011),
  ('b3300000-0000-0000-0000-000000000020', 'a3300000-0000-0000-0000-000000000020', 'Owner K', 2001),
  ('b3300000-0000-0000-0000-000000000021', null, 'Away One', 2005);
insert into public.football_profiles (person_id, position)
  select id, 'MID' from public.people where id::text like 'b3300000-%';
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c3300000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b3300000-0000-0000-0000-000000000020'),
  ('c3300000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b3300000-0000-0000-0000-000000000020');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c3300000-0000-0000-0000-000000000001', 'b3300000-0000-0000-0000-0000000000c0', 10),
  ('c3300000-0000-0000-0000-000000000002', 'b3300000-0000-0000-0000-000000000021', 1);
update public.teams set captain_person_id = 'b3300000-0000-0000-0000-0000000000c0' where id = 'c3300000-0000-0000-0000-000000000001';
insert into public.tournaments (id, name, slug, season_year, status) values
  ('e3300000-0000-0000-0000-000000000001', 'Published Cup', 'published-cup-33', 2026, 'upcoming'),
  ('e3300000-0000-0000-0000-000000000002', 'Secret Draft', 'secret-draft-33', 2026, 'draft');
insert into public.tournament_teams (tournament_id, team_id) values
  ('e3300000-0000-0000-0000-000000000001', 'c3300000-0000-0000-0000-000000000001'),
  ('e3300000-0000-0000-0000-000000000001', 'c3300000-0000-0000-0000-000000000002'),
  ('e3300000-0000-0000-0000-000000000002', 'c3300000-0000-0000-0000-000000000001'),
  ('e3300000-0000-0000-0000-000000000002', 'c3300000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3300000-0000-0000-0000-000000000001', 'e3300000-0000-0000-0000-000000000001', 'Knockouts', 'knockout', 1),
  ('f3300000-0000-0000-0000-000000000002', 'e3300000-0000-0000-0000-000000000002', 'Knockouts', 'knockout', 1);
insert into public.matches (id, tournament_id, stage_id, round_no, home_team_id, away_team_id) values
  ('d3300000-0000-0000-0000-000000000001', 'e3300000-0000-0000-0000-000000000001', 'f3300000-0000-0000-0000-000000000001', 1, 'c3300000-0000-0000-0000-000000000001', 'c3300000-0000-0000-0000-000000000002'),
  ('d3300000-0000-0000-0000-000000000002', 'e3300000-0000-0000-0000-000000000002', 'f3300000-0000-0000-0000-000000000002', 1, 'c3300000-0000-0000-0000-000000000001', 'c3300000-0000-0000-0000-000000000002');
insert into public.match_team_sheets (match_id, team_id) values
  ('d3300000-0000-0000-0000-000000000001', 'c3300000-0000-0000-0000-000000000001'),
  ('d3300000-0000-0000-0000-000000000001', 'c3300000-0000-0000-0000-000000000002');
insert into public.match_lineups (match_id, person_id, team_id, sheet_order, position, is_starter) values
  ('d3300000-0000-0000-0000-000000000001', 'b3300000-0000-0000-0000-0000000000c0', 'c3300000-0000-0000-0000-000000000001', 1, 'MID', true),
  ('d3300000-0000-0000-0000-000000000001', 'b3300000-0000-0000-0000-000000000021', 'c3300000-0000-0000-0000-000000000002', 1, 'GK', true),
  ('d3300000-0000-0000-0000-000000000002', 'b3300000-0000-0000-0000-0000000000c0', 'c3300000-0000-0000-0000-000000000001', 1, 'MID', true);
insert into public.match_events (match_id, team_id, type, person_id) values
  ('d3300000-0000-0000-0000-000000000001', 'c3300000-0000-0000-0000-000000000001', 'goal', 'b3300000-0000-0000-0000-0000000000c0'),
  ('d3300000-0000-0000-0000-000000000002', 'c3300000-0000-0000-0000-000000000001', 'goal', 'b3300000-0000-0000-0000-0000000000c0');
insert into public.match_player_stats (match_id, person_id, saves) values
  ('d3300000-0000-0000-0000-000000000001', 'b3300000-0000-0000-0000-000000000021', 2);
insert into public.match_awards (match_id, type, person_id) values
  ('d3300000-0000-0000-0000-000000000001', 'motm', 'b3300000-0000-0000-0000-0000000000c0');
update public.matches set status = 'finished' where id = 'd3300000-0000-0000-0000-000000000001';
insert into public.operation_keys (key, actor, operation, result) values
  ('a3300000-aaaa-0000-0000-000000000001', 'a3300000-0000-0000-0000-0000000000e0', 'record_event', '{}');

select results_eq(
  $$ select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'team-sheets' $$,
  $$ values ('team-sheets'::text, false, 10485760::bigint, array['image/jpeg', 'image/png', 'image/webp']) $$,
  'team-sheets bucket: private, 10 MB limit, JPEG/PNG/WebP only');

-- ---------------------------------------------------------------- visitor (anon)
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select results_eq(
  $$ select id from public.matches where id::text like 'd3300000-%' $$,
  $$ values ('d3300000-0000-0000-0000-000000000001'::uuid) $$,
  'visitors see the published tournament''s match, not the draft''s');
select is((select count(*)::int from public.match_lineups where match_id::text like 'd3300000-%'), 2, 'visitors see the published match''s lineups only');
select is((select count(*)::int from public.match_events where match_id::text like 'd3300000-%'), 1, 'visitors see the published match''s events only');
select is((select count(*)::int from public.match_player_stats where match_id::text like 'd3300000-%'), 1, 'visitors see full-time entries');
select is((select count(*)::int from public.match_awards where match_id::text like 'd3300000-%'), 1, 'and awards');
select throws_ok('select * from public.match_team_sheets', '42501', null, 'visitors can''t read team sheets');
select throws_ok('select * from public.operation_keys', '42501', null, 'visitors can''t read operation keys');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, round_no) values ('e3300000-0000-0000-0000-000000000001', 'f3300000-0000-0000-0000-000000000001', 2) $$,
  '42501', null, 'visitors can''t create matches');
select throws_ok(
  $$ insert into public.tournament_awards (tournament_id, award, person_id) values ('e3300000-0000-0000-0000-000000000001', 'best_player', 'b3300000-0000-0000-0000-0000000000c0') $$,
  '42501', null, 'visitors can''t give tournament awards');
select is((select count(*)::int from storage.objects where bucket_id = 'team-sheets'), 0, 'visitors see no sheet photos');
reset role;

-- ---------------------------------------------------------------- X: admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3300000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select is((select count(*)::int from public.matches where id::text like 'd3300000-%'), 2, 'an admin sees the draft''s match too');
select is((select count(*)::int from public.match_events where match_id::text like 'd3300000-%'), 2, 'and its events');
select is((select count(*)::int from public.match_team_sheets where match_id::text like 'd3300000-%'), 2, 'an admin sees every sheet');
select throws_ok(
  $$ insert into public.matches (tournament_id, stage_id, round_no) values ('e3300000-0000-0000-0000-000000000001', 'f3300000-0000-0000-0000-000000000001', 2) $$,
  '42501', null, 'even an admin can''t create a match directly (functions only)');
select throws_ok(
  $$ insert into public.match_events (match_id, team_id, type, person_id) values ('d3300000-0000-0000-0000-000000000001', 'c3300000-0000-0000-0000-000000000001', 'goal', 'b3300000-0000-0000-0000-0000000000c0') $$,
  '42501', null, 'nor record an event directly');
select throws_ok(
  $$ update public.matches set home_score = 9 where id = 'd3300000-0000-0000-0000-000000000001' $$,
  '42501', null, 'nor type a score');
select throws_ok(
  $$ delete from public.match_lineups where match_id = 'd3300000-0000-0000-0000-000000000001' $$,
  '42501', null, 'nor delete a lineup');
select throws_ok('select * from public.operation_keys', '42501', null, 'operation keys are for functions only, even for admins');
select lives_ok(
  $$ insert into public.tournament_awards (tournament_id, award, person_id) values ('e3300000-0000-0000-0000-000000000001', 'best_player', 'b3300000-0000-0000-0000-0000000000c0') $$,
  'an admin gives a tournament award');
select lives_ok(
  $$ update public.tournament_awards set note = 'Unanimous' where tournament_id = 'e3300000-0000-0000-0000-000000000001' and award = 'best_player' $$,
  'and edits it');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-sheets', 'd3300000-0000-0000-0000-000000000001/c3300000-0000-0000-0000-000000000001.jpg') $$,
  'an admin uploads the home team''s sheet photo');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-sheets', 'd3300000-0000-0000-0000-000000000001/c3300000-0000-0000-0000-000000000002.jpg') $$,
  'and the away team''s');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-sheets', 'd3300000-0000-0000-0000-000000000001/sheet.jpg') $$,
  '42501', null, 'but the file must be named after the team');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-sheets', 'c3300000-0000-0000-0000-000000000001.jpg') $$,
  '42501', null, 'and sit in a match folder');
reset role;

-- ---------------------------------------------------------------- C: captain of T1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3300000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select is((select count(*)::int from public.matches where id::text like 'd3300000-%'), 1, 'a captain sees published matches only');
select results_eq(
  $$ select team_id from public.match_team_sheets where match_id::text like 'd3300000-%' $$,
  $$ values ('c3300000-0000-0000-0000-000000000001'::uuid) $$,
  'a captain sees his own team''s sheet, not the opponent''s');
select results_eq(
  $$ select name from storage.objects where bucket_id = 'team-sheets' $$,
  $$ values ('d3300000-0000-0000-0000-000000000001/c3300000-0000-0000-0000-000000000001.jpg'::text) $$,
  'a captain reads his own team''s sheet photo only');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-sheets', 'd3300000-0000-0000-0000-000000000002/c3300000-0000-0000-0000-000000000001.jpg') $$,
  '42501', null, 'a captain can''t upload a sheet photo');
select throws_ok(
  $$ insert into public.match_events (match_id, team_id, type, person_id) values ('d3300000-0000-0000-0000-000000000001', 'c3300000-0000-0000-0000-000000000001', 'goal', 'b3300000-0000-0000-0000-0000000000c0') $$,
  '42501', null, 'a captain can''t record events');
select throws_ok(
  $$ insert into public.tournament_awards (tournament_id, award, person_id) values ('e3300000-0000-0000-0000-000000000001', 'golden_boot', 'b3300000-0000-0000-0000-0000000000c0') $$,
  '42501', null, 'a captain can''t give tournament awards');
reset role;

-- ---------------------------------------------------------------- P: plain player
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3300000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select is((select count(*)::int from public.match_team_sheets where match_id::text like 'd3300000-%'), 0, 'a player sees no sheets');
select is((select count(*)::int from storage.objects where bucket_id = 'team-sheets'), 0, 'nor sheet photos');
update public.tournament_awards set note = 'Hacked' where tournament_id = 'e3300000-0000-0000-0000-000000000001';
reset role;
select is((select note from public.tournament_awards where tournament_id = 'e3300000-0000-0000-0000-000000000001' and award = 'best_player'), 'Unanimous', 'a player''s update of an award changes nothing');

-- ---------------------------------------------------------------- B: blocked admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3300000-0000-0000-0000-0000000000f0", "role": "authenticated"}', true);
select is((select count(*)::int from public.matches where id::text like 'd3300000-%'), 1, 'a blocked admin sees no draft matches');
select throws_ok(
  $$ insert into public.tournament_awards (tournament_id, award, person_id) values ('e3300000-0000-0000-0000-000000000001', 'golden_boot', 'b3300000-0000-0000-0000-0000000000c0') $$,
  '42501', null, 'a blocked admin can''t give tournament awards');
select is((select count(*)::int from storage.objects where bucket_id = 'team-sheets'), 0, 'a blocked admin sees no sheet photos');
reset role;

select * from finish();
rollback;
