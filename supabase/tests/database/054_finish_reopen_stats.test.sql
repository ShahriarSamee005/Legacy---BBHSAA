-- Step 4.1: finishing and reopening a match recalculates ratings and bumps card_version for everyone
-- on its sheets (schema.md 4.1 "card_version bumps", 4.6 "When ratings and cards update"; Gate 4:
-- "reopen a match, change a goal scorer → stats, standings, ratings and the cached card all update").
-- Same three matches as 053 (its hand sheet), then M3 is reopened, its goal given to Away Mid and
-- Home Mid dropped from the sheet:
--   M3' ad 2 + CS 4 + MOTM 3 = 9 → total 19 → 50 + 76/8 = 59.5 → 60
--       am 2 + MID goal 5 + BDF 3 = 10 → total 14 → 50 + 56/8 = 57
--       hm no longer on the sheet → 1 appearance, 4 points
begin;
select plan(13);

-- ---------------------------------------------------------------- setup (as postgres)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a5400000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x54@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a5400000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b5400000-0000-0000-0000-0000000000e0', 'a5400000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b5400000-0000-0000-0000-000000000011', null, 'Home Keeper', 2005),
  ('b5400000-0000-0000-0000-000000000012', null, 'Home Forward', 2006),
  ('b5400000-0000-0000-0000-000000000013', null, 'Home Mid', 2007),
  ('b5400000-0000-0000-0000-000000000021', null, 'Away Back', 2005),
  ('b5400000-0000-0000-0000-000000000022', null, 'Away Mid', 2006),
  ('b5400000-0000-0000-0000-000000000031', null, 'Bystander', 2009);
insert into public.football_profiles (person_id, position) values
  ('b5400000-0000-0000-0000-0000000000e0', 'MID'),
  ('b5400000-0000-0000-0000-000000000011', 'GK'), ('b5400000-0000-0000-0000-000000000012', 'FWD'),
  ('b5400000-0000-0000-0000-000000000013', 'MID'),
  ('b5400000-0000-0000-0000-000000000021', 'DEF'), ('b5400000-0000-0000-0000-000000000022', 'MID'),
  ('b5400000-0000-0000-0000-000000000031', 'MID');
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c5400000-0000-0000-0000-000000000001', 'Home FC', 'HFC', 'active', 'b5400000-0000-0000-0000-0000000000e0'),
  ('c5400000-0000-0000-0000-000000000002', 'Away FC', 'AFC', 'active', 'b5400000-0000-0000-0000-0000000000e0');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c5400000-0000-0000-0000-000000000001', 'b5400000-0000-0000-0000-000000000011', 1),
  ('c5400000-0000-0000-0000-000000000001', 'b5400000-0000-0000-0000-000000000012', 9),
  ('c5400000-0000-0000-0000-000000000001', 'b5400000-0000-0000-0000-000000000013', 3),
  ('c5400000-0000-0000-0000-000000000002', 'b5400000-0000-0000-0000-000000000021', 4),
  ('c5400000-0000-0000-0000-000000000002', 'b5400000-0000-0000-0000-000000000022', 8),
  ('c5400000-0000-0000-0000-000000000002', 'b5400000-0000-0000-0000-000000000031', 10);
insert into public.tournaments (id, name, slug, season_year, status, players_on_field, squad_size) values
  ('e5400000-0000-0000-0000-000000000001', 'Reopen Cup', 'reopen-cup-54', 2026, 'upcoming', 2, 3);
insert into public.tournament_teams (tournament_id, team_id) values
  ('e5400000-0000-0000-0000-000000000001', 'c5400000-0000-0000-0000-000000000001'),
  ('e5400000-0000-0000-0000-000000000001', 'c5400000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f5400000-0000-0000-0000-000000000001', 'e5400000-0000-0000-0000-000000000001', 'League', 'league', 1);
insert into public.groups (id, stage_id, name) values
  ('f5400000-0000-0000-0000-00000000000a', 'f5400000-0000-0000-0000-000000000001', 'Table');
insert into public.group_teams (group_id, team_id) values
  ('f5400000-0000-0000-0000-00000000000a', 'c5400000-0000-0000-0000-000000000001'),
  ('f5400000-0000-0000-0000-00000000000a', 'c5400000-0000-0000-0000-000000000002');
insert into public.matches (id, tournament_id, stage_id, group_id, round_label, home_team_id, away_team_id)
select ('d5400000-0000-0000-0000-00000000000' || n)::uuid, 'e5400000-0000-0000-0000-000000000001', 'f5400000-0000-0000-0000-000000000001',
       'f5400000-0000-0000-0000-00000000000a', 'Matchday ' || n, 'c5400000-0000-0000-0000-000000000001', 'c5400000-0000-0000-0000-000000000002'
from generate_series(1, 3) n;

-- card_version before anything is played
create temp table v0 as
select person_id, card_version from public.football_profiles where person_id::text like 'b5400000-%';
create function pg_temp.bumps(p_person uuid) returns integer language sql as $$
  select fp.card_version - v0.card_version from public.football_profiles fp join v0 using (person_id) where fp.person_id = p_person
