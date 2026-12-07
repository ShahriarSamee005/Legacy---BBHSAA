-- Step 4.1: ratings (prd.md 6.4; schema.md 4.6, 6): rating_config (seeded weights, validation, who
-- may change it), football_ratings (hand-calculated ratings over three matches, "NEW" under three
-- appearances, halves rounded away from zero, floor and cap), and what other users can't do.
--
-- Hand sheet (start 2 / sub 1, goal GK-DEF 6 MID 5 FWD 4, assist 3, clean sheet 4, +1 per 2 saves
-- in a match, MOTM 3, BDF 3, yellow -1, red -3, own goal -2; rating = 50 + 4 × total / (apps + 5)):
--   M1 Home 2-0 Away   hk  2 + CS 4 + 5 saves 2           =  8
--                      hf  2 + 2 goals 8 + MOTM 3          = 13
--                      hm  sub 1 + assist 3                =  4
--                      ad  2 + yellow -1 + BDF 3           =  4
--                      am  2                               =  2
--   M2 Home 1-1 Away   hk  2 + own goal -2 + 1 save 0      =  0
--   (hm didn't play)   hf  2 + goal 4 + MOTM 3             =  9
--                      ad  2 + red -3 + CS override 4 + BDF 3 = 6
--                      am  2                               =  2
--   M3 Home 0-1 Away   hk  2 + 3 saves 1                   =  3
--                      hf  2                               =  2
--                      hm  sub 1                           =  1
--                      ad  2 + DEF goal 6 + CS 4 + MOTM 3  = 15
--                      am  2 + assist 3 + BDF 3            =  8
--   Totals             hk 11 → 50 + 44/8 = 55.5 → 56     hf 24 → 50 + 96/8 = 62
--                      hm  5 in 2 apps → NEW             ad 25 → 50 + 100/8 = 62.5 → 63
--                      am 12 → 50 + 48/8 = 56
begin;
select plan(25);

-- ---------------------------------------------------------------- setup (as postgres)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a5300000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x53@example.com', '{}', '{}', now(), now()),
  ('a5300000-0000-0000-0000-000000000099', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k53@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a5300000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b5300000-0000-0000-0000-0000000000e0', 'a5300000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b5300000-0000-0000-0000-000000000099', 'a5300000-0000-0000-0000-000000000099', 'Player K', 2001),
  ('b5300000-0000-0000-0000-000000000011', null, 'Home Keeper', 2005),
  ('b5300000-0000-0000-0000-000000000012', null, 'Home Forward', 2006),
  ('b5300000-0000-0000-0000-000000000013', null, 'Home Mid', 2007),
  ('b5300000-0000-0000-0000-000000000021', null, 'Away Back', 2005),
  ('b5300000-0000-0000-0000-000000000022', null, 'Away Mid', 2006);
insert into public.football_profiles (person_id, position) values
  ('b5300000-0000-0000-0000-0000000000e0', 'MID'), ('b5300000-0000-0000-0000-000000000099', 'MID'),
  ('b5300000-0000-0000-0000-000000000011', 'GK'), ('b5300000-0000-0000-0000-000000000012', 'FWD'),
  ('b5300000-0000-0000-0000-000000000013', 'MID'),
  ('b5300000-0000-0000-0000-000000000021', 'DEF'), ('b5300000-0000-0000-0000-000000000022', 'MID');
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c5300000-0000-0000-0000-000000000001', 'Home FC', 'HFC', 'active', 'b5300000-0000-0000-0000-0000000000e0'),
  ('c5300000-0000-0000-0000-000000000002', 'Away FC', 'AFC', 'active', 'b5300000-0000-0000-0000-0000000000e0');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c5300000-0000-0000-0000-000000000001', 'b5300000-0000-0000-0000-000000000011', 1),
  ('c5300000-0000-0000-0000-000000000001', 'b5300000-0000-0000-0000-000000000012', 9),
  ('c5300000-0000-0000-0000-000000000001', 'b5300000-0000-0000-0000-000000000013', 3),
  ('c5300000-0000-0000-0000-000000000002', 'b5300000-0000-0000-0000-000000000021', 4),
  ('c5300000-0000-0000-0000-000000000002', 'b5300000-0000-0000-0000-000000000022', 8);
insert into public.tournaments (id, name, slug, season_year, status, players_on_field, squad_size) values
  ('e5300000-0000-0000-0000-000000000001', 'Rating Cup', 'rating-cup-53', 2026, 'upcoming', 2, 3);
insert into public.tournament_teams (tournament_id, team_id) values
  ('e5300000-0000-0000-0000-000000000001', 'c5300000-0000-0000-0000-000000000001'),
  ('e5300000-0000-0000-0000-000000000001', 'c5300000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f5300000-0000-0000-0000-000000000001', 'e5300000-0000-0000-0000-000000000001', 'League', 'league', 1);
insert into public.groups (id, stage_id, name) values
  ('f5300000-0000-0000-0000-00000000000a', 'f5300000-0000-0000-0000-000000000001', 'Table');
insert into public.group_teams (group_id, team_id) values
  ('f5300000-0000-0000-0000-00000000000a', 'c5300000-0000-0000-0000-000000000001'),
  ('f5300000-0000-0000-0000-00000000000a', 'c5300000-0000-0000-0000-000000000002');
insert into public.matches (id, tournament_id, stage_id, group_id, round_label, home_team_id, away_team_id)
select ('d5300000-0000-0000-0000-00000000000' || n)::uuid, 'e5300000-0000-0000-0000-000000000001', 'f5300000-0000-0000-0000-000000000001',
       'f5300000-0000-0000-0000-00000000000a', 'Matchday ' || n, 'c5300000-0000-0000-0000-000000000001', 'c5300000-0000-0000-0000-000000000002'
from generate_series(1, 3) n;

-- ---------------------------------------------------------------- rating_config
select is((select weights from public.rating_config where sport = 'football'), '{
  "start": 2, "sub": 1, "goal": {"GK": 6, "DEF": 6, "MID": 5, "FWD": 4},
  "assist": 3, "clean_sheet": 4, "saves_per_point": 2, "motm": 3, "best_defender": 3,
  "yellow": -1, "red": -3, "own_goal": -2, "base": 50, "scale": 4, "confidence_k": 5,
  "min_apps": 3, "floor": 40, "cap": 99}'::jsonb, 'football starts with the prd.md 6.4 weights');
select throws_ok($$ update public.rating_config set weights = weights - 'red' where sport = 'football' $$, '23514', null, 'a missing weight is refused');
select throws_ok($$ update public.rating_config set weights = jsonb_set(weights, '{goal,MID}', '"five"') where sport = 'football' $$, '23514', null, 'a weight must be a number');
select throws_ok($$ update public.rating_config set weights = jsonb_set(weights, '{saves_per_point}', '0') where sport = 'football' $$, '23514', null, 'saves per point is at least 1');
select throws_ok($$ update public.rating_config set weights = jsonb_set(weights, '{min_apps}', '2.5') where sport = 'football' $$, '23514', null, 'minimum appearances is a whole number');
select throws_ok($$ update public.rating_config set weights = jsonb_set(weights, '{floor}', '100') where sport = 'football' $$, '23514', null, 'the floor can''t be above the cap');

-- Other users
set local role anon;
select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.rating_config), 1, 'a visitor reads the weights');
select throws_ok($$ update public.rating_config set weights = jsonb_set(weights, '{goal,FWD}', '10') $$, '42501', null, 'a visitor can''t change them');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5300000-0000-0000-0000-000000000099", "role": "authenticated"}', true);
update public.rating_config set weights = jsonb_set(weights, '{goal,FWD}', '10');
select is((select (weights -> 'goal' ->> 'FWD')::int from public.rating_config where sport = 'football'), 4, 'a player''s update changes nothing (RLS)');
select throws_ok($$ insert into public.football_ratings (person_id, appearances, total_points, rating) values ('b5300000-0000-0000-0000-000000000099', 9, 900, 99) $$,
  '42501', null, 'a player can''t write his own rating');
