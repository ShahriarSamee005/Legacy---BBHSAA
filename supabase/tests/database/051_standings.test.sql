-- Step 4.1: standings (prd.md R6, decided 2026-12-07; schema.md 5 v_standings, group_standings):
-- points → goal difference → goals scored → head-to-head (points between the teams still level)
-- → still level: shared rank, listed by name. Teams with no match are listed; live matches don't
-- count; the tournament's points and tiebreaker settings are used; drafts stay hidden.
begin;
select plan(12);

-- ---------------------------------------------------------------- setup (as postgres)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a5100000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x51@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a5100000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b5100000-0000-0000-0000-0000000000e0', 'a5100000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b5100000-0000-0000-0000-00000000000a', null, 'Player A', 2001),
  ('b5100000-0000-0000-0000-00000000000b', null, 'Player B', 2001),
  ('b5100000-0000-0000-0000-00000000000c', null, 'Player C', 2001),
  ('b5100000-0000-0000-0000-00000000000d', null, 'Player D', 2001),
  ('b5100000-0000-0000-0000-00000000000e', null, 'Player E', 2001),
  ('b5100000-0000-0000-0000-000000000001', null, 'Player X', 2001),
  ('b5100000-0000-0000-0000-000000000002', null, 'Player Y', 2001);
insert into public.football_profiles (person_id, position)
select id, 'MID' from public.people where id::text like 'b5100000-%';
-- Yankee gets the smaller id, so "listed by name" is visible.
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c5100000-0000-0000-0000-00000000000a', 'Alpha FC', 'ALP', 'active', 'b5100000-0000-0000-0000-0000000000e0'),
  ('c5100000-0000-0000-0000-00000000000b', 'Bravo FC', 'BRV', 'active', 'b5100000-0000-0000-0000-0000000000e0'),
  ('c5100000-0000-0000-0000-00000000000c', 'Charlie FC', 'CHA', 'active', 'b5100000-0000-0000-0000-0000000000e0'),
  ('c5100000-0000-0000-0000-00000000000d', 'Delta FC', 'DEL', 'active', 'b5100000-0000-0000-0000-0000000000e0'),
  ('c5100000-0000-0000-0000-00000000000e', 'Echo FC', 'ECH', 'active', 'b5100000-0000-0000-0000-0000000000e0'),
  ('c5100000-0000-0000-0000-000000000002', 'Xray FC', 'XRY', 'active', 'b5100000-0000-0000-0000-0000000000e0'),
  ('c5100000-0000-0000-0000-000000000001', 'Yankee FC', 'YNK', 'active', 'b5100000-0000-0000-0000-0000000000e0');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c5100000-0000-0000-0000-00000000000a', 'b5100000-0000-0000-0000-00000000000a', 1),
  ('c5100000-0000-0000-0000-00000000000b', 'b5100000-0000-0000-0000-00000000000b', 1),
  ('c5100000-0000-0000-0000-00000000000c', 'b5100000-0000-0000-0000-00000000000c', 1),
  ('c5100000-0000-0000-0000-00000000000d', 'b5100000-0000-0000-0000-00000000000d', 1),
  ('c5100000-0000-0000-0000-00000000000e', 'b5100000-0000-0000-0000-00000000000e', 1),
  ('c5100000-0000-0000-0000-000000000002', 'b5100000-0000-0000-0000-000000000001', 1),
  ('c5100000-0000-0000-0000-000000000001', 'b5100000-0000-0000-0000-000000000002', 1);
insert into public.tournaments (id, name, slug, season_year, status, players_on_field, squad_size) values
  ('e5100000-0000-0000-0000-000000000001', 'Table Cup', 'table-cup-51', 2026, 'upcoming', 1, 1);
insert into public.tournament_teams (tournament_id, team_id)
select 'e5100000-0000-0000-0000-000000000001', id from public.teams where id::text like 'c5100000-%';
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f5100000-0000-0000-0000-000000000001', 'e5100000-0000-0000-0000-000000000001', 'Group stage', 'league', 1);
insert into public.groups (id, stage_id, name) values
  ('f5100000-0000-0000-0000-00000000000a', 'f5100000-0000-0000-0000-000000000001', 'Group A'),
  ('f5100000-0000-0000-0000-00000000000b', 'f5100000-0000-0000-0000-000000000001', 'Group B');
insert into public.group_teams (group_id, team_id) values
  ('f5100000-0000-0000-0000-00000000000a', 'c5100000-0000-0000-0000-00000000000a'),
  ('f5100000-0000-0000-0000-00000000000a', 'c5100000-0000-0000-0000-00000000000b'),
  ('f5100000-0000-0000-0000-00000000000a', 'c5100000-0000-0000-0000-00000000000c'),
  ('f5100000-0000-0000-0000-00000000000a', 'c5100000-0000-0000-0000-00000000000d'),
  ('f5100000-0000-0000-0000-00000000000a', 'c5100000-0000-0000-0000-00000000000e'),
  ('f5100000-0000-0000-0000-00000000000b', 'c5100000-0000-0000-0000-000000000002'),
  ('f5100000-0000-0000-0000-00000000000b', 'c5100000-0000-0000-0000-000000000001');
