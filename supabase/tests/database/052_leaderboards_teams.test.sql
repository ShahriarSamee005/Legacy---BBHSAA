-- Step 4.1: leaderboards (prd.md R8; schema.md 5 v_leaderboards) and player teams (prd.md P1;
-- schema.md 5 v_player_teams). Leaderboards: one row per category and player with a value above 0,
-- shared ranks, sort_order by value then name. Teams: current team, previous teams most recently
-- left first, never the current one, hidden teams left out.
begin;
select plan(10);

-- ---------------------------------------------------------------- setup (as postgres)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a5200000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x52@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a5200000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b5200000-0000-0000-0000-0000000000e0', 'a5200000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b5200000-0000-0000-0000-000000000011', null, 'Zed One', 2005),
  ('b5200000-0000-0000-0000-000000000012', null, 'Aaron Two', 2006),
  ('b5200000-0000-0000-0000-000000000013', null, 'Keeper Three', 2007),
  ('b5200000-0000-0000-0000-000000000021', null, 'Mid Four', 2005),
  ('b5200000-0000-0000-0000-000000000022', null, 'Keeper Five', 2006);
insert into public.football_profiles (person_id, position) values
  ('b5200000-0000-0000-0000-0000000000e0', 'MID'),
  ('b5200000-0000-0000-0000-000000000011', 'FWD'), ('b5200000-0000-0000-0000-000000000012', 'FWD'),
  ('b5200000-0000-0000-0000-000000000013', 'GK'), ('b5200000-0000-0000-0000-000000000021', 'MID'),
  ('b5200000-0000-0000-0000-000000000022', 'GK');
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c5200000-0000-0000-0000-000000000001', 'Home FC', 'HFC', 'active', 'b5200000-0000-0000-0000-0000000000e0'),
  ('c5200000-0000-0000-0000-000000000002', 'Away FC', 'AFC', 'active', 'b5200000-0000-0000-0000-0000000000e0'),
  ('c5200000-0000-0000-0000-000000000005', 'Fifth FC', 'FFC', 'active', 'b5200000-0000-0000-0000-0000000000e0'),
  ('c5200000-0000-0000-0000-000000000006', 'Gone FC', 'GFC', 'active', 'b5200000-0000-0000-0000-0000000000e0');
-- Zed One's history: Home FC (left 10 days ago, back now), Away FC twice (last left 3 days ago),
-- Fifth FC (left yesterday), Gone FC (left 2 days ago; archived below).
insert into public.team_members (team_id, person_id, jersey_number, joined_at, left_at, end_reason) values
  ('c5200000-0000-0000-0000-000000000001', 'b5200000-0000-0000-0000-000000000011', null, now() - interval '20 days', now() - interval '10 days', 'left'),
  ('c5200000-0000-0000-0000-000000000002', 'b5200000-0000-0000-0000-000000000011', null, now() - interval '9 days', now() - interval '7 days', 'left'),
  ('c5200000-0000-0000-0000-000000000002', 'b5200000-0000-0000-0000-000000000011', null, now() - interval '6 days', now() - interval '3 days', 'removed'),
  ('c5200000-0000-0000-0000-000000000006', 'b5200000-0000-0000-0000-000000000011', null, now() - interval '3 days', now() - interval '2 days', 'left'),
  ('c5200000-0000-0000-0000-000000000005', 'b5200000-0000-0000-0000-000000000011', null, now() - interval '2 days', now() - interval '1 day', 'left');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c5200000-0000-0000-0000-000000000001', 'b5200000-0000-0000-0000-000000000011', 11),
  ('c5200000-0000-0000-0000-000000000001', 'b5200000-0000-0000-0000-000000000012', 12),
  ('c5200000-0000-0000-0000-000000000001', 'b5200000-0000-0000-0000-000000000013', 1),
  ('c5200000-0000-0000-0000-000000000002', 'b5200000-0000-0000-0000-000000000021', 8),
  ('c5200000-0000-0000-0000-000000000002', 'b5200000-0000-0000-0000-000000000022', 1);