$$;
grant select on v0 to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5400000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);

-- M1: kickoff and events don't touch the cards; full time does, for everyone on the sheets.
select lives_ok($$
  select public.save_team_sheet('d5400000-0000-0000-0000-000000000001', 'c5400000-0000-0000-0000-000000000001', array[1, 9, 3]);
  select public.save_team_sheet('d5400000-0000-0000-0000-000000000001', 'c5400000-0000-0000-0000-000000000002', array[4, 8]);
  select public.start_match('d5400000-0000-0000-0000-000000000001');
  select public.record_event('d5400000-0000-0000-0000-000000000001', 'c5400000-0000-0000-0000-000000000001', 'goal', 'b5400000-0000-0000-0000-000000000012', 'b5400000-0000-0000-0000-000000000013');
  select public.record_event('d5400000-0000-0000-0000-000000000001', 'c5400000-0000-0000-0000-000000000001', 'goal', 'b5400000-0000-0000-0000-000000000012');
  select public.record_event('d5400000-0000-0000-0000-000000000001', 'c5400000-0000-0000-0000-000000000002', 'yellow_card', 'b5400000-0000-0000-0000-000000000021');
  $$, 'M1 kicks off with events');
reset role;
select is((select sum(pg_temp.bumps(person_id))::int from v0), 0, 'sheets, kickoff and events leave every card as it was');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5400000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok($$
  select public.finish_match('d5400000-0000-0000-0000-000000000001', '{
    "saves": [{"person_id": "b5400000-0000-0000-0000-000000000011", "saves": 5}],
    "motm": "b5400000-0000-0000-0000-000000000012", "best_defender": "b5400000-0000-0000-0000-000000000021"}');
  $$, 'M1 is confirmed');
reset role;
select results_eq(
  $$ select person_id, pg_temp.bumps(person_id) from v0 where person_id <> 'b5400000-0000-0000-0000-0000000000e0' order by person_id $$,
  $$ values
     ('b5400000-0000-0000-0000-000000000011'::uuid, 1), ('b5400000-0000-0000-0000-000000000012'::uuid, 1),
     ('b5400000-0000-0000-0000-000000000013'::uuid, 1), ('b5400000-0000-0000-0000-000000000021'::uuid, 1),
     ('b5400000-0000-0000-0000-000000000022'::uuid, 1), ('b5400000-0000-0000-0000-000000000031'::uuid, 0) $$,
  'full time bumps each card on the sheets once; a squad player who wasn''t on a sheet keeps his');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5400000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok($$
  select public.save_team_sheet('d5400000-0000-0000-0000-000000000002', 'c5400000-0000-0000-0000-000000000001', array[1, 9, 3]);
  select public.save_team_sheet('d5400000-0000-0000-0000-000000000002', 'c5400000-0000-0000-0000-000000000002', array[4, 8]);
  select public.start_match('d5400000-0000-0000-0000-000000000002');
  select public.record_event('d5400000-0000-0000-0000-000000000002', 'c5400000-0000-0000-0000-000000000001', 'goal', 'b5400000-0000-0000-0000-000000000012');
  select public.record_event('d5400000-0000-0000-0000-000000000002', 'c5400000-0000-0000-0000-000000000001', 'own_goal', 'b5400000-0000-0000-0000-000000000011');
  select public.record_event('d5400000-0000-0000-0000-000000000002', 'c5400000-0000-0000-0000-000000000002', 'red_card', 'b5400000-0000-0000-0000-000000000021');
  select public.finish_match('d5400000-0000-0000-0000-000000000002', '{
    "not_appeared": ["b5400000-0000-0000-0000-000000000013"],
    "saves": [{"person_id": "b5400000-0000-0000-0000-000000000011", "saves": 1}],
    "clean_sheet_overrides": [{"person_id": "b5400000-0000-0000-0000-000000000021", "value": true}],
    "motm": "b5400000-0000-0000-0000-000000000012", "best_defender": "b5400000-0000-0000-0000-000000000021"}');

  select public.save_team_sheet('d5400000-0000-0000-0000-000000000003', 'c5400000-0000-0000-0000-000000000001', array[1, 9, 3]);
  select public.save_team_sheet('d5400000-0000-0000-0000-000000000003', 'c5400000-0000-0000-0000-000000000002', array[4, 8]);
  select public.start_match('d5400000-0000-0000-0000-000000000003');
  select public.record_event('d5400000-0000-0000-0000-000000000003', 'c5400000-0000-0000-0000-000000000002', 'goal', 'b5400000-0000-0000-0000-000000000021', 'b5400000-0000-0000-0000-000000000022');
  select public.finish_match('d5400000-0000-0000-0000-000000000003', '{
    "saves": [{"person_id": "b5400000-0000-0000-0000-000000000011", "saves": 3}],
    "motm": "b5400000-0000-0000-0000-000000000021", "best_defender": "b5400000-0000-0000-0000-000000000022"}');
  $$, 'M2 and M3 are played and confirmed');
