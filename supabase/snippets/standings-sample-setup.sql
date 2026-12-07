-- Standings sample setup (plan.md step 4.3; LOCAL Supabase only).
-- A small played tournament for the Standings and Leaderboards tabs and home Top scorers, used by
-- e2e/standings-leaderboards.spec.ts and for checking the pages by hand.
--
-- Run it in local Supabase Studio (http://127.0.0.1:54323 → SQL editor). Never on the cloud
-- project: it creates a sample admin login (sample-standings-admin@example.com, no password, so
-- nobody can sign in with it) whose name the matches are played under.
-- Everything it makes has a fixed id starting 43000000-, so it refuses to run twice and
-- standings-sample-cleanup.sql removes exactly this data.
--
-- "Standings Sample Cup" (slug standings-sample-cup), 2 a side (GK + DEF start, the striker is
-- the sub), points 3 / 1 / 0, default tiebreakers. Matches are played through the real functions
-- (save_team_sheet, start_match, record_event, finish_match), so stats, standings, leaderboards
-- and ratings come from the 4.1 views exactly as on match day.
--   Group A: Kites 1–0 Larks · Larks 2–1 Ravens · Ravens 1–0 Kites → all on 3 points, level on
--            goal difference; Kites scored fewest (3rd); Larks beat Ravens head-to-head (1st).
--   Group B: Swans 1–1 Terns → level on everything: they share 1st, listed by name.
--   Semi-final 1: Larks 2–1 Terns · Semi-final 2: Swans 1–1 Ravens, Ravens win 4–3 on penalties.
--   Final: Larks v Ravens, scheduled tomorrow (filled in by the knockout links).
--   Goals: Lark Striker 3, Raven Striker 3 (shared 1st), Swan Striker 2, Tern Striker 2, Kite
--   Striker 1, Lark Back 1.

begin;

do $$
begin
  if exists (select 1 from public.tournaments where id = '43000000-0000-4000-8000-0000000000d1') then
    raise exception 'The standings sample is already set up. Run standings-sample-cleanup.sql first.';
  end if;
end;
$$;

-- The sample admin the matches are played under (the sign-up trigger makes its accounts row).
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('43000000-0000-4000-8000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated',
   'authenticated', 'sample-standings-admin@example.com', '{"full_name": "Sample Standings Admin"}', '{}', now(), now());
update public.accounts set is_admin = true where id = '43000000-0000-4000-8000-0000000000e0';

-- The owner of the five teams: an unclaimed profile with no football ID.
insert into public.people (id, account_id, full_name, batch_year) values
  ('43000000-0000-4000-8000-000000000000', null, 'Sample Standings Owner', 1999);

insert into public.teams (id, name, short_name, primary_color, status, owner_person_id) values
  ('43000000-0000-4000-8000-0000000000c1', 'Sample Kites', 'KIT', '#2460A8', 'active', '43000000-0000-4000-8000-000000000000'),
  ('43000000-0000-4000-8000-0000000000c2', 'Sample Larks', 'LRK', '#B42318', 'active', '43000000-0000-4000-8000-000000000000'),
  ('43000000-0000-4000-8000-0000000000c3', 'Sample Ravens', 'RAV', '#0B1020', 'active', '43000000-0000-4000-8000-000000000000'),
  ('43000000-0000-4000-8000-0000000000c4', 'Sample Swans', 'SWN', '#FFF4B0', 'active', '43000000-0000-4000-8000-000000000000'),
  ('43000000-0000-4000-8000-0000000000c5', 'Sample Terns', 'TRN', '#15803D', 'active', '43000000-0000-4000-8000-000000000000');

-- Squads: person ids 43000000-0000-4000-8000-0000000t00nn, t = team 1–5, nn = jersey 01–03
with teams(t, singular) as (
  values (1, 'Kite'), (2, 'Lark'), (3, 'Raven'), (4, 'Swan'), (5, 'Tern')
), roles(n, role, position) as (
  values (1, 'Keeper', 'GK'), (2, 'Back', 'DEF'), (3, 'Striker', 'FWD')
), squad as (
  select format('43000000-0000-4000-8000-0000000%s00%s', t, lpad(n::text, 2, '0'))::uuid as person_id,
         format('43000000-0000-4000-8000-0000000000c%s', t)::uuid as team_id,
         singular || ' ' || role as full_name, n, position::public.football_position as position
  from teams cross join roles
), people as (
  insert into public.people (id, account_id, full_name, batch_year)
  select person_id, null, full_name, 2010 + n from squad
  returning id
), profiles as (
  insert into public.football_profiles (person_id, position)
  select person_id, position from squad
  returning person_id
)
insert into public.team_members (team_id, person_id, jersey_number)
select team_id, person_id, n from squad;

-- The tournament, built as a draft and then published (the step 3.3 publish rules check it).
insert into public.tournaments (id, name, slug, season_year, start_date, end_date, players_on_field, squad_size, match_minutes, created_by) values
  ('43000000-0000-4000-8000-0000000000d1', 'Standings Sample Cup', 'standings-sample-cup', 2026,
   (now() at time zone 'Asia/Dhaka')::date - 1, (now() at time zone 'Asia/Dhaka')::date + 1, 2, 3, 20,
   '43000000-0000-4000-8000-0000000000e0');
insert into public.tournament_teams (tournament_id, team_id)
  select '43000000-0000-4000-8000-0000000000d1', id from public.teams where id::text like '43000000-0000-4000-8000-0000000000c_';
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('43000000-0000-4000-8000-0000000000e1', '43000000-0000-4000-8000-0000000000d1', 'Group stage', 'league', 1),
  ('43000000-0000-4000-8000-0000000000e2', '43000000-0000-4000-8000-0000000000d1', 'Knockouts', 'knockout', 2);
insert into public.groups (id, stage_id, name) values
  ('43000000-0000-4000-8000-0000000000f1', '43000000-0000-4000-8000-0000000000e1', 'Group A'),
  ('43000000-0000-4000-8000-0000000000f2', '43000000-0000-4000-8000-0000000000e1', 'Group B');
insert into public.group_teams (group_id, team_id) values
  ('43000000-0000-4000-8000-0000000000f1', '43000000-0000-4000-8000-0000000000c1'),
  ('43000000-0000-4000-8000-0000000000f1', '43000000-0000-4000-8000-0000000000c2'),
  ('43000000-0000-4000-8000-0000000000f1', '43000000-0000-4000-8000-0000000000c3'),
  ('43000000-0000-4000-8000-0000000000f2', '43000000-0000-4000-8000-0000000000c4'),
  ('43000000-0000-4000-8000-0000000000f2', '43000000-0000-4000-8000-0000000000c5');

-- Fixtures. The final first, so the semi-finals can link to it.
insert into public.matches (id, tournament_id, stage_id, group_id, round_label, round_no, match_no, home_team_id, away_team_id, kickoff_at, venue, next_match_id, next_match_side) values
  ('43000000-0000-4000-8000-0000000000a7', '43000000-0000-4000-8000-0000000000d1', '43000000-0000-4000-8000-0000000000e2', null,
   'Final', 2, 7, null, null, now() + interval '1 day', 'School ground', null, null),
  ('43000000-0000-4000-8000-0000000000a1', '43000000-0000-4000-8000-0000000000d1', '43000000-0000-4000-8000-0000000000e1', '43000000-0000-4000-8000-0000000000f1',
   'Matchday 1', null, 1, '43000000-0000-4000-8000-0000000000c1', '43000000-0000-4000-8000-0000000000c2', now() - interval '6 hours', 'School ground', null, null),
  ('43000000-0000-4000-8000-0000000000a2', '43000000-0000-4000-8000-0000000000d1', '43000000-0000-4000-8000-0000000000e1', '43000000-0000-4000-8000-0000000000f1',
   'Matchday 2', null, 2, '43000000-0000-4000-8000-0000000000c2', '43000000-0000-4000-8000-0000000000c3', now() - interval '5 hours', 'School ground', null, null),
  ('43000000-0000-4000-8000-0000000000a3', '43000000-0000-4000-8000-0000000000d1', '43000000-0000-4000-8000-0000000000e1', '43000000-0000-4000-8000-0000000000f1',
   'Matchday 3', null, 3, '43000000-0000-4000-8000-0000000000c3', '43000000-0000-4000-8000-0000000000c1', now() - interval '4 hours', 'School ground', null, null),
  ('43000000-0000-4000-8000-0000000000a4', '43000000-0000-4000-8000-0000000000d1', '43000000-0000-4000-8000-0000000000e1', '43000000-0000-4000-8000-0000000000f2',
   'Matchday 1', null, 4, '43000000-0000-4000-8000-0000000000c4', '43000000-0000-4000-8000-0000000000c5', now() - interval '6 hours', 'School ground', null, null),
  ('43000000-0000-4000-8000-0000000000a5', '43000000-0000-4000-8000-0000000000d1', '43000000-0000-4000-8000-0000000000e2', null,
   'Semi-final 1', 1, 5, '43000000-0000-4000-8000-0000000000c2', '43000000-0000-4000-8000-0000000000c5', now() - interval '2 hours', 'School ground',
   '43000000-0000-4000-8000-0000000000a7', 'home'),
  ('43000000-0000-4000-8000-0000000000a6', '43000000-0000-4000-8000-0000000000d1', '43000000-0000-4000-8000-0000000000e2', null,
   'Semi-final 2', 1, 6, '43000000-0000-4000-8000-0000000000c4', '43000000-0000-4000-8000-0000000000c3', now() - interval '1 hour', 'School ground',
   '43000000-0000-4000-8000-0000000000a7', 'away');

update public.tournaments set status = 'upcoming' where id = '43000000-0000-4000-8000-0000000000d1';

-- Play the matches as the sample admin, through the match functions.
select set_config('request.jwt.claims',
  '{"sub": "43000000-0000-4000-8000-0000000000e0", "role": "authenticated"}', true);

-- p: the person id of team t, jersey n
create function pg_temp.p(t int, n int) returns uuid language sql immutable as $$
  select format('43000000-0000-4000-8000-0000000%s00%s', t, lpad(n::text, 2, '0'))::uuid
$$;
create function pg_temp.t(t int) returns uuid language sql immutable as $$
  select format('43000000-0000-4000-8000-0000000000c%s', t)::uuid
$$;
-- play: both sheets (jerseys 1, 2 start; 3 is the sub), kickoff, goals as (team, scorer jersey,
-- assist jersey or 0), full time with the payload (saves, awards, penalties).
create function pg_temp.play(p_match text, p_home int, p_away int, p_goals int[][], p_payload jsonb)
returns void language plpgsql as $$
declare
  g int[];
  v_match uuid := ('43000000-0000-4000-8000-0000000000' || p_match)::uuid;
begin
  perform public.save_team_sheet(v_match, pg_temp.t(p_home), array[1, 2, 3]);
  perform public.save_team_sheet(v_match, pg_temp.t(p_away), array[1, 2, 3]);
  perform public.start_match(v_match);
  if p_goals is not null then
    foreach g slice 1 in array p_goals loop
      perform public.record_event(
        p_match_id => v_match, p_team_id => pg_temp.t(g[1]), p_type => 'goal',
        p_person_id => pg_temp.p(g[1], g[2]),
        p_assist_person_id => case when g[3] = 0 then null else pg_temp.p(g[1], g[3]) end);
    end loop;
  end if;
  perform public.finish_match(v_match, p_payload);
end;
$$;

-- Group A: Kites 1–0 Larks
select pg_temp.play('a1', 1, 2, array[[1, 3, 2]], jsonb_build_object(
  'saves', jsonb_build_array(jsonb_build_object('person_id', pg_temp.p(1, 1), 'saves', 2),
                             jsonb_build_object('person_id', pg_temp.p(2, 1), 'saves', 3)),
  'motm', pg_temp.p(1, 3), 'best_defender', pg_temp.p(1, 2)));
-- Larks 2–1 Ravens
select pg_temp.play('a2', 2, 3, array[[2, 3, 2], [3, 3, 0], [2, 3, 0]], jsonb_build_object(
  'saves', jsonb_build_array(jsonb_build_object('person_id', pg_temp.p(2, 1), 'saves', 1),
                             jsonb_build_object('person_id', pg_temp.p(3, 1), 'saves', 4)),
  'motm', pg_temp.p(2, 3), 'best_defender', pg_temp.p(3, 2)));
-- Ravens 1–0 Kites
select pg_temp.play('a3', 3, 1, array[[3, 3, 0]], jsonb_build_object(
  'saves', jsonb_build_array(jsonb_build_object('person_id', pg_temp.p(3, 1), 'saves', 2),
                             jsonb_build_object('person_id', pg_temp.p(1, 1), 'saves', 3)),
  'motm', pg_temp.p(3, 1), 'best_defender', pg_temp.p(3, 2)));
-- Group B: Swans 1–1 Terns
select pg_temp.play('a4', 4, 5, array[[4, 3, 0], [5, 3, 2]], jsonb_build_object(
  'saves', jsonb_build_array(jsonb_build_object('person_id', pg_temp.p(4, 1), 'saves', 2),
                             jsonb_build_object('person_id', pg_temp.p(5, 1), 'saves', 2)),
  'motm', pg_temp.p(5, 3), 'best_defender', pg_temp.p(4, 2)));
-- Semi-final 1: Larks 2–1 Terns
select pg_temp.play('a5', 2, 5, array[[2, 3, 0], [5, 3, 0], [2, 2, 3]], jsonb_build_object(
  'saves', jsonb_build_array(jsonb_build_object('person_id', pg_temp.p(2, 1), 'saves', 2),
                             jsonb_build_object('person_id', pg_temp.p(5, 1), 'saves', 1)),
  'motm', pg_temp.p(2, 2), 'best_defender', pg_temp.p(2, 2)));
-- Semi-final 2: Swans 1–1 Ravens, Ravens win 4–3 on penalties
select pg_temp.play('a6', 4, 3, array[[4, 3, 0], [3, 3, 2]], jsonb_build_object(
  'saves', jsonb_build_array(jsonb_build_object('person_id', pg_temp.p(4, 1), 'saves', 3),
                             jsonb_build_object('person_id', pg_temp.p(3, 1), 'saves', 2)),
  'home_pens', 3, 'away_pens', 4,
  'motm', pg_temp.p(3, 1), 'best_defender', pg_temp.p(4, 2)));

commit;

-- Check: the Group A table (Larks, Ravens, Kites) and the final's teams (Larks v Ravens)
select t.name, s.points, s.goal_diff, s.goals_for, s.rank
from public.v_standings s join public.teams t on t.id = s.team_id
where s.group_id = '43000000-0000-4000-8000-0000000000f1' order by s.sort_order;
select h.name as home, a.name as away from public.matches m
join public.teams h on h.id = m.home_team_id join public.teams a on a.id = m.away_team_id
where m.id = '43000000-0000-4000-8000-0000000000a7';
