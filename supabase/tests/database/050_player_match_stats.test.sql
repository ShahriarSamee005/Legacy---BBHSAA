-- Step 4.1: per-match player stats and totals (schema.md 5; prd.md 6.2, 6.3):
-- v_match_conceded, v_player_match_stats (clean-sheet rule + overrides, own goals, cards, saves,
-- awards, W/D/L, wins incl. a shootout), v_player_career_stats, v_player_tournament_stats.
-- Only finished matches count, shootout goals never do, deleted people and drafts don't show.
begin;
select plan(23);

-- ---------------------------------------------------------------- setup (as postgres)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a5000000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x50@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a5000000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b5000000-0000-0000-0000-0000000000e0', 'a5000000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b5000000-0000-0000-0000-000000000011', null, 'Home Keeper', 2005),
  ('b5000000-0000-0000-0000-000000000012', null, 'Home Back', 2006),
  ('b5000000-0000-0000-0000-000000000013', null, 'Home Mid', 2007),
  ('b5000000-0000-0000-0000-000000000014', null, 'Home Bench', 2008),
  ('b5000000-0000-0000-0000-000000000021', null, 'Away Keeper', 2005),
  ('b5000000-0000-0000-0000-000000000022', null, 'Away Forward', 2006),
  ('b5000000-0000-0000-0000-000000000023', null, 'Away Back', 2007);
insert into public.football_profiles (person_id, position) values
  ('b5000000-0000-0000-0000-0000000000e0', 'MID'),
  ('b5000000-0000-0000-0000-000000000011', 'GK'), ('b5000000-0000-0000-0000-000000000012', 'DEF'),
  ('b5000000-0000-0000-0000-000000000013', 'MID'), ('b5000000-0000-0000-0000-000000000014', 'MID'),
  ('b5000000-0000-0000-0000-000000000021', 'GK'), ('b5000000-0000-0000-0000-000000000022', 'FWD'),
  ('b5000000-0000-0000-0000-000000000023', 'DEF');
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c5000000-0000-0000-0000-000000000001', 'Home FC', 'HFC', 'active', 'b5000000-0000-0000-0000-0000000000e0'),
  ('c5000000-0000-0000-0000-000000000002', 'Away FC', 'AFC', 'active', 'b5000000-0000-0000-0000-0000000000e0');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c5000000-0000-0000-0000-000000000001', 'b5000000-0000-0000-0000-000000000011', 1),
  ('c5000000-0000-0000-0000-000000000001', 'b5000000-0000-0000-0000-000000000012', 2),
  ('c5000000-0000-0000-0000-000000000001', 'b5000000-0000-0000-0000-000000000013', 3),
  ('c5000000-0000-0000-0000-000000000001', 'b5000000-0000-0000-0000-000000000014', 4),
  ('c5000000-0000-0000-0000-000000000002', 'b5000000-0000-0000-0000-000000000021', 1),
  ('c5000000-0000-0000-0000-000000000002', 'b5000000-0000-0000-0000-000000000022', 9),
  ('c5000000-0000-0000-0000-000000000002', 'b5000000-0000-0000-0000-000000000023', 4);
insert into public.tournaments (id, name, slug, season_year, status, players_on_field, squad_size) values
  ('e5000000-0000-0000-0000-000000000001', 'Stats Cup', 'stats-cup-50', 2026, 'upcoming', 2, 4);
insert into public.tournament_teams (tournament_id, team_id) values
  ('e5000000-0000-0000-0000-000000000001', 'c5000000-0000-0000-0000-000000000001'),
  ('e5000000-0000-0000-0000-000000000001', 'c5000000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f5000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000001', 'Group stage', 'league', 1),
  ('f5000000-0000-0000-0000-000000000002', 'e5000000-0000-0000-0000-000000000001', 'Knockouts', 'knockout', 2);
insert into public.groups (id, stage_id, name) values
  ('f5000000-0000-0000-0000-00000000000a', 'f5000000-0000-0000-0000-000000000001', 'Group A');
insert into public.group_teams (group_id, team_id) values
  ('f5000000-0000-0000-0000-00000000000a', 'c5000000-0000-0000-0000-000000000001'),
  ('f5000000-0000-0000-0000-00000000000a', 'c5000000-0000-0000-0000-000000000002');