insert into public.tournaments (id, name, slug, season_year, status, players_on_field, squad_size) values
  ('e5200000-0000-0000-0000-000000000001', 'Board Cup', 'board-cup-52', 2026, 'upcoming', 3, 3);
insert into public.tournament_teams (tournament_id, team_id) values
  ('e5200000-0000-0000-0000-000000000001', 'c5200000-0000-0000-0000-000000000001'),
  ('e5200000-0000-0000-0000-000000000001', 'c5200000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f5200000-0000-0000-0000-000000000001', 'e5200000-0000-0000-0000-000000000001', 'Group stage', 'league', 1);
insert into public.groups (id, stage_id, name) values
  ('f5200000-0000-0000-0000-00000000000a', 'f5200000-0000-0000-0000-000000000001', 'Group A');
insert into public.group_teams (group_id, team_id) values
  ('f5200000-0000-0000-0000-00000000000a', 'c5200000-0000-0000-0000-000000000001'),
  ('f5200000-0000-0000-0000-00000000000a', 'c5200000-0000-0000-0000-000000000002');
insert into public.matches (id, tournament_id, stage_id, group_id, round_label, home_team_id, away_team_id) values
  ('d5200000-0000-0000-0000-000000000001', 'e5200000-0000-0000-0000-000000000001', 'f5200000-0000-0000-0000-000000000001', 'f5200000-0000-0000-0000-00000000000a', 'MD1', 'c5200000-0000-0000-0000-000000000001', 'c5200000-0000-0000-0000-000000000002');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5200000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);

-- Home 4-1 Away: Zed 2, Aaron 2 (one assisted by Zed), Mid Four 1. Saves: Keeper Three 4,
-- Keeper Five 2. MOTM Zed, Best Defender Keeper Three. Nobody keeps a clean sheet.
select lives_ok($$
  select public.save_team_sheet('d5200000-0000-0000-0000-000000000001', 'c5200000-0000-0000-0000-000000000001', array[11, 12, 1]);
  select public.save_team_sheet('d5200000-0000-0000-0000-000000000001', 'c5200000-0000-0000-0000-000000000002', array[8, 1]);
  select public.start_match('d5200000-0000-0000-0000-000000000001');
  select public.record_event('d5200000-0000-0000-0000-000000000001', 'c5200000-0000-0000-0000-000000000001', 'goal', 'b5200000-0000-0000-0000-000000000011');
  select public.record_event('d5200000-0000-0000-0000-000000000001', 'c5200000-0000-0000-0000-000000000001', 'goal', 'b5200000-0000-0000-0000-000000000011');
  select public.record_event('d5200000-0000-0000-0000-000000000001', 'c5200000-0000-0000-0000-000000000001', 'goal', 'b5200000-0000-0000-0000-000000000012', 'b5200000-0000-0000-0000-000000000011');
  select public.record_event('d5200000-0000-0000-0000-000000000001', 'c5200000-0000-0000-0000-000000000001', 'goal', 'b5200000-0000-0000-0000-000000000012');
  select public.record_event('d5200000-0000-0000-0000-000000000001', 'c5200000-0000-0000-0000-000000000002', 'goal', 'b5200000-0000-0000-0000-000000000021');
  select public.finish_match('d5200000-0000-0000-0000-000000000001', '{
    "saves": [{"person_id": "b5200000-0000-0000-0000-000000000013", "saves": 4}, {"person_id": "b5200000-0000-0000-0000-000000000022", "saves": 2}],
    "motm": "b5200000-0000-0000-0000-000000000011", "best_defender": "b5200000-0000-0000-0000-000000000013"
  }');
  $$, 'the match is played and confirmed, 4-1');
reset role;

