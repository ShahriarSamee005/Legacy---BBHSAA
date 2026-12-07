-- Tournament completion (prd.md R9, 10; schema.md 4.3, 4.4; step 5.3): the award list, who may
-- write awards, completing (refused while a match is live, unplayed fixtures allowed), completed is
-- final, and the audit entry.
begin;
select plan(16);

-- ---------------------------------------------------------------- setup (as postgres)
-- A: admin · P: player · S: scorer (appeared) · X: never appeared
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a6100000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a61@example.com', '{}', '{}', now(), now()),
  ('a6100000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p61@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a6100000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name) values
  ('b6100000-0000-0000-0000-0000000000e0', 'a6100000-0000-0000-0000-0000000000e0', 'Admin A'),
  ('b6100000-0000-0000-0000-000000000001', 'a6100000-0000-0000-0000-000000000001', 'Player P'),
  ('b6100000-0000-0000-0000-000000000002', null, 'Scorer S'),
  ('b6100000-0000-0000-0000-000000000003', null, 'Keeper K'),
  ('b6100000-0000-0000-0000-000000000009', null, 'Never X');
insert into public.football_profiles (person_id, position) values
  ('b6100000-0000-0000-0000-0000000000e0', 'MID'), ('b6100000-0000-0000-0000-000000000001', 'MID'),
  ('b6100000-0000-0000-0000-000000000002', 'FWD'), ('b6100000-0000-0000-0000-000000000003', 'GK'),
  ('b6100000-0000-0000-0000-000000000009', 'DEF');
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c6100000-0000-0000-0000-000000000001', 'Home 61', 'HSX', 'active', 'b6100000-0000-0000-0000-0000000000e0'),
  ('c6100000-0000-0000-0000-000000000002', 'Away 61', 'ASX', 'active', 'b6100000-0000-0000-0000-0000000000e0');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c6100000-0000-0000-0000-000000000001', 'b6100000-0000-0000-0000-000000000002', 9),
  ('c6100000-0000-0000-0000-000000000002', 'b6100000-0000-0000-0000-000000000003', 1);
insert into public.tournaments (id, name, slug, season_year, status) values
  ('e6100000-0000-0000-0000-000000000001', 'Complete Cup', 'complete-cup-61', 2026, 'live');
insert into public.tournament_teams (tournament_id, team_id) values
  ('e6100000-0000-0000-0000-000000000001', 'c6100000-0000-0000-0000-000000000001'),
  ('e6100000-0000-0000-0000-000000000001', 'c6100000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f6100000-0000-0000-0000-000000000001', 'e6100000-0000-0000-0000-000000000001', 'Cup', 'knockout', 1);
-- M1 finished, M2 live, M3 never played
insert into public.matches (id, tournament_id, stage_id, round_no, round_label, home_team_id, away_team_id, status, started_at) values
  ('d6100000-0000-0000-0000-000000000001', 'e6100000-0000-0000-0000-000000000001', 'f6100000-0000-0000-0000-000000000001', 1, 'Round 1', 'c6100000-0000-0000-0000-000000000001', 'c6100000-0000-0000-0000-000000000002', 'live', now()),
  ('d6100000-0000-0000-0000-000000000002', 'e6100000-0000-0000-0000-000000000001', 'f6100000-0000-0000-0000-000000000001', 1, 'Round 1', 'c6100000-0000-0000-0000-000000000001', 'c6100000-0000-0000-0000-000000000002', 'live', now()),
  ('d6100000-0000-0000-0000-000000000003', 'e6100000-0000-0000-0000-000000000001', 'f6100000-0000-0000-0000-000000000001', 1, 'Round 1', 'c6100000-0000-0000-0000-000000000001', 'c6100000-0000-0000-0000-000000000002', 'scheduled', null);
insert into public.match_lineups (match_id, person_id, team_id, sheet_order, jersey_number, position, is_starter) values
  ('d6100000-0000-0000-0000-000000000001', 'b6100000-0000-0000-0000-000000000002', 'c6100000-0000-0000-0000-000000000001', 1, 9, 'FWD', true),
  ('d6100000-0000-0000-0000-000000000001', 'b6100000-0000-0000-0000-000000000003', 'c6100000-0000-0000-0000-000000000002', 1, 1, 'GK', true);
insert into public.match_events (match_id, team_id, type, person_id) values
  ('d6100000-0000-0000-0000-000000000001', 'c6100000-0000-0000-0000-000000000001', 'goal', 'b6100000-0000-0000-0000-000000000002');
update public.matches set status = 'finished', finished_at = now(), winner_team_id = 'c6100000-0000-0000-0000-000000000001'
  where id = 'd6100000-0000-0000-0000-000000000001';

-- ---------------------------------------------------------------- P: not an admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6100000-0000-0000-0000-000000000001", "role": "authenticated"}', true);
select throws_ok($$ insert into public.tournament_awards (tournament_id, award, person_id)
  values ('e6100000-0000-0000-0000-000000000001', 'best_player', 'b6100000-0000-0000-0000-000000000002') $$,
  '42501', null, 'a player can''t pick an award');
select is((select count(*)::int from public.tournaments where id = 'e6100000-0000-0000-0000-000000000001' and status = 'completed'), 0, 'sanity: not completed yet');
update public.tournaments set status = 'completed' where id = 'e6100000-0000-0000-0000-000000000001';
select is((select status::text from public.tournaments where id = 'e6100000-0000-0000-0000-000000000001'), 'live',
  'a player can''t complete a tournament (RLS: no rows changed)');
reset role;

-- ---------------------------------------------------------------- A: admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6100000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);

