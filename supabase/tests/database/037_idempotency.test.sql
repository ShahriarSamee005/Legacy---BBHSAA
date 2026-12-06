-- Idempotency (schema.md 4.6 operation_keys, 6; teckstack.md 6.2): a console call retried with
-- the same key replays the first result and writes nothing; a key can't be reused for another
-- operation or by another account.
begin;
select plan(19);

-- ---------------------------------------------------------------- setup (as postgres): X and Y admins
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a3400000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x34@example.com', '{}', '{}', now(), now()),
  ('a3400000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'y34@example.com', '{}', '{}', now(), now()),
  ('a3400000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k34@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id in ('a3400000-0000-0000-0000-0000000000e0', 'a3400000-0000-0000-0000-0000000000e1');
insert into public.people (id, account_id, full_name, batch_year) values
  ('b3400000-0000-0000-0000-0000000000e0', 'a3400000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b3400000-0000-0000-0000-0000000000e1', 'a3400000-0000-0000-0000-0000000000e1', 'Admin Y', 2000),
  ('b3400000-0000-0000-0000-000000000020', 'a3400000-0000-0000-0000-000000000020', 'Owner K', 2001),
  ('b3400000-0000-0000-0000-000000000011', null, 'Home GK', 2005),
  ('b3400000-0000-0000-0000-000000000012', null, 'Home Striker', 2006),
  ('b3400000-0000-0000-0000-000000000021', null, 'Away GK', 2005),
  ('b3400000-0000-0000-0000-000000000022', null, 'Away Back', 2006);
insert into public.football_profiles (person_id, position) values
  ('b3400000-0000-0000-0000-0000000000e0', 'MID'), ('b3400000-0000-0000-0000-0000000000e1', 'MID'),
  ('b3400000-0000-0000-0000-000000000020', 'MID'),
  ('b3400000-0000-0000-0000-000000000011', 'GK'), ('b3400000-0000-0000-0000-000000000012', 'FWD'),
  ('b3400000-0000-0000-0000-000000000021', 'GK'), ('b3400000-0000-0000-0000-000000000022', 'DEF');
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c3400000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b3400000-0000-0000-0000-000000000020'),
  ('c3400000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b3400000-0000-0000-0000-000000000020');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c3400000-0000-0000-0000-000000000001', 'b3400000-0000-0000-0000-000000000011', 1),
  ('c3400000-0000-0000-0000-000000000001', 'b3400000-0000-0000-0000-000000000012', 9),
  ('c3400000-0000-0000-0000-000000000002', 'b3400000-0000-0000-0000-000000000021', 1),
  ('c3400000-0000-0000-0000-000000000002', 'b3400000-0000-0000-0000-000000000022', 4);
insert into public.tournaments (id, name, slug, season_year, status, players_on_field, squad_size) values
  ('e3400000-0000-0000-0000-000000000001', 'Alumni Cup', 'alumni-cup-34', 2026, 'upcoming', 2, 4);
insert into public.tournament_teams (tournament_id, team_id) values
  ('e3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000001'),
  ('e3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3400000-0000-0000-0000-000000000002', 'e3400000-0000-0000-0000-000000000001', 'Knockouts', 'knockout', 1);
insert into public.matches (id, tournament_id, stage_id, round_no, round_label, home_team_id, away_team_id) values
  ('d3400000-0000-0000-0000-000000000002', 'e3400000-0000-0000-0000-000000000001', 'f3400000-0000-0000-0000-000000000002', 1, 'Final', 'c3400000-0000-0000-0000-000000000001', 'c3400000-0000-0000-0000-000000000002');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3400000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);

-- ---------------------------------------------------------------- sheets and kickoff, retried
select is(
  public.save_team_sheet('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', array[1, 9], null, null, '11111111-0000-0000-0000-000000000001'),
  public.save_team_sheet('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', array[9, 1], null, null, '11111111-0000-0000-0000-000000000001'),
  'a retried sheet save replays the first result, even with different input');
select is((select sheet_order from public.match_lineups where match_id = 'd3400000-0000-0000-0000-000000000002' and person_id = 'b3400000-0000-0000-0000-000000000011'), 1::smallint,
  'and writes nothing: the first order stands');
select lives_ok(
  $$ select public.save_team_sheet('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002', array[1, 4], null, null, '11111111-0000-0000-0000-000000000002') $$,
  'away sheet in');
select is(
  public.start_match('d3400000-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000003'),
  public.start_match('d3400000-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000003'),
  'a retried kickoff replays instead of failing on the live match');
select throws_ok(
  $$ select public.start_match('d3400000-0000-0000-0000-000000000002') $$,
  '22023', null, 'without the key, the second kickoff is refused as before');

-- ---------------------------------------------------------------- events, retried
select is(
  public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000012', null, 5, '11111111-0000-0000-0000-000000000004'),
  public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000012', null, 5, '11111111-0000-0000-0000-000000000004'),
  'a goal sent twice with one key is one goal');
select is((select count(*)::int from public.match_events where match_id = 'd3400000-0000-0000-0000-000000000002'), 1, 'one event stored');
select is((select home_score from public.matches where id = 'd3400000-0000-0000-0000-000000000002'), 1::smallint, 'score 1-0, not 2-0');
select lives_ok(
  $$ select public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000012', null, 6);
     select public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000012', null, 6) $$,
  'without keys, two identical goals are two goals (a real brace)');
select is((select home_score from public.matches where id = 'd3400000-0000-0000-0000-000000000002'), 3::smallint, '3-0');
select throws_ok(
  $$ select public.delete_event((select id from public.match_events where match_id = 'd3400000-0000-0000-0000-000000000002' limit 1), '11111111-0000-0000-0000-000000000004') $$,
  '23505', null, 'a key can''t be reused for another operation');
select is((select count(*)::int from public.match_events where match_id = 'd3400000-0000-0000-0000-000000000002'), 3, 'and nothing was deleted');
select throws_ok(
  $$ select public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000001', 'goal', 'b3400000-0000-0000-0000-000000000021', null, 7, '11111111-0000-0000-0000-000000000005') $$,
  '23514', null, 'a failed call (wrong sheet) stores no key');
select lives_ok(
  $$ select public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002', 'goal', 'b3400000-0000-0000-0000-000000000022', null, 7, '11111111-0000-0000-0000-000000000005') $$,
  'so the corrected retry with the same key goes through');
reset role;

-- ---------------------------------------------------------------- Y: another admin, same key
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3400000-0000-0000-0000-0000000000e1", "role": "authenticated"}', true);
select throws_ok(
  $$ select public.record_event('d3400000-0000-0000-0000-000000000002', 'c3400000-0000-0000-0000-000000000002', 'goal', 'b3400000-0000-0000-0000-000000000022', null, 8, '11111111-0000-0000-0000-000000000005') $$,
  '23505', null, 'another account can''t replay someone else''s key');
reset role;

-- ---------------------------------------------------------------- full time, retried
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3400000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select is(
  public.finish_match('d3400000-0000-0000-0000-000000000002', '{"motm": "b3400000-0000-0000-0000-000000000012"}', '11111111-0000-0000-0000-000000000006'),
  public.finish_match('d3400000-0000-0000-0000-000000000002', '{"motm": "b3400000-0000-0000-0000-000000000012"}', '11111111-0000-0000-0000-000000000006'),
  'a retried full time replays');
select is((select count(*)::int from public.audit_log where action = 'fulltime.save' and row_id = 'd3400000-0000-0000-0000-000000000002'), 1, 'and is logged once');
select is(
  public.reopen_match('d3400000-0000-0000-0000-000000000002', 'Wrong MOTM', '11111111-0000-0000-0000-000000000007'),
  public.reopen_match('d3400000-0000-0000-0000-000000000002', 'Wrong MOTM', '11111111-0000-0000-0000-000000000007'),
  'a retried reopen replays');
select is((select status::text from public.matches where id = 'd3400000-0000-0000-0000-000000000002'), 'live', 'the match is live');
reset role;

select * from finish();
rollback;
