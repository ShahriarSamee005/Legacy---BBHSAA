-- Gate 3 setup (plan.md "Gate 3"; run sheet: docs/gate-3.md).
-- Creates the mini tournament the gate is played on: four teams of seven, two groups of two,
-- semi-finals and a final with knockout links, published and kicking off today.
--
-- Run it once in the SQL editor:
--   - local:  Supabase Studio http://127.0.0.1:54323 → SQL editor
--   - cloud:  Supabase dashboard → the Legacy project → SQL editor (for the real run on phones)
-- It needs no accounts: the owner and the players are unclaimed profiles. Everything it makes
-- has a fixed id starting 6a7e3000-, so it refuses to run twice and gate-3-cleanup.sql removes
-- exactly this data afterwards.
--
-- Cast (jersey numbers are the same in every team, so a sheet is always "1, 2, 3, 4, 5, 6, 7"):
--   1 Keeper (GK) · 2 Left Back (DEF) · 3 Right Back (DEF) · 4 Playmaker (MID) · 5 Striker (FWD)
--   are the 5 starters; 6 Super Sub (FWD) · 7 Bench Sub (MID) are the subs.
--   Group A: Gate Kestrels (KES) v Gate Falcons (FAL) · Group B: Gate Herons (HER) v Gate Wrens (WRN)
--   Semi-final 1 and 2 start as TBD v TBD: the admin places the group teams by hand (prd.md R5);
--   each winner goes to the Final (SF1 as home, SF2 as away).
--
-- It runs as the database owner, like make-admin.sql; the data rules (triggers) still apply.

begin;

do $$
begin
  if exists (select 1 from public.tournaments where id = '6a7e3000-0000-4000-8000-0000000000d1') then
    raise exception 'Gate 3 is already set up. Run gate-3-cleanup.sql first to start again.';
  end if;
end;
$$;

-- The owner of all four teams: an unclaimed profile with no football ID (never logs in).
insert into public.people (id, account_id, full_name, batch_year) values
  ('6a7e3000-0000-4000-8000-000000000000', null, 'Gate Three Owner', 1999);

-- Teams (colours cover the readability rule: one very dark, one very light; design.md 3.4)
insert into public.teams (id, name, short_name, primary_color, status, owner_person_id) values
  ('6a7e3000-0000-4000-8000-0000000000c1', 'Gate Kestrels', 'KES', '#2460A8', 'active', '6a7e3000-0000-4000-8000-000000000000'),
  ('6a7e3000-0000-4000-8000-0000000000c2', 'Gate Falcons', 'FAL', '#B42318', 'active', '6a7e3000-0000-4000-8000-000000000000'),
  ('6a7e3000-0000-4000-8000-0000000000c3', 'Gate Herons', 'HER', '#0B1020', 'active', '6a7e3000-0000-4000-8000-000000000000'),
  ('6a7e3000-0000-4000-8000-0000000000c4', 'Gate Wrens', 'WRN', '#FFF4B0', 'active', '6a7e3000-0000-4000-8000-000000000000');