-- ---------------------------------------------------------------- leaderboards
select results_eq(
  $$ select person_id, team_id, value, rank, sort_order from public.v_leaderboards
     where tournament_id = 'e5200000-0000-0000-0000-000000000001' and category = 'goals' order by sort_order $$,
  $$ values
     ('b5200000-0000-0000-0000-000000000012'::uuid, 'c5200000-0000-0000-0000-000000000001'::uuid, 2, 1, 1),
     ('b5200000-0000-0000-0000-000000000011'::uuid, 'c5200000-0000-0000-0000-000000000001'::uuid, 2, 1, 2),
     ('b5200000-0000-0000-0000-000000000021'::uuid, 'c5200000-0000-0000-0000-000000000002'::uuid, 1, 3, 3) $$,
  'top scorers: equal goals share the rank and are listed by name (Aaron before Zed); the next rank is 3');
select results_eq(
  $$ select category, person_id, value, rank from public.v_leaderboards
     where tournament_id = 'e5200000-0000-0000-0000-000000000001' and category <> 'goals' order by category, sort_order $$,
  $$ values
     ('assists', 'b5200000-0000-0000-0000-000000000011'::uuid, 1, 1),
     ('best_defender', 'b5200000-0000-0000-0000-000000000013'::uuid, 1, 1),
     ('motm', 'b5200000-0000-0000-0000-000000000011'::uuid, 1, 1),
     ('saves', 'b5200000-0000-0000-0000-000000000013'::uuid, 4, 1),
     ('saves', 'b5200000-0000-0000-0000-000000000022'::uuid, 2, 2) $$,
  'the other categories list only players above 0 (no clean sheets, so no clean-sheet rows)');
set local role anon;
select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.v_leaderboards where tournament_id = 'e5200000-0000-0000-0000-000000000001'), 8, 'a visitor reads the leaderboards');
reset role;

-- ---------------------------------------------------------------- player teams
update public.teams set status = 'archived' where id = 'c5200000-0000-0000-0000-000000000006';
set local role anon;
select set_config('request.jwt.claims', '', true);
select results_eq(
  $$ select current_team_id, previous_team_ids from public.v_player_teams where person_id = 'b5200000-0000-0000-0000-000000000011' $$,
  $$ values ('c5200000-0000-0000-0000-000000000001'::uuid,
             array['c5200000-0000-0000-0000-000000000005', 'c5200000-0000-0000-0000-000000000002']::uuid[]) $$,
  'previous teams: most recently left first, each once, never the current team, archived teams left out');
select results_eq(
  $$ select current_team_id, previous_team_ids from public.v_player_teams where person_id = 'b5200000-0000-0000-0000-0000000000e0' $$,
  $$ values (null::uuid, '{}'::uuid[]) $$,
  'someone who never played for a team: no current team, an empty list');
select results_eq(
  $$ select current_team_id, previous_team_ids from public.v_player_teams where person_id = 'b5200000-0000-0000-0000-000000000012' $$,
  $$ values ('c5200000-0000-0000-0000-000000000001'::uuid, '{}'::uuid[]) $$,
  'a player with only a current team');
reset role;

-- He leaves Home FC: it becomes his most recent previous team.
update public.team_members set left_at = now(), end_reason = 'left'
where person_id = 'b5200000-0000-0000-0000-000000000011' and left_at is null;
set local role anon;
select set_config('request.jwt.claims', '', true);
select results_eq(
  $$ select current_team_id, previous_team_ids from public.v_player_teams where person_id = 'b5200000-0000-0000-0000-000000000011' $$,
  $$ values (null::uuid, array['c5200000-0000-0000-0000-000000000001', 'c5200000-0000-0000-0000-000000000005', 'c5200000-0000-0000-0000-000000000002']::uuid[]) $$,
  'after leaving, the team he just left comes first');
reset role;

update public.people set deleted_at = now() where id = 'b5200000-0000-0000-0000-000000000021';
select is((select count(*)::int from public.v_player_teams where person_id = 'b5200000-0000-0000-0000-000000000021'), 0, 'a deleted person has no row');
select is((select count(*)::int from public.v_leaderboards where person_id = 'b5200000-0000-0000-0000-000000000021'), 0, 'and drops off the leaderboards');

select * from finish();
rollback;