select throws_ok($$ select private.recalc_ratings(array['b5300000-0000-0000-0000-000000000099'::uuid]) $$, '42501', null, 'nor call recalc_ratings');
reset role;

-- The admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5300000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
update public.rating_config set weights = jsonb_set(weights, '{goal,FWD}', '5');
select results_eq(
  $$ select (weights -> 'goal' ->> 'FWD')::int, updated_by from public.rating_config where sport = 'football' $$,
  $$ values (5, 'a5300000-0000-0000-0000-0000000000e0'::uuid) $$,
  'an admin changes a weight; who did it is stamped');
update public.rating_config set weights = jsonb_set(weights, '{goal,FWD}', '4');
select throws_ok($$ update public.rating_config set sport = 'cricket' $$, '42501', null, 'only the weights can change');
select throws_ok($$ insert into public.rating_config (sport, weights) select 'cricket', weights from public.rating_config $$, '42501', null, 'no new rows');
select throws_ok($$ delete from public.rating_config $$, '42501', null, 'and none deleted');

-- ---------------------------------------------------------------- three matches, rated
select lives_ok($$
  select public.save_team_sheet('d5300000-0000-0000-0000-000000000001', 'c5300000-0000-0000-0000-000000000001', array[1, 9, 3]);
  select public.save_team_sheet('d5300000-0000-0000-0000-000000000001', 'c5300000-0000-0000-0000-000000000002', array[4, 8]);
  select public.start_match('d5300000-0000-0000-0000-000000000001');
  select public.record_event('d5300000-0000-0000-0000-000000000001', 'c5300000-0000-0000-0000-000000000001', 'goal', 'b5300000-0000-0000-0000-000000000012', 'b5300000-0000-0000-0000-000000000013');
  select public.record_event('d5300000-0000-0000-0000-000000000001', 'c5300000-0000-0000-0000-000000000001', 'goal', 'b5300000-0000-0000-0000-000000000012');
  select public.record_event('d5300000-0000-0000-0000-000000000001', 'c5300000-0000-0000-0000-000000000002', 'yellow_card', 'b5300000-0000-0000-0000-000000000021');
  select public.finish_match('d5300000-0000-0000-0000-000000000001', '{
    "saves": [{"person_id": "b5300000-0000-0000-0000-000000000011", "saves": 5}],
    "motm": "b5300000-0000-0000-0000-000000000012", "best_defender": "b5300000-0000-0000-0000-000000000021"}');

  select public.save_team_sheet('d5300000-0000-0000-0000-000000000002', 'c5300000-0000-0000-0000-000000000001', array[1, 9, 3]);
  select public.save_team_sheet('d5300000-0000-0000-0000-000000000002', 'c5300000-0000-0000-0000-000000000002', array[4, 8]);
  select public.start_match('d5300000-0000-0000-0000-000000000002');
  select public.record_event('d5300000-0000-0000-0000-000000000002', 'c5300000-0000-0000-0000-000000000001', 'goal', 'b5300000-0000-0000-0000-000000000012');
  select public.record_event('d5300000-0000-0000-0000-000000000002', 'c5300000-0000-0000-0000-000000000001', 'own_goal', 'b5300000-0000-0000-0000-000000000011');
  select public.record_event('d5300000-0000-0000-0000-000000000002', 'c5300000-0000-0000-0000-000000000002', 'red_card', 'b5300000-0000-0000-0000-000000000021');
  select public.finish_match('d5300000-0000-0000-0000-000000000002', '{
    "not_appeared": ["b5300000-0000-0000-0000-000000000013"],
    "saves": [{"person_id": "b5300000-0000-0000-0000-000000000011", "saves": 1}],
    "clean_sheet_overrides": [{"person_id": "b5300000-0000-0000-0000-000000000021", "value": true}],
    "motm": "b5300000-0000-0000-0000-000000000012", "best_defender": "b5300000-0000-0000-0000-000000000021"}');
  $$, 'M1 and M2 are played and confirmed');