-- M1 league, M2 knockout (decided on penalties), M3 league (left live).
insert into public.matches (id, tournament_id, stage_id, group_id, round_no, round_label, home_team_id, away_team_id) values
  ('d5000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000001', 'f5000000-0000-0000-0000-000000000001', 'f5000000-0000-0000-0000-00000000000a', null, 'Matchday 1', 'c5000000-0000-0000-0000-000000000001', 'c5000000-0000-0000-0000-000000000002'),
  ('d5000000-0000-0000-0000-000000000002', 'e5000000-0000-0000-0000-000000000001', 'f5000000-0000-0000-0000-000000000002', null, 1, 'Final', 'c5000000-0000-0000-0000-000000000001', 'c5000000-0000-0000-0000-000000000002'),
  ('d5000000-0000-0000-0000-000000000003', 'e5000000-0000-0000-0000-000000000001', 'f5000000-0000-0000-0000-000000000001', 'f5000000-0000-0000-0000-00000000000a', null, 'Matchday 2', 'c5000000-0000-0000-0000-000000000002', 'c5000000-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);

-- M1: Home 2-0 Away. Home Mid (sub) scores, assisted by Home Back; Away Forward scores an own goal
-- and is booked; Away Back (sub) is sent off. Home Bench doesn't play. Overrides: Home Back loses
-- his clean sheet, Home Mid (a midfielder) is given one.
select lives_ok($$
  select public.save_team_sheet('d5000000-0000-0000-0000-000000000001', 'c5000000-0000-0000-0000-000000000001', array[1, 2, 3, 4]);
  select public.save_team_sheet('d5000000-0000-0000-0000-000000000001', 'c5000000-0000-0000-0000-000000000002', array[1, 9, 4]);
  select public.start_match('d5000000-0000-0000-0000-000000000001');
  select public.record_event('d5000000-0000-0000-0000-000000000001', 'c5000000-0000-0000-0000-000000000001', 'goal', 'b5000000-0000-0000-0000-000000000013', 'b5000000-0000-0000-0000-000000000012', 10);
  select public.record_event('d5000000-0000-0000-0000-000000000001', 'c5000000-0000-0000-0000-000000000002', 'own_goal', 'b5000000-0000-0000-0000-000000000022', null, 20);
  select public.record_event('d5000000-0000-0000-0000-000000000001', 'c5000000-0000-0000-0000-000000000002', 'yellow_card', 'b5000000-0000-0000-0000-000000000022', null, 21);
  select public.record_event('d5000000-0000-0000-0000-000000000001', 'c5000000-0000-0000-0000-000000000002', 'red_card', 'b5000000-0000-0000-0000-000000000023', null, 25);
  select public.finish_match('d5000000-0000-0000-0000-000000000001', '{
    "not_appeared": ["b5000000-0000-0000-0000-000000000014"],
    "saves": [{"person_id": "b5000000-0000-0000-0000-000000000011", "saves": 1}, {"person_id": "b5000000-0000-0000-0000-000000000021", "saves": 3}],
    "clean_sheet_overrides": [{"person_id": "b5000000-0000-0000-0000-000000000012", "value": false}, {"person_id": "b5000000-0000-0000-0000-000000000013", "value": true}],
    "motm": "b5000000-0000-0000-0000-000000000013", "best_defender": "b5000000-0000-0000-0000-000000000012"
  }');
  $$, 'M1 is played and confirmed, 2-0');

-- M2: 0-0, Away wins the shootout 5-4.
select lives_ok($$
  select public.save_team_sheet('d5000000-0000-0000-0000-000000000002', 'c5000000-0000-0000-0000-000000000001', array[1, 2, 3, 4]);
  select public.save_team_sheet('d5000000-0000-0000-0000-000000000002', 'c5000000-0000-0000-0000-000000000002', array[1, 9, 4]);
  select public.start_match('d5000000-0000-0000-0000-000000000002');
  select public.finish_match('d5000000-0000-0000-0000-000000000002', '{"not_appeared": ["b5000000-0000-0000-0000-000000000014"], "home_pens": 4, "away_pens": 5}');
  $$, 'M2 is decided on penalties');

-- M3: live, with a goal; it doesn't count yet.
select lives_ok($$
  select public.save_team_sheet('d5000000-0000-0000-0000-000000000003', 'c5000000-0000-0000-0000-000000000001', array[1, 2]);
  select public.save_team_sheet('d5000000-0000-0000-0000-000000000003', 'c5000000-0000-0000-0000-000000000002', array[1, 9]);
  select public.start_match('d5000000-0000-0000-0000-000000000003');
  select public.record_event('d5000000-0000-0000-0000-000000000003', 'c5000000-0000-0000-0000-000000000002', 'goal', 'b5000000-0000-0000-0000-000000000022', null, 5);
  $$, 'M3 is live with a goal');

-- ---------------------------------------------------------------- v_match_conceded
select results_eq(
  $$ select match_id, team_id, opponent_team_id, goals_for, conceded from public.v_match_conceded
     where tournament_id = 'e5000000-0000-0000-0000-000000000001' order by match_id, team_id $$,
  $$ values
     ('d5000000-0000-0000-0000-000000000001'::uuid, 'c5000000-0000-0000-0000-000000000001'::uuid, 'c5000000-0000-0000-0000-000000000002'::uuid, 2, 0),
     ('d5000000-0000-0000-0000-000000000001'::uuid, 'c5000000-0000-0000-0000-000000000002'::uuid, 'c5000000-0000-0000-0000-000000000001'::uuid, 0, 2),
     ('d5000000-0000-0000-0000-000000000002'::uuid, 'c5000000-0000-0000-0000-000000000001'::uuid, 'c5000000-0000-0000-0000-000000000002'::uuid, 0, 0),
     ('d5000000-0000-0000-0000-000000000002'::uuid, 'c5000000-0000-0000-0000-000000000002'::uuid, 'c5000000-0000-0000-0000-000000000001'::uuid, 0, 0) $$,
  'goals for and against per finished match: the own goal counts for Home, the shootout and the live match don''t count');

-- ---------------------------------------------------------------- v_player_match_stats, M1
select results_eq(
  $$ select person_id, team_id, position::text, is_starter, goals, assists, own_goals, yellows, reds, saves,
            clean_sheet, motm, best_defender, result, won
     from public.v_player_match_stats where match_id = 'd5000000-0000-0000-0000-000000000001' order by person_id $$,
  $$ values
     ('b5000000-0000-0000-0000-000000000011'::uuid, 'c5000000-0000-0000-0000-000000000001'::uuid, 'GK',  true,  0, 0, 0, 0, 0, 1, true,  false, false, 'W', true),
     ('b5000000-0000-0000-0000-000000000012'::uuid, 'c5000000-0000-0000-0000-000000000001'::uuid, 'DEF', true,  0, 1, 0, 0, 0, 0, false, false, true,  'W', true),
     ('b5000000-0000-0000-0000-000000000013'::uuid, 'c5000000-0000-0000-0000-000000000001'::uuid, 'MID', false, 1, 0, 0, 0, 0, 0, true,  true,  false, 'W', true),
     ('b5000000-0000-0000-0000-000000000021'::uuid, 'c5000000-0000-0000-0000-000000000002'::uuid, 'GK',  true,  0, 0, 0, 0, 0, 3, false, false, false, 'L', false),
     ('b5000000-0000-0000-0000-000000000022'::uuid, 'c5000000-0000-0000-0000-000000000002'::uuid, 'FWD', true,  0, 0, 1, 1, 0, 0, false, false, false, 'L', false),
     ('b5000000-0000-0000-0000-000000000023'::uuid, 'c5000000-0000-0000-0000-000000000002'::uuid, 'DEF', false, 0, 0, 0, 0, 1, 0, false, false, false, 'L', false) $$,
  'M1: events, saves, awards, the clean-sheet rule and both overrides; the unused sub has no row');
select is((select count(*)::int from public.v_player_match_stats where person_id = 'b5000000-0000-0000-0000-000000000014'), 0,
  'a sub who never played has no stats');
select results_eq(
  $$ select opponent_team_id, goals_for, goals_against, finished_at is not null from public.v_player_match_stats
     where match_id = 'd5000000-0000-0000-0000-000000000001' and person_id = 'b5000000-0000-0000-0000-000000000011' $$,
  $$ values ('c5000000-0000-0000-0000-000000000002'::uuid, 2, 0, true) $$,
  'the row carries the opponent, the score and when it finished');

-- ---------------------------------------------------------------- v_player_match_stats, M2 (shootout)
select results_eq(
  $$ select person_id, goals, clean_sheet, result, won from public.v_player_match_stats
     where match_id = 'd5000000-0000-0000-0000-000000000002' order by person_id $$,
  $$ values
     ('b5000000-0000-0000-0000-000000000011'::uuid, 0, true,  'D', false),
     ('b5000000-0000-0000-0000-000000000012'::uuid, 0, true,  'D', false),
     ('b5000000-0000-0000-0000-000000000013'::uuid, 0, false, 'D', false),
     ('b5000000-0000-0000-0000-000000000021'::uuid, 0, true,  'D', true),
     ('b5000000-0000-0000-0000-000000000022'::uuid, 0, false, 'D', true),
     ('b5000000-0000-0000-0000-000000000023'::uuid, 0, false, 'D', true) $$,
  'M2: a draw in normal time, the shootout winners get the win, shootout goals count for nobody, starting GK/DEF keep clean sheets');
select is((select count(*)::int from public.v_player_match_stats where match_id = 'd5000000-0000-0000-0000-000000000003'), 0,
  'a live match has no stats yet');

-- ---------------------------------------------------------------- career and tournament totals
select results_eq(
  $$ select person_id, appearances, starts, goals, assists, goals_plus_assists, clean_sheets, saves, motm, best_defender, wins, yellows, reds
     from public.v_player_career_stats
     where person_id in (select person_id from public.team_members where team_id in ('c5000000-0000-0000-0000-000000000001', 'c5000000-0000-0000-0000-000000000002'))
     order by person_id $$,
  $$ values
     ('b5000000-0000-0000-0000-000000000011'::uuid, 2, 2, 0, 0, 0, 2, 1, 0, 0, 1, 0, 0),
     ('b5000000-0000-0000-0000-000000000012'::uuid, 2, 2, 0, 1, 1, 1, 0, 0, 1, 1, 0, 0),
     ('b5000000-0000-0000-0000-000000000013'::uuid, 2, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0),
     ('b5000000-0000-0000-0000-000000000021'::uuid, 2, 2, 0, 0, 0, 1, 3, 0, 0, 1, 0, 0),
     ('b5000000-0000-0000-0000-000000000022'::uuid, 2, 2, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0),
     ('b5000000-0000-0000-0000-000000000023'::uuid, 2, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1) $$,
  'career totals add up both finished matches (the live one and the unused sub stay out)');
select results_eq(
  $$ select person_id, tournament_id, team_id, appearances, goals, clean_sheets, wins from public.v_player_tournament_stats
     where person_id in ('b5000000-0000-0000-0000-000000000011', 'b5000000-0000-0000-0000-000000000022') order by person_id $$,
  $$ values
     ('b5000000-0000-0000-0000-000000000011'::uuid, 'e5000000-0000-0000-0000-000000000001'::uuid, 'c5000000-0000-0000-0000-000000000001'::uuid, 2, 0, 2, 1),
     ('b5000000-0000-0000-0000-000000000022'::uuid, 'e5000000-0000-0000-0000-000000000001'::uuid, 'c5000000-0000-0000-0000-000000000002'::uuid, 2, 0, 0, 1) $$,
  'per-tournament totals carry the player''s team');

-- ---------------------------------------------------------------- reopening takes a match out of the stats
select is((public.reopen_match('d5000000-0000-0000-0000-000000000002', 'Checking the shootout')) ->> 'status', 'live', 'M2 is reopened');
select is((select appearances from public.v_player_career_stats where person_id = 'b5000000-0000-0000-0000-000000000011'), 1,
  'while it is live again, it doesn''t count');
select is((select wins from public.v_player_career_stats where person_id = 'b5000000-0000-0000-0000-000000000022'), 0,
  'and the shootout win is gone with it');
select lives_ok($$ select public.finish_match('d5000000-0000-0000-0000-000000000002', '{"not_appeared": ["b5000000-0000-0000-0000-000000000014"], "home_pens": 4, "away_pens": 5}') $$,
  'M2 is confirmed again');
select is((select appearances from public.v_player_career_stats where person_id = 'b5000000-0000-0000-0000-000000000011'), 2, 'and counts again');

-- ---------------------------------------------------------------- visitors read the stats; types are integers
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.v_player_match_stats where tournament_id = 'e5000000-0000-0000-0000-000000000001'), 12,
  'a visitor reads every row of a published tournament');