-- the award list
select lives_ok($$ insert into public.tournament_awards (tournament_id, award, person_id, note)
  values ('e6100000-0000-0000-0000-000000000001', 'golden_boot', 'b6100000-0000-0000-0000-000000000002', '1 goal') $$,
  'an admin picks Golden Boot while the tournament is live');
select throws_ok($$ insert into public.tournament_awards (tournament_id, award, person_id)
  values ('e6100000-0000-0000-0000-000000000001', 'player_of_the_tournament', 'b6100000-0000-0000-0000-000000000002') $$,
  '23514', null, 'an award outside the list is refused');
select throws_ok($$ insert into public.tournament_awards (tournament_id, award, person_id)
  values ('e6100000-0000-0000-0000-000000000001', 'best_defender', 'b6100000-0000-0000-0000-000000000009') $$,
  '23514', null, 'a player who never appeared can''t win an award');

-- completing
select throws_ok($$ update public.tournaments set status = 'completed' where id = 'e6100000-0000-0000-0000-000000000001' $$,
  '23514', 'A match is still live.', 'completing is refused while a match is live');
reset role;
update public.matches set status = 'finished', finished_at = now(), winner_team_id = 'c6100000-0000-0000-0000-000000000002'
  where id = 'd6100000-0000-0000-0000-000000000002';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6100000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok($$ update public.tournaments set status = 'completed' where id = 'e6100000-0000-0000-0000-000000000001' $$,
  'with no live match it completes, even with a fixture never played');
select is((select status::text from public.matches where id = 'd6100000-0000-0000-0000-000000000003'), 'scheduled',
  'the unplayed fixture stays scheduled');

-- completed is final
select throws_ok($$ select public.reopen_match('d6100000-0000-0000-0000-000000000001', 'Wrong scorer', null) $$,
  '23514', 'This tournament is completed, so its matches can''t be reopened.', 'a match of a completed tournament can''t be reopened');
select throws_ok($$ update public.tournaments set status = 'live' where id = 'e6100000-0000-0000-0000-000000000001' $$,
  '23514', null, 'the tournament can''t go back to live');

-- awards stay editable
select lives_ok($$ insert into public.tournament_awards (tournament_id, award, person_id)
  values ('e6100000-0000-0000-0000-000000000001', 'best_goalkeeper', 'b6100000-0000-0000-0000-000000000003') $$,
  'awards can be added after completion');
select lives_ok($$ update public.tournament_awards set person_id = 'b6100000-0000-0000-0000-000000000003'
  where tournament_id = 'e6100000-0000-0000-0000-000000000001' and award = 'golden_boot' $$,
  'and changed');
reset role;

select is((select status::text from public.matches where id = 'd6100000-0000-0000-0000-000000000001'), 'finished',
  'the match is still finished');
select throws_ok($$ update public.matches set status = 'live' where id = 'd6100000-0000-0000-0000-000000000002' $$,
  '23514', null, 'not even postgres can reopen it by hand');
select results_eq(
  $$ select actor, (after ->> 'unplayed')::int from public.audit_log
     where action = 'tournament.complete' and row_id = 'e6100000-0000-0000-0000-000000000001' $$,
  $$ values ('a6100000-0000-0000-0000-0000000000e0'::uuid, 1) $$,
  'completing is logged with the admin and the unplayed fixtures');

select * from finish();
rollback;