select results_eq(
  $$ select person_id, appearances, total_points, rating from public.football_ratings
     where person_id::text like 'b5300000-0000-0000-0000-0000000000__' order by person_id $$,
  $$ values
     ('b5300000-0000-0000-0000-000000000011'::uuid, 2,  8::numeric, null::smallint),
     ('b5300000-0000-0000-0000-000000000012'::uuid, 2, 22::numeric, null::smallint),
     ('b5300000-0000-0000-0000-000000000013'::uuid, 1,  4::numeric, null::smallint),
     ('b5300000-0000-0000-0000-000000000021'::uuid, 2, 10::numeric, null::smallint),
     ('b5300000-0000-0000-0000-000000000022'::uuid, 2,  4::numeric, null::smallint) $$,
  'after two matches the points are counted but every card still says NEW');
select lives_ok($$
  select public.save_team_sheet('d5300000-0000-0000-0000-000000000003', 'c5300000-0000-0000-0000-000000000001', array[1, 9, 3]);
  select public.save_team_sheet('d5300000-0000-0000-0000-000000000003', 'c5300000-0000-0000-0000-000000000002', array[4, 8]);
  select public.start_match('d5300000-0000-0000-0000-000000000003');
  select public.record_event('d5300000-0000-0000-0000-000000000003', 'c5300000-0000-0000-0000-000000000002', 'goal', 'b5300000-0000-0000-0000-000000000021', 'b5300000-0000-0000-0000-000000000022');
  select public.finish_match('d5300000-0000-0000-0000-000000000003', '{
    "saves": [{"person_id": "b5300000-0000-0000-0000-000000000011", "saves": 3}],
    "motm": "b5300000-0000-0000-0000-000000000021", "best_defender": "b5300000-0000-0000-0000-000000000022"}');
  $$, 'M3 is played and confirmed');