select is((select goals from public.v_player_career_stats where person_id = 'b5000000-0000-0000-0000-000000000013'), 1,
  'a visitor reads career totals');
select throws_ok($$ insert into public.football_ratings (person_id, appearances, total_points) values ('b5000000-0000-0000-0000-000000000013', 1, 1) $$,
  '42501', null, 'a visitor can''t write anything');
reset role;

-- ---------------------------------------------------------------- deleted people drop out
update public.people set deleted_at = now() where id = 'b5000000-0000-0000-0000-000000000023';
select is((select count(*)::int from public.v_player_match_stats where person_id = 'b5000000-0000-0000-0000-000000000023'), 0,
  'a deleted person''s rows are hidden');
select is((select count(*)::int from public.v_player_career_stats where person_id = 'b5000000-0000-0000-0000-000000000023'), 0,
  'and so are his totals');

-- ---------------------------------------------------------------- a draft tournament's stats stay hidden (RLS through the views)
set local session_replication_role = replica; -- skip the status rules to fake a draft with results
update public.tournaments set status = 'draft' where id = 'e5000000-0000-0000-0000-000000000001';
set local session_replication_role = origin;
set local role anon;
select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.v_player_match_stats where tournament_id = 'e5000000-0000-0000-0000-000000000001'), 0,
  'a visitor sees no stats from a draft');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select is((select count(*)::int from public.v_player_match_stats where tournament_id = 'e5000000-0000-0000-0000-000000000001'), 10,
  'an admin still does (the deleted player stays out)');
reset role;

select * from finish();
rollback;