-- Squads: person ids 6a7e3000-0000-4000-8000-0000000t00nn, t = team 1–4, nn = jersey 01–07
with teams(t, singular) as (
  values (1, 'Kestrel'), (2, 'Falcon'), (3, 'Heron'), (4, 'Wren')
), roles(n, role, position) as (
  values (1, 'Keeper', 'GK'), (2, 'Left Back', 'DEF'), (3, 'Right Back', 'DEF'),
         (4, 'Playmaker', 'MID'), (5, 'Striker', 'FWD'), (6, 'Super Sub', 'FWD'), (7, 'Bench Sub', 'MID')
), squad as (
  select format('6a7e3000-0000-4000-8000-0000000%s00%s', t, lpad(n::text, 2, '0'))::uuid as person_id,
         format('6a7e3000-0000-4000-8000-0000000000c%s', t)::uuid as team_id,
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

-- The tournament: 5 a side, squads of 7, 20 minutes. Built as a draft, then published, so the
-- publish rules (step 3.3) check it too.
insert into public.tournaments (id, name, slug, season_year, start_date, end_date, players_on_field, squad_size, match_minutes) values
  ('6a7e3000-0000-4000-8000-0000000000d1', 'Gate 3 Cup', 'gate-3-cup', 2026,
   (now() at time zone 'Asia/Dhaka')::date, (now() at time zone 'Asia/Dhaka')::date, 5, 7, 20);
insert into public.tournament_teams (tournament_id, team_id)
  select '6a7e3000-0000-4000-8000-0000000000d1', id from public.teams where id::text like '6a7e3000-0000-4000-8000-0000000000c_';
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('6a7e3000-0000-4000-8000-0000000000e1', '6a7e3000-0000-4000-8000-0000000000d1', 'Group stage', 'league', 1),
  ('6a7e3000-0000-4000-8000-0000000000e2', '6a7e3000-0000-4000-8000-0000000000d1', 'Knockouts', 'knockout', 2);
insert into public.groups (id, stage_id, name) values
  ('6a7e3000-0000-4000-8000-0000000000f1', '6a7e3000-0000-4000-8000-0000000000e1', 'Group A'),
  ('6a7e3000-0000-4000-8000-0000000000f2', '6a7e3000-0000-4000-8000-0000000000e1', 'Group B');
insert into public.group_teams (group_id, team_id) values
  ('6a7e3000-0000-4000-8000-0000000000f1', '6a7e3000-0000-4000-8000-0000000000c1'),
  ('6a7e3000-0000-4000-8000-0000000000f1', '6a7e3000-0000-4000-8000-0000000000c2'),
  ('6a7e3000-0000-4000-8000-0000000000f2', '6a7e3000-0000-4000-8000-0000000000c3'),
  ('6a7e3000-0000-4000-8000-0000000000f2', '6a7e3000-0000-4000-8000-0000000000c4');

-- Fixtures, kicking off from half an hour from now (the final first: the semis point at it)
insert into public.matches (id, tournament_id, stage_id, group_id, round_label, round_no, match_no, home_team_id, away_team_id, kickoff_at, venue, next_match_id, next_match_side) values
  ('6a7e3000-0000-4000-8000-0000000000a5', '6a7e3000-0000-4000-8000-0000000000d1', '6a7e3000-0000-4000-8000-0000000000e2', null,
   'Final', 2, 5, null, null, date_trunc('hour', now()) + interval '4 hours', 'School ground', null, null),
  ('6a7e3000-0000-4000-8000-0000000000a1', '6a7e3000-0000-4000-8000-0000000000d1', '6a7e3000-0000-4000-8000-0000000000e1', '6a7e3000-0000-4000-8000-0000000000f1',
   'Matchday 1', null, 1, '6a7e3000-0000-4000-8000-0000000000c1', '6a7e3000-0000-4000-8000-0000000000c2',
   date_trunc('hour', now()) + interval '1 hour', 'School ground', null, null),
  ('6a7e3000-0000-4000-8000-0000000000a2', '6a7e3000-0000-4000-8000-0000000000d1', '6a7e3000-0000-4000-8000-0000000000e1', '6a7e3000-0000-4000-8000-0000000000f2',
   'Matchday 1', null, 2, '6a7e3000-0000-4000-8000-0000000000c3', '6a7e3000-0000-4000-8000-0000000000c4',
   date_trunc('hour', now()) + interval '1 hour 30 minutes', 'School ground', null, null),
  ('6a7e3000-0000-4000-8000-0000000000a3', '6a7e3000-0000-4000-8000-0000000000d1', '6a7e3000-0000-4000-8000-0000000000e2', null,
   'Semi-final 1', 1, 3, null, null, date_trunc('hour', now()) + interval '2 hours 30 minutes', 'School ground',
   '6a7e3000-0000-4000-8000-0000000000a5', 'home'),
  ('6a7e3000-0000-4000-8000-0000000000a4', '6a7e3000-0000-4000-8000-0000000000d1', '6a7e3000-0000-4000-8000-0000000000e2', null,
   'Semi-final 2', 1, 4, null, null, date_trunc('hour', now()) + interval '3 hours', 'School ground',
   '6a7e3000-0000-4000-8000-0000000000a5', 'away');

update public.tournaments set status = 'upcoming' where id = '6a7e3000-0000-4000-8000-0000000000d1';

commit;

-- Check: 4 teams × 7 players, 5 fixtures, published
select t.name, t.status,
  (select count(*) from public.tournament_teams where tournament_id = t.id) as teams,
  (select count(*) from public.team_members m where m.team_id::text like '6a7e3000-%' and m.left_at is null) as players,
  (select count(*) from public.matches where tournament_id = t.id) as fixtures
from public.tournaments t where t.id = '6a7e3000-0000-4000-8000-0000000000d1';