-- Group A: A 1-0 B, B 2-1 C, C 1-0 D, D v E (live, 1-0, doesn't count). Group B: X 1-1 Y.
insert into public.matches (id, tournament_id, stage_id, group_id, round_label, home_team_id, away_team_id) values
  ('d5100000-0000-0000-0000-000000000001', 'e5100000-0000-0000-0000-000000000001', 'f5100000-0000-0000-0000-000000000001', 'f5100000-0000-0000-0000-00000000000a', 'MD1', 'c5100000-0000-0000-0000-00000000000a', 'c5100000-0000-0000-0000-00000000000b'),
  ('d5100000-0000-0000-0000-000000000002', 'e5100000-0000-0000-0000-000000000001', 'f5100000-0000-0000-0000-000000000001', 'f5100000-0000-0000-0000-00000000000a', 'MD2', 'c5100000-0000-0000-0000-00000000000b', 'c5100000-0000-0000-0000-00000000000c'),
  ('d5100000-0000-0000-0000-000000000003', 'e5100000-0000-0000-0000-000000000001', 'f5100000-0000-0000-0000-000000000001', 'f5100000-0000-0000-0000-00000000000a', 'MD3', 'c5100000-0000-0000-0000-00000000000c', 'c5100000-0000-0000-0000-00000000000d'),
  ('d5100000-0000-0000-0000-000000000004', 'e5100000-0000-0000-0000-000000000001', 'f5100000-0000-0000-0000-000000000001', 'f5100000-0000-0000-0000-00000000000a', 'MD4', 'c5100000-0000-0000-0000-00000000000d', 'c5100000-0000-0000-0000-00000000000e'),
  ('d5100000-0000-0000-0000-000000000005', 'e5100000-0000-0000-0000-000000000001', 'f5100000-0000-0000-0000-000000000001', 'f5100000-0000-0000-0000-00000000000b', 'MD1', 'c5100000-0000-0000-0000-000000000002', 'c5100000-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5100000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);

-- Plays a match: both one-player sheets, kickoff, the goals listed as (team, person), full time.
create function pg_temp.play(p_match uuid, p_home uuid, p_away uuid, p_goals uuid[][], p_finish boolean default true)
returns void language plpgsql as $$
declare g uuid[];
begin
  perform public.save_team_sheet(p_match, p_home, array[1]);
  perform public.save_team_sheet(p_match, p_away, array[1]);
  perform public.start_match(p_match);
  if p_goals is not null then
    foreach g slice 1 in array p_goals loop
      perform public.record_event(p_match, g[1], 'goal', g[2]);
    end loop;
  end if;
  if p_finish then
    perform public.finish_match(p_match);
  end if;
end;
$$;

select lives_ok($$
  select pg_temp.play('d5100000-0000-0000-0000-000000000001', 'c5100000-0000-0000-0000-00000000000a', 'c5100000-0000-0000-0000-00000000000b',
    array[array['c5100000-0000-0000-0000-00000000000a', 'b5100000-0000-0000-0000-00000000000a']]::uuid[][]);
  select pg_temp.play('d5100000-0000-0000-0000-000000000002', 'c5100000-0000-0000-0000-00000000000b', 'c5100000-0000-0000-0000-00000000000c',
    array[array['c5100000-0000-0000-0000-00000000000b', 'b5100000-0000-0000-0000-00000000000b'],
          array['c5100000-0000-0000-0000-00000000000b', 'b5100000-0000-0000-0000-00000000000b'],
          array['c5100000-0000-0000-0000-00000000000c', 'b5100000-0000-0000-0000-00000000000c']]::uuid[][]);
  select pg_temp.play('d5100000-0000-0000-0000-000000000003', 'c5100000-0000-0000-0000-00000000000c', 'c5100000-0000-0000-0000-00000000000d',
    array[array['c5100000-0000-0000-0000-00000000000c', 'b5100000-0000-0000-0000-00000000000c']]::uuid[][]);
  select pg_temp.play('d5100000-0000-0000-0000-000000000004', 'c5100000-0000-0000-0000-00000000000d', 'c5100000-0000-0000-0000-00000000000e',
    array[array['c5100000-0000-0000-0000-00000000000d', 'b5100000-0000-0000-0000-00000000000d']]::uuid[][], false);
  select pg_temp.play('d5100000-0000-0000-0000-000000000005', 'c5100000-0000-0000-0000-000000000002', 'c5100000-0000-0000-0000-000000000001',
    array[array['c5100000-0000-0000-0000-000000000002', 'b5100000-0000-0000-0000-000000000001'],
          array['c5100000-0000-0000-0000-000000000001', 'b5100000-0000-0000-0000-000000000002']]::uuid[][]);
  $$, 'the group matches are played');

-- ---------------------------------------------------------------- default order
-- A, B, C all on 3 points: A has the better goal difference; B and C are level on GD and goals
-- scored, B beat C. Echo (no match) is above Delta on goal difference. Live D v E doesn't count.
select results_eq(
  $$ select team_id, played, won, drawn, lost, goals_for, goals_against, goal_diff, points, rank, sort_order
     from public.v_standings where group_id = 'f5100000-0000-0000-0000-00000000000a' order by sort_order $$,
  $$ values
     ('c5100000-0000-0000-0000-00000000000a'::uuid, 1, 1, 0, 0, 1, 0,  1, 3, 1, 1),
     ('c5100000-0000-0000-0000-00000000000b'::uuid, 2, 1, 0, 1, 2, 2,  0, 3, 2, 2),
     ('c5100000-0000-0000-0000-00000000000c'::uuid, 2, 1, 0, 1, 2, 2,  0, 3, 3, 3),
     ('c5100000-0000-0000-0000-00000000000e'::uuid, 0, 0, 0, 0, 0, 0,  0, 0, 4, 4),
     ('c5100000-0000-0000-0000-00000000000d'::uuid, 1, 0, 0, 1, 0, 1, -1, 0, 5, 5) $$,
  'Group A: goal difference, then head-to-head, then a team with no match; the live match is left out');
select results_eq(
  $$ select team_id, points, rank, sort_order from public.v_standings where group_id = 'f5100000-0000-0000-0000-00000000000b' order by sort_order $$,
  $$ values
     ('c5100000-0000-0000-0000-000000000002'::uuid, 1, 1, 1),
     ('c5100000-0000-0000-0000-000000000001'::uuid, 1, 1, 2) $$,
  'Group B: level after head-to-head too, so they share the rank and are listed by name (Xray, Yankee)');
select results_eq(
  $$ select tournament_id, stage_id, count(*)::int from public.v_standings where tournament_id = 'e5100000-0000-0000-0000-000000000001' group by 1, 2 $$,
  $$ values ('e5100000-0000-0000-0000-000000000001'::uuid, 'f5100000-0000-0000-0000-000000000001'::uuid, 7) $$,
  'every team of every group is listed once, with its tournament and stage');
select is((select count(*)::int from public.group_standings('f5100000-0000-0000-0000-0000000000ff')), 0, 'an unknown group has no table');

-- ---------------------------------------------------------------- reopening a match moves the table
select lives_ok($$
  select public.reopen_match('d5100000-0000-0000-0000-000000000002', 'Wrong team on the second goal');
  $$, 'B v C is reopened');
select results_eq(
  $$ select team_id, played, points, rank from public.v_standings where group_id = 'f5100000-0000-0000-0000-00000000000a' order by sort_order $$,
  $$ values
     ('c5100000-0000-0000-0000-00000000000a'::uuid, 1, 3, 1),
     ('c5100000-0000-0000-0000-00000000000c'::uuid, 1, 3, 1),
     ('c5100000-0000-0000-0000-00000000000e'::uuid, 0, 0, 3),
     ('c5100000-0000-0000-0000-00000000000b'::uuid, 1, 0, 4),
     ('c5100000-0000-0000-0000-00000000000d'::uuid, 1, 0, 4) $$,
  'while it is live, B v C counts for nobody (A and C, who never met, share first)');
select lives_ok($$ select public.finish_match('d5100000-0000-0000-0000-000000000002') $$, 'and is confirmed again');
reset role;

-- ---------------------------------------------------------------- the tournament's settings
update public.tournaments set points_win = 2 where id = 'e5100000-0000-0000-0000-000000000001';
select is((select points from public.v_standings where team_id = 'c5100000-0000-0000-0000-00000000000a'), 2, 'points follow the tournament''s points for a win');
-- Head-to-head straight after points: A beat B, B beat C, C never met A → A and B share first.
-- An unknown rule is ignored.
update public.tournaments set points_win = 3, tiebreakers = '["points", "bogus", "head_to_head"]' where id = 'e5100000-0000-0000-0000-000000000001';
select results_eq(
  $$ select team_id, rank, sort_order from public.v_standings where group_id = 'f5100000-0000-0000-0000-00000000000a' order by sort_order limit 3 $$,
  $$ values
     ('c5100000-0000-0000-0000-00000000000a'::uuid, 1, 1),
     ('c5100000-0000-0000-0000-00000000000b'::uuid, 1, 2),
     ('c5100000-0000-0000-0000-00000000000c'::uuid, 3, 3) $$,
  'the tiebreakers order is the tournament''s: head-to-head among three teams, ranks 1, 1, 3');

-- ---------------------------------------------------------------- visitors and drafts
set local role anon;
select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.v_standings where tournament_id = 'e5100000-0000-0000-0000-000000000001'), 7, 'a visitor reads the standings');
reset role;
set local session_replication_role = replica; -- skip the status rules to fake a draft with results
update public.tournaments set status = 'draft' where id = 'e5100000-0000-0000-0000-000000000001';
set local session_replication_role = origin;
set local role anon;
select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.v_standings where tournament_id = 'e5100000-0000-0000-0000-000000000001'), 0, 'but not a draft''s');
reset role;

select * from finish();
rollback;