select results_eq(
  $$ select person_id, appearances, total_points, rating from public.football_ratings
     where person_id::text like 'b5300000-0000-0000-0000-0000000000__' order by person_id $$,
  $$ values
     ('b5300000-0000-0000-0000-000000000011'::uuid, 3, 11::numeric, 56::smallint),
     ('b5300000-0000-0000-0000-000000000012'::uuid, 3, 24::numeric, 62::smallint),
     ('b5300000-0000-0000-0000-000000000013'::uuid, 2,  5::numeric, null::smallint),
     ('b5300000-0000-0000-0000-000000000021'::uuid, 3, 25::numeric, 63::smallint),
     ('b5300000-0000-0000-0000-000000000022'::uuid, 3, 12::numeric, 56::smallint) $$,
  'after three matches the ratings match the hand sheet (55.5 → 56 and 62.5 → 63; Home Mid still NEW)');
select is((select count(*)::int from public.football_ratings where person_id = 'b5300000-0000-0000-0000-000000000099'), 0,
  'a player with no appearance has no rating row');
reset role;

-- ---------------------------------------------------------------- floor and cap (recalculated by hand, as postgres)
update public.rating_config set weights = jsonb_set(weights, '{scale}', '100') where sport = 'football';
select private.recalc_ratings(array['b5300000-0000-0000-0000-000000000012'::uuid, 'b5300000-0000-0000-0000-000000000013'::uuid]);
select is((select rating from public.football_ratings where person_id = 'b5300000-0000-0000-0000-000000000012'), 99::smallint, 'a rating stops at the cap');
select is((select rating from public.football_ratings where person_id = 'b5300000-0000-0000-0000-000000000013'), null::smallint, 'NEW stays NEW whatever the weights');
update public.rating_config set weights = jsonb_set(jsonb_set(weights, '{scale}', '4'), '{base}', '0') where sport = 'football';
select private.recalc_ratings(array['b5300000-0000-0000-0000-000000000012'::uuid]);
select is((select rating from public.football_ratings where person_id = 'b5300000-0000-0000-0000-000000000012'), 40::smallint, 'and never drops below the floor');
update public.rating_config set weights = jsonb_set(weights, '{base}', '50') where sport = 'football';
select private.recalc_ratings(array['b5300000-0000-0000-0000-000000000012'::uuid]);
select is((select rating from public.football_ratings where person_id = 'b5300000-0000-0000-0000-000000000012'), 62::smallint, 'back to the starting weights, back to 62');

-- Visitors read ratings, but not a deleted person's.
update public.people set deleted_at = now() where id = 'b5300000-0000-0000-0000-000000000022';
set local role anon;
select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.football_ratings where person_id::text like 'b5300000-0000-0000-0000-0000000000__'), 4,
  'a visitor reads the ratings, except a deleted person''s');
reset role;

select * from finish();
rollback;
