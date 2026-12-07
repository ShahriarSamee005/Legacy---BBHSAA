-- LOCAL DEVELOPMENT ONLY. Loaded by `pnpm db:reset` / `supabase start` on the local stack.
-- Never run against the cloud project (`supabase db push` doesn't seed without --include-seed).
-- Sample data so /players has something to show (plan.md 1.5). All emails are @example.com.

-- Two claimed players need logins; the sign-up trigger creates their accounts rows.
-- Nobody can sign in as them: there's no Google account behind these.
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values
  ('5eed0000-0000-0000-0000-000000000a01', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'rahim.seed@example.com', '{"full_name": "Rahim Chowdhury"}', '{"provider": "google"}', now(), now()),
  ('5eed0000-0000-0000-0000-000000000a02', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'tanvir.seed@example.com', '{"full_name": "Tanvir Hasan"}', '{"provider": "google"}', now(), now());

insert into public.people (id, account_id, full_name, nickname, batch_year, created_by) values
  -- claimed
  ('5eed0000-0000-0000-0000-000000000001', '5eed0000-0000-0000-0000-000000000a01', 'Rahim Chowdhury', 'Rahim', 2012, '5eed0000-0000-0000-0000-000000000a01'),
  ('5eed0000-0000-0000-0000-000000000002', '5eed0000-0000-0000-0000-000000000a02', 'Tanvir Hasan', null, 2016, '5eed0000-0000-0000-0000-000000000a02'),
  -- unclaimed players (added by a captain or admin)
  ('5eed0000-0000-0000-0000-000000000003', null, 'Arif Rahman', 'Arif', 2009, null),
  ('5eed0000-0000-0000-0000-000000000004', null, 'Sabbir Ahmed', null, 2011, null),
  ('5eed0000-0000-0000-0000-000000000005', null, 'Imran Hossain', 'Imu', 2014, null),
  ('5eed0000-0000-0000-0000-000000000006', null, 'Fahim Uddin', null, 2018, null),
  ('5eed0000-0000-0000-0000-000000000007', null, 'Mahfuz Alam', null, 2005, null),
  ('5eed0000-0000-0000-0000-000000000008', null, 'Shafiqul Islam', 'Shafiq', 1998, null),
  ('5eed0000-0000-0000-0000-000000000009', null, 'Nayeem Chowdhury', null, 2020, null),
  ('5eed0000-0000-0000-0000-000000000010', null, 'Rakib Hasan', 'Rakib', 2016, null),
  ('5eed0000-0000-0000-0000-000000000011', null, 'Zubair Khan', null, 2012, null),
  ('5eed0000-0000-0000-0000-000000000012', null, 'Mushfiq Rahim', null, 2007, null),
  ('5eed0000-0000-0000-0000-000000000013', null, 'Towhid Islam', null, null, null),
  ('5eed0000-0000-0000-0000-000000000014', null, 'Abdullah Al Mamun Chowdhury', 'Mamun', 2010, null),
  -- deleted by an admin: must be hidden everywhere
  ('5eed0000-0000-0000-0000-000000000015', null, 'Deleted Seed Player', null, 2013, null),
  -- an owner with no football ID: not a player, so not listed on /players
  ('5eed0000-0000-0000-0000-000000000016', null, 'Owner Without Profile', null, 1995, null);

update public.people set deleted_at = now(), delete_reason = 'seed: deleted example'
  where id = '5eed0000-0000-0000-0000-000000000015';

insert into public.football_profiles (person_id, position, bio) values
  ('5eed0000-0000-0000-0000-000000000001', 'DEF', 'Left-footed centre back.'),
  ('5eed0000-0000-0000-0000-000000000002', 'MID', null),
  ('5eed0000-0000-0000-0000-000000000003', 'GK', null),
  ('5eed0000-0000-0000-0000-000000000004', 'FWD', null),
  ('5eed0000-0000-0000-0000-000000000005', 'MID', null),
  ('5eed0000-0000-0000-0000-000000000006', 'DEF', null),
  ('5eed0000-0000-0000-0000-000000000007', 'FWD', null),
  ('5eed0000-0000-0000-0000-000000000008', 'GK', null),
  ('5eed0000-0000-0000-0000-000000000009', 'FWD', null),
  ('5eed0000-0000-0000-0000-000000000010', 'MID', null),
  ('5eed0000-0000-0000-0000-000000000011', 'DEF', null),
  ('5eed0000-0000-0000-0000-000000000012', 'MID', null),
  ('5eed0000-0000-0000-0000-000000000013', 'DEF', null),
  ('5eed0000-0000-0000-0000-000000000014', 'FWD', null),
  ('5eed0000-0000-0000-0000-000000000015', 'MID', null);

-- Phones exist only to prove they never appear on public pages (e2e checks for this number).
insert into public.people_private (person_id, phone) values
  ('5eed0000-0000-0000-0000-000000000001', '+880 1700-000001'),
  ('5eed0000-0000-0000-0000-000000000003', '+880 1700-000003');

-- Teams (plan.md 2.4): three active teams with squads, one pending (must 404 on /teams/[id]).
-- Colours cover the readability checks: a very dark and a very light team colour (design.md 3.4).
-- Logos and jerseys are left empty, so every badge is the short-name shield.
insert into public.teams (id, name, short_name, primary_color, status, owner_person_id, requested_by) values
  ('5eed0000-0000-0000-0000-0000000000c1', 'Blue Birds United', 'BBU', '#2460A8', 'active',
   '5eed0000-0000-0000-0000-000000000001', '5eed0000-0000-0000-0000-000000000a01'),
  ('5eed0000-0000-0000-0000-0000000000c2', 'Night Owls FC', 'NOFC', '#0B1020', 'active',
   '5eed0000-0000-0000-0000-000000000016', null),
  ('5eed0000-0000-0000-0000-0000000000c3', 'Lemon Lions', 'LEM', '#FFF4B0', 'active',
   '5eed0000-0000-0000-0000-000000000016', null),
  ('5eed0000-0000-0000-0000-0000000000c4', 'Pending Seed FC', 'PSFC', '#C2410C', 'pending',
   '5eed0000-0000-0000-0000-000000000002', '5eed0000-0000-0000-0000-000000000a02');

insert into public.team_members (team_id, person_id, jersey_number) values
  -- Blue Birds United: owner Rahim plays too
  ('5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-000000000001', 4),
  ('5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-000000000003', 1),
  ('5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-000000000005', 8),
  ('5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-000000000004', 9),
  ('5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-000000000006', null),
  ('5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-000000000014', 11),
  -- Night Owls FC: owner has no football ID and stays off the squad
  ('5eed0000-0000-0000-0000-0000000000c2', '5eed0000-0000-0000-0000-000000000008', 1),
  ('5eed0000-0000-0000-0000-0000000000c2', '5eed0000-0000-0000-0000-000000000011', 5),
  ('5eed0000-0000-0000-0000-0000000000c2', '5eed0000-0000-0000-0000-000000000010', 10),
  ('5eed0000-0000-0000-0000-0000000000c2', '5eed0000-0000-0000-0000-000000000007', 7);
-- Lemon Lions has no players yet (empty squad state).

-- A past member of Blue Birds United (ended membership: not in the current squad).
insert into public.team_members (team_id, person_id, jersey_number, joined_at, left_at, end_reason) values
  ('5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-000000000012', 6,
   now() - interval '1 year', now() - interval '2 months', 'left');

-- Captains must be current members (trigger), so they're set after the squads.
update public.teams set captain_person_id = '5eed0000-0000-0000-0000-000000000005'
  where id = '5eed0000-0000-0000-0000-0000000000c1';
update public.teams set captain_person_id = '5eed0000-0000-0000-0000-000000000010'
  where id = '5eed0000-0000-0000-0000-0000000000c2';

-- Tournaments (plan.md 3.3): a published one with a group stage and a final waiting for its
-- teams, and a draft the builder can carry on with. Built as a draft and then published, so the
-- publish rules (step 3.3) check the sample too.
insert into public.tournaments (id, name, slug, season_year, start_date, end_date, players_on_field, squad_size, match_minutes) values
  ('5eed0000-0000-0000-0000-0000000000d1', 'Alumni Cup 2026', 'alumni-cup-2026', 2026,
   (now() + interval '13 days')::date, (now() + interval '14 days')::date, 6, 10, 30),
  ('5eed0000-0000-0000-0000-0000000000d2', 'Winter Sixes', 'winter-sixes-2026', 2026,
   null, null, 6, 10, 20);
insert into public.tournament_teams (tournament_id, team_id) values
  ('5eed0000-0000-0000-0000-0000000000d1', '5eed0000-0000-0000-0000-0000000000c1'),
  ('5eed0000-0000-0000-0000-0000000000d1', '5eed0000-0000-0000-0000-0000000000c2'),
  ('5eed0000-0000-0000-0000-0000000000d1', '5eed0000-0000-0000-0000-0000000000c3'),
  ('5eed0000-0000-0000-0000-0000000000d2', '5eed0000-0000-0000-0000-0000000000c1'),
  ('5eed0000-0000-0000-0000-0000000000d2', '5eed0000-0000-0000-0000-0000000000c2');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('5eed0000-0000-0000-0000-0000000000e1', '5eed0000-0000-0000-0000-0000000000d1', 'Group stage', 'league', 1),
  ('5eed0000-0000-0000-0000-0000000000e2', '5eed0000-0000-0000-0000-0000000000d1', 'Final', 'knockout', 2);
insert into public.groups (id, stage_id, name) values
  ('5eed0000-0000-0000-0000-0000000000f1', '5eed0000-0000-0000-0000-0000000000e1', 'Group A');
insert into public.group_teams (group_id, team_id) values
  ('5eed0000-0000-0000-0000-0000000000f1', '5eed0000-0000-0000-0000-0000000000c1'),
  ('5eed0000-0000-0000-0000-0000000000f1', '5eed0000-0000-0000-0000-0000000000c2'),
  ('5eed0000-0000-0000-0000-0000000000f1', '5eed0000-0000-0000-0000-0000000000c3');
insert into public.matches (tournament_id, stage_id, group_id, round_label, round_no, match_no, home_team_id, away_team_id, kickoff_at, venue) values
  ('5eed0000-0000-0000-0000-0000000000d1', '5eed0000-0000-0000-0000-0000000000e1', '5eed0000-0000-0000-0000-0000000000f1',
   'Matchday 1', null, 1, '5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-0000000000c2',
   date_trunc('day', now()) + interval '13 days 9 hours', 'School ground'),
  ('5eed0000-0000-0000-0000-0000000000d1', '5eed0000-0000-0000-0000-0000000000e1', '5eed0000-0000-0000-0000-0000000000f1',
   'Matchday 1', null, 2, '5eed0000-0000-0000-0000-0000000000c2', '5eed0000-0000-0000-0000-0000000000c3',
   date_trunc('day', now()) + interval '13 days 10 hours', 'School ground'),
  ('5eed0000-0000-0000-0000-0000000000d1', '5eed0000-0000-0000-0000-0000000000e1', '5eed0000-0000-0000-0000-0000000000f1',
   'Matchday 2', null, 3, '5eed0000-0000-0000-0000-0000000000c3', '5eed0000-0000-0000-0000-0000000000c1',
   date_trunc('day', now()) + interval '13 days 11 hours', 'School ground'),
  ('5eed0000-0000-0000-0000-0000000000d1', '5eed0000-0000-0000-0000-0000000000e2', null,
   'Final', 1, 4, null, null,
   date_trunc('day', now()) + interval '14 days 10 hours', 'School ground');
update public.tournaments set status = 'upcoming' where id = '5eed0000-0000-0000-0000-0000000000d1';

-- Founders Cup 2025 (step 4.2): a finished tournament, so profiles, the team Record and the stats
-- views have numbers in development. Blue Birds United v Night Owls FC: two group matches and a
-- final won on penalties. Played by status updates as postgres (no admin exists in the seed); the
-- match triggers still check every row, and the 4.1 trigger rates the players at full time.
--   Matchday 1  Blue Birds 2-1 Night Owls (Sabbir assisted by Rahim, Imran; Rakib)
--   Matchday 2  Night Owls 0-0 Blue Birds (Mamun on the bench, didn't come on)
--   Final       Blue Birds 1-1 Night Owls, 4-3 on penalties (Rahim's own goal; Mahfuz sent off)
insert into public.tournaments (id, name, slug, season_year, start_date, end_date, players_on_field, squad_size, match_minutes) values
  ('5eed0000-0000-0000-0000-0000000000d3', 'Founders Cup 2025', 'founders-cup-2025', 2025,
   '2025-03-14', '2025-03-15', 5, 10, 30);
insert into public.tournament_teams (tournament_id, team_id) values
  ('5eed0000-0000-0000-0000-0000000000d3', '5eed0000-0000-0000-0000-0000000000c1'),
  ('5eed0000-0000-0000-0000-0000000000d3', '5eed0000-0000-0000-0000-0000000000c2');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('5eed0000-0000-0000-0000-0000000000e3', '5eed0000-0000-0000-0000-0000000000d3', 'League', 'league', 1),
  ('5eed0000-0000-0000-0000-0000000000e4', '5eed0000-0000-0000-0000-0000000000d3', 'Final', 'knockout', 2);
insert into public.groups (id, stage_id, name) values
  ('5eed0000-0000-0000-0000-0000000000f2', '5eed0000-0000-0000-0000-0000000000e3', 'Table');
insert into public.group_teams (group_id, team_id) values
  ('5eed0000-0000-0000-0000-0000000000f2', '5eed0000-0000-0000-0000-0000000000c1'),
  ('5eed0000-0000-0000-0000-0000000000f2', '5eed0000-0000-0000-0000-0000000000c2');
insert into public.matches (id, tournament_id, stage_id, group_id, round_label, round_no, match_no, home_team_id, away_team_id, kickoff_at, venue) values
  ('5eed0000-0000-0000-0000-000000000b01', '5eed0000-0000-0000-0000-0000000000d3', '5eed0000-0000-0000-0000-0000000000e3', '5eed0000-0000-0000-0000-0000000000f2',
   'Matchday 1', null, 1, '5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-0000000000c2', '2025-03-14 09:00+06', 'School ground'),
  ('5eed0000-0000-0000-0000-000000000b02', '5eed0000-0000-0000-0000-0000000000d3', '5eed0000-0000-0000-0000-0000000000e3', '5eed0000-0000-0000-0000-0000000000f2',
   'Matchday 2', null, 2, '5eed0000-0000-0000-0000-0000000000c2', '5eed0000-0000-0000-0000-0000000000c1', '2025-03-14 11:00+06', 'School ground'),
  ('5eed0000-0000-0000-0000-000000000b03', '5eed0000-0000-0000-0000-0000000000d3', '5eed0000-0000-0000-0000-0000000000e4', null,
   'Final', 1, 3, '5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-0000000000c2', '2025-03-15 10:00+06', 'School ground');
update public.tournaments set status = 'upcoming' where id = '5eed0000-0000-0000-0000-0000000000d3';

-- The same sheets for all three matches: first 5 lines start (players_on_field = 5).
insert into public.match_lineups (match_id, person_id, team_id, sheet_order, jersey_number, position, is_starter)
select m.id, s.person_id, s.team_id, s.sheet_order, tm.jersey_number, fp.position, s.sheet_order <= 5
from (values ('5eed0000-0000-0000-0000-000000000b01'::uuid), ('5eed0000-0000-0000-0000-000000000b02'::uuid),
             ('5eed0000-0000-0000-0000-000000000b03'::uuid)) as m (id)
cross join (values
  ('5eed0000-0000-0000-0000-0000000000c1'::uuid, '5eed0000-0000-0000-0000-000000000003'::uuid, 1), -- Arif, GK
  ('5eed0000-0000-0000-0000-0000000000c1'::uuid, '5eed0000-0000-0000-0000-000000000001'::uuid, 2), -- Rahim, DEF
  ('5eed0000-0000-0000-0000-0000000000c1'::uuid, '5eed0000-0000-0000-0000-000000000005'::uuid, 3), -- Imran, MID
  ('5eed0000-0000-0000-0000-0000000000c1'::uuid, '5eed0000-0000-0000-0000-000000000004'::uuid, 4), -- Sabbir, FWD
  ('5eed0000-0000-0000-0000-0000000000c1'::uuid, '5eed0000-0000-0000-0000-000000000006'::uuid, 5), -- Fahim, DEF
  ('5eed0000-0000-0000-0000-0000000000c1'::uuid, '5eed0000-0000-0000-0000-000000000014'::uuid, 6), -- Mamun, FWD (sub)
  ('5eed0000-0000-0000-0000-0000000000c2'::uuid, '5eed0000-0000-0000-0000-000000000008'::uuid, 1), -- Shafiq, GK
  ('5eed0000-0000-0000-0000-0000000000c2'::uuid, '5eed0000-0000-0000-0000-000000000011'::uuid, 2), -- Zubair, DEF
  ('5eed0000-0000-0000-0000-0000000000c2'::uuid, '5eed0000-0000-0000-0000-000000000010'::uuid, 3), -- Rakib, MID
  ('5eed0000-0000-0000-0000-0000000000c2'::uuid, '5eed0000-0000-0000-0000-000000000007'::uuid, 4)  -- Mahfuz, FWD
) as s (team_id, person_id, sheet_order)
join public.football_profiles fp on fp.person_id = s.person_id
join public.team_members tm on tm.person_id = s.person_id and tm.team_id = s.team_id and tm.left_at is null;

update public.matches set status = 'live', started_at = kickoff_at
  where tournament_id = '5eed0000-0000-0000-0000-0000000000d3';
update public.tournaments set status = 'live' where id = '5eed0000-0000-0000-0000-0000000000d3';

insert into public.match_events (match_id, team_id, type, person_id, assist_person_id, minute) values
  ('5eed0000-0000-0000-0000-000000000b01', '5eed0000-0000-0000-0000-0000000000c1', 'goal', '5eed0000-0000-0000-0000-000000000004', '5eed0000-0000-0000-0000-000000000001', 8),
  ('5eed0000-0000-0000-0000-000000000b01', '5eed0000-0000-0000-0000-0000000000c1', 'goal', '5eed0000-0000-0000-0000-000000000005', null, 17),
  ('5eed0000-0000-0000-0000-000000000b01', '5eed0000-0000-0000-0000-0000000000c2', 'goal', '5eed0000-0000-0000-0000-000000000010', null, 21),
  ('5eed0000-0000-0000-0000-000000000b01', '5eed0000-0000-0000-0000-0000000000c2', 'yellow_card', '5eed0000-0000-0000-0000-000000000011', null, 25),
  ('5eed0000-0000-0000-0000-000000000b03', '5eed0000-0000-0000-0000-0000000000c1', 'goal', '5eed0000-0000-0000-0000-000000000004', null, 12),
  ('5eed0000-0000-0000-0000-000000000b03', '5eed0000-0000-0000-0000-0000000000c1', 'own_goal', '5eed0000-0000-0000-0000-000000000001', null, 26),
  ('5eed0000-0000-0000-0000-000000000b03', '5eed0000-0000-0000-0000-0000000000c2', 'red_card', '5eed0000-0000-0000-0000-000000000007', null, 28);

-- Full time: saves, the unused sub, awards; then the results (Matchday 2 is a draw, no winner).
insert into public.match_player_stats (match_id, person_id, saves) values
  ('5eed0000-0000-0000-0000-000000000b01', '5eed0000-0000-0000-0000-000000000003', 3),
  ('5eed0000-0000-0000-0000-000000000b01', '5eed0000-0000-0000-0000-000000000008', 4),
  ('5eed0000-0000-0000-0000-000000000b02', '5eed0000-0000-0000-0000-000000000003', 5),
  ('5eed0000-0000-0000-0000-000000000b02', '5eed0000-0000-0000-0000-000000000008', 6),
  ('5eed0000-0000-0000-0000-000000000b03', '5eed0000-0000-0000-0000-000000000003', 2),
  ('5eed0000-0000-0000-0000-000000000b03', '5eed0000-0000-0000-0000-000000000008', 3);
update public.match_lineups set appeared = false
  where match_id = '5eed0000-0000-0000-0000-000000000b02' and person_id = '5eed0000-0000-0000-0000-000000000014';
insert into public.match_awards (match_id, type, person_id) values
  ('5eed0000-0000-0000-0000-000000000b01', 'motm', '5eed0000-0000-0000-0000-000000000004'),
  ('5eed0000-0000-0000-0000-000000000b01', 'best_defender', '5eed0000-0000-0000-0000-000000000001'),
  ('5eed0000-0000-0000-0000-000000000b02', 'motm', '5eed0000-0000-0000-0000-000000000008'),
  ('5eed0000-0000-0000-0000-000000000b02', 'best_defender', '5eed0000-0000-0000-0000-000000000011'),
  ('5eed0000-0000-0000-0000-000000000b03', 'motm', '5eed0000-0000-0000-0000-000000000003'),
  ('5eed0000-0000-0000-0000-000000000b03', 'best_defender', '5eed0000-0000-0000-0000-000000000001');
update public.matches set status = 'finished', winner_team_id = '5eed0000-0000-0000-0000-0000000000c1',
    finished_at = kickoff_at + interval '40 minutes'
  where id = '5eed0000-0000-0000-0000-000000000b01';
update public.matches set status = 'finished', finished_at = kickoff_at + interval '40 minutes'
  where id = '5eed0000-0000-0000-0000-000000000b02';
update public.matches set status = 'finished', home_pens = 4, away_pens = 3,
    winner_team_id = '5eed0000-0000-0000-0000-0000000000c1', finished_at = kickoff_at + interval '50 minutes'
  where id = '5eed0000-0000-0000-0000-000000000b03';
update public.tournaments set status = 'completed' where id = '5eed0000-0000-0000-0000-0000000000d3';