select results_eq(
  $$ select person_id, appearances, rating from public.football_ratings where person_id::text like 'b5400000-0000-0000-0000-0000000000__' order by person_id $$,
  $$ values
     ('b5400000-0000-0000-0000-000000000011'::uuid, 3, 56::smallint), ('b5400000-0000-0000-0000-000000000012'::uuid, 3, 62::smallint),
     ('b5400000-0000-0000-0000-000000000013'::uuid, 2, null::smallint), ('b5400000-0000-0000-0000-000000000021'::uuid, 3, 63::smallint),
     ('b5400000-0000-0000-0000-000000000022'::uuid, 3, 56::smallint) $$,
  'the ratings match the 053 hand sheet');

-- ---------------------------------------------------------------- reopen M3
select lives_ok($$ select public.reopen_match('d5400000-0000-0000-0000-000000000003', 'The goal was Away Mid''s') $$, 'M3 is reopened');
select results_eq(
  $$ select person_id, appearances, total_points, rating from public.football_ratings
     where person_id::text like 'b5400000-0000-0000-0000-0000000000__' order by person_id $$,
  $$ values
     ('b5400000-0000-0000-0000-000000000011'::uuid, 2,  8::numeric, null::smallint), ('b5400000-0000-0000-0000-000000000012'::uuid, 2, 22::numeric, null::smallint),
     ('b5400000-0000-0000-0000-000000000013'::uuid, 1,  4::numeric, null::smallint), ('b5400000-0000-0000-0000-000000000021'::uuid, 2, 10::numeric, null::smallint),
     ('b5400000-0000-0000-0000-000000000022'::uuid, 2,  4::numeric, null::smallint) $$,
  'while M3 is live again, the ratings leave it out (back to NEW under three appearances)');

-- Correct it: the goal is Away Mid's, unassisted; Home Mid comes off the sheet. Confirm again.
select lives_ok($$
  select public.update_event((select id from public.match_events where match_id = 'd5400000-0000-0000-0000-000000000003' and type = 'goal'),
    'goal', 'b5400000-0000-0000-0000-000000000022', null);
  select public.save_team_sheet('d5400000-0000-0000-0000-000000000003', 'c5400000-0000-0000-0000-000000000001', array[1, 9]);
  select public.finish_match('d5400000-0000-0000-0000-000000000003', '{
    "saves": [{"person_id": "b5400000-0000-0000-0000-000000000011", "saves": 3}],
    "motm": "b5400000-0000-0000-0000-000000000021", "best_defender": "b5400000-0000-0000-0000-000000000022"}');
  $$, 'the scorer is changed, Home Mid is dropped, M3 is confirmed again');
select results_eq(
  $$ select person_id, appearances, total_points, rating from public.football_ratings
     where person_id::text like 'b5400000-0000-0000-0000-0000000000__' order by person_id $$,
  $$ values
     ('b5400000-0000-0000-0000-000000000011'::uuid, 3, 11::numeric, 56::smallint), ('b5400000-0000-0000-0000-000000000012'::uuid, 3, 24::numeric, 62::smallint),
     ('b5400000-0000-0000-0000-000000000013'::uuid, 1,  4::numeric, null::smallint), ('b5400000-0000-0000-0000-000000000021'::uuid, 3, 19::numeric, 60::smallint),
     ('b5400000-0000-0000-0000-000000000022'::uuid, 3, 14::numeric, 57::smallint) $$,
  'the ratings follow the correction (59.5 → 60, 57); the dropped player keeps only his other match');
select results_eq(
  $$ select person_id, goals, assists from public.v_player_career_stats
     where person_id in ('b5400000-0000-0000-0000-000000000021', 'b5400000-0000-0000-0000-000000000022') order by person_id $$,
  $$ values ('b5400000-0000-0000-0000-000000000021'::uuid, 0, 0), ('b5400000-0000-0000-0000-000000000022'::uuid, 1, 0) $$,
  'and so do the career stats');
select results_eq(
  $$ select team_id, points from public.v_standings where group_id = 'f5400000-0000-0000-0000-00000000000a' order by sort_order $$,
  $$ values ('c5400000-0000-0000-0000-000000000001'::uuid, 4), ('c5400000-0000-0000-0000-000000000002'::uuid, 4) $$,
  'and the standings (W, D, L each)');
reset role;

-- M1 + M2 + M3 + reopen + M3 again; Home Mid was on M3's sheet until after the reopen.
select results_eq(
  $$ select person_id, pg_temp.bumps(person_id) from v0 where person_id <> 'b5400000-0000-0000-0000-0000000000e0' order by person_id $$,
  $$ values
     ('b5400000-0000-0000-0000-000000000011'::uuid, 5), ('b5400000-0000-0000-0000-000000000012'::uuid, 5),
     ('b5400000-0000-0000-0000-000000000013'::uuid, 4), ('b5400000-0000-0000-0000-000000000021'::uuid, 5),
     ('b5400000-0000-0000-0000-000000000022'::uuid, 5), ('b5400000-0000-0000-0000-000000000031'::uuid, 0) $$,
  'every finish and reopen bumped the cards of the players then on the sheets, so no old card image is served');

select * from finish();
rollback;
