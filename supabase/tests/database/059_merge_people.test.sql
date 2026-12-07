-- Merge people (prd.md A6, schema.md 6; step 5.2): who can merge, the blockers, what moves, what is
-- kept, what happens to the dropped person, ratings, card_version and the audit log.
begin;
select plan(48);

-- ---------------------------------------------------------------- setup (as postgres)
-- A: admin · C: claimed "Rahim" (free agent) · U: unclaimed "Rahim C." with history, captain of T
-- O: owner of T and T2 · V: unclaimed, on M's sheet, in T · W: unclaimed, in T2, on M's sheet
-- D: claimed (both-claimed blocker) · S: unclaimed, in T (same-squad merge into V)
-- K: unclaimed, no football profile · E: claimed, free agent (account moves to K)
-- R: reporter (no profile) · Z: claimant (no profile)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a5900000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a59@example.com', '{}', '{}', now(), now()),
  ('a5900000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c59@example.com', '{}', '{}', now(), now()),
  ('a5900000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o59@example.com', '{}', '{}', now(), now()),
  ('a5900000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd59@example.com', '{}', '{}', now(), now()),
  ('a5900000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e59@example.com', '{}', '{}', now(), now()),
  ('a5900000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'z59@example.com', '{}', '{}', now(), now()),
  ('a5900000-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'r59@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a5900000-0000-0000-0000-0000000000e0';

insert into public.people (id, account_id, full_name, nickname, batch_year, photo_path) values
  ('b5900000-0000-0000-0000-0000000000e0', 'a5900000-0000-0000-0000-0000000000e0', 'Admin A', null, 2000, null),
  ('b5900000-0000-0000-0000-000000000001', 'a5900000-0000-0000-0000-000000000001', 'Rahim Chowdhury', null, null, null),
  ('b5900000-0000-0000-0000-000000000002', null, 'Rahim C.', 'Rahim', 2012,
   'b5900000-0000-0000-0000-000000000002/11111111-1111-4111-8111-111111111111.webp'),
  ('b5900000-0000-0000-0000-000000000003', 'a5900000-0000-0000-0000-000000000003', 'Owner O', null, 1999, null),
  ('b5900000-0000-0000-0000-000000000004', null, 'Keeper V', null, 2010, null),
  ('b5900000-0000-0000-0000-000000000005', null, 'Striker W', null, 2011, null),
  ('b5900000-0000-0000-0000-000000000006', 'a5900000-0000-0000-0000-000000000006', 'Claimed D', null, 2013, null),
  ('b5900000-0000-0000-0000-000000000007', null, 'Keeper V (twin entry)', null, null, null),
  ('b5900000-0000-0000-0000-000000000008', null, 'Owner K', null, null, null),
  ('b5900000-0000-0000-0000-000000000009', 'a5900000-0000-0000-0000-000000000009', 'Player E', 'Ee', 2015, null);
insert into public.football_profiles (person_id, position, bio) values
  ('b5900000-0000-0000-0000-0000000000e0', 'MID', null),
  ('b5900000-0000-0000-0000-000000000001', 'MID', null),
  ('b5900000-0000-0000-0000-000000000002', 'DEF', null),
  ('b5900000-0000-0000-0000-000000000003', 'MID', null),
  ('b5900000-0000-0000-0000-000000000004', 'GK', null),
  ('b5900000-0000-0000-0000-000000000005', 'FWD', null),
  ('b5900000-0000-0000-0000-000000000006', 'MID', null),
  ('b5900000-0000-0000-0000-000000000007', 'GK', null),
  ('b5900000-0000-0000-0000-000000000009', 'FWD', 'Left foot');
insert into public.people_private (person_id, phone) values
  ('b5900000-0000-0000-0000-000000000001', '+880 1700-000001'),
  ('b5900000-0000-0000-0000-000000000002', '01711-000002'),
  ('b5900000-0000-0000-0000-000000000009', '01711-000009');

insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c5900000-0000-0000-0000-000000000001', 'Merge FC', 'MFC', 'active', 'b5900000-0000-0000-0000-000000000003'),
  ('c5900000-0000-0000-0000-000000000002', 'Other FC', 'OFC', 'active', 'b5900000-0000-0000-0000-000000000003');
insert into public.team_members (team_id, person_id, jersey_number, joined_at, left_at, end_reason) values
  ('c5900000-0000-0000-0000-000000000002', 'b5900000-0000-0000-0000-000000000002', 4, now() - interval '2 years', now() - interval '1 year', 'left'),
  ('c5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000002', 5, now() - interval '1 year', null, null),
  ('c5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000004', 1, now(), null, null),
  ('c5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000007', 21, now(), null, null),
  ('c5900000-0000-0000-0000-000000000002', 'b5900000-0000-0000-0000-000000000005', 9, now(), null, null);
update public.teams set captain_person_id = 'b5900000-0000-0000-0000-000000000002'
  where id = 'c5900000-0000-0000-0000-000000000001';
insert into public.invites (team_id, person_id, status) values
  ('c5900000-0000-0000-0000-000000000002', 'b5900000-0000-0000-0000-000000000002', 'pending');
insert into public.claims (person_id, account_id, status) values
  ('b5900000-0000-0000-0000-000000000002', 'a5900000-0000-0000-0000-00000000000e', 'pending');
insert into public.profile_reports (person_id, reported_by, reason) values
  ('b5900000-0000-0000-0000-000000000002', 'a5900000-0000-0000-0000-00000000000f', 'other'),
  ('b5900000-0000-0000-0000-000000000001', 'a5900000-0000-0000-0000-00000000000f', 'fake_or_impersonation');

-- a finished match: V and U for Merge FC, W for Other FC
insert into public.tournaments (id, name, slug, season_year, status) values
  ('e5900000-0000-0000-0000-000000000001', 'Merge Cup', 'merge-cup-59', 2026, 'live');
insert into public.tournament_teams (tournament_id, team_id) values
  ('e5900000-0000-0000-0000-000000000001', 'c5900000-0000-0000-0000-000000000001'),
  ('e5900000-0000-0000-0000-000000000001', 'c5900000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f5900000-0000-0000-0000-000000000001', 'e5900000-0000-0000-0000-000000000001', 'Final', 'knockout', 1);
insert into public.matches (id, tournament_id, stage_id, round_no, round_label, home_team_id, away_team_id, status, started_at) values
  ('d5900000-0000-0000-0000-000000000001', 'e5900000-0000-0000-0000-000000000001', 'f5900000-0000-0000-0000-000000000001', 1, 'Final',
   'c5900000-0000-0000-0000-000000000001', 'c5900000-0000-0000-0000-000000000002', 'live', now());
insert into public.match_lineups (match_id, person_id, team_id, sheet_order, jersey_number, position, is_starter) values
  ('d5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000004', 'c5900000-0000-0000-0000-000000000001', 1, 1, 'GK', true),
  ('d5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000002', 'c5900000-0000-0000-0000-000000000001', 2, 5, 'DEF', true),
  ('d5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000005', 'c5900000-0000-0000-0000-000000000002', 1, 9, 'FWD', true);
insert into public.match_events (match_id, team_id, type, person_id, assist_person_id, minute) values
  ('d5900000-0000-0000-0000-000000000001', 'c5900000-0000-0000-0000-000000000001', 'goal', 'b5900000-0000-0000-0000-000000000002', 'b5900000-0000-0000-0000-000000000004', 10),
  ('d5900000-0000-0000-0000-000000000001', 'c5900000-0000-0000-0000-000000000001', 'goal', 'b5900000-0000-0000-0000-000000000004', 'b5900000-0000-0000-0000-000000000002', 20),
  ('d5900000-0000-0000-0000-000000000001', 'c5900000-0000-0000-0000-000000000002', 'yellow_card', 'b5900000-0000-0000-0000-000000000005', null, 30);
insert into public.match_player_stats (match_id, person_id, saves, clean_sheet_override) values
  ('d5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000002', 0, false);
insert into public.match_awards (match_id, type, person_id) values
  ('d5900000-0000-0000-0000-000000000001', 'motm', 'b5900000-0000-0000-0000-000000000002');
update public.matches set status = 'finished', finished_at = now(),
    winner_team_id = 'c5900000-0000-0000-0000-000000000001'
  where id = 'd5900000-0000-0000-0000-000000000001';
insert into public.tournament_awards (tournament_id, award, person_id) values
  ('e5900000-0000-0000-0000-000000000001', 'player_of_the_tournament', 'b5900000-0000-0000-0000-000000000002');

-- ---------------------------------------------------------------- O: not an admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5900000-0000-0000-0000-000000000003", "role": "authenticated"}', true);
select throws_ok($$ select public.merge_people_preview('b5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000002') $$,
  '42501', null, 'a non-admin can''t preview a merge');
select throws_ok($$ select public.merge_people('b5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000002', 'duplicate') $$,
  '42501', null, 'a non-admin can''t merge');
reset role;

-- ---------------------------------------------------------------- A: admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5900000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);

-- guards
select throws_ok($$ select public.merge_people('b5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000002', 'x') $$,
  '22023', null, 'a reason is required');
select throws_ok($$ select public.merge_people('b5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000001', 'duplicate') $$,
  '22023', null, 'a person can''t be merged into himself');
select throws_ok($$ select public.merge_people_preview('b5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-999999999999') $$,
  'P0002', null, 'an unknown person is refused');

-- blockers
select ok(public.merge_people_preview('b5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000006') -> 'blockers'
  ? 'Both profiles are claimed: each has its own login. Unlink one first.', 'two claimed profiles: blocker in the preview');
select throws_ok($$ select public.merge_people('b5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000006', 'duplicate') $$,
  '22023', 'Both profiles are claimed: each has its own login. Unlink one first.', 'and the merge is refused');
select throws_ok($$ select public.merge_people('b5900000-0000-0000-0000-000000000004', 'b5900000-0000-0000-0000-000000000002', 'duplicate') $$,
  '22023', 'Both are on a team sheet for the same match (1 match), so they can''t be the same player.',
  'two people on the same match sheet can''t be merged');
select throws_ok($$ select public.merge_people('b5900000-0000-0000-0000-000000000007', 'b5900000-0000-0000-0000-000000000005', 'duplicate') $$,
  '22023', 'Both are in a squad right now (Merge FC and Other FC). Remove one from his team first.',
  'two people in different squads can''t be merged');

-- the preview of the main merge: keep C (claimed, free agent), drop U (history)
select is(
  public.merge_people_preview('b5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000002'),
  jsonb_build_object('lineups', 1, 'goals_and_cards', 1, 'assists', 1, 'match_awards', 1,
    'tournament_awards', 1, 'memberships', 2, 'current_team_moves', true, 'same_team', false,
    'teams_owned', 0, 'teams_captained', 1, 'reports', 1, 'pending_invites', 1, 'pending_claims', 1,
    'account_moves', false, 'blockers', '[]'::jsonb),
  'the preview counts what would move and has no blocker');

select lives_ok($$ select public.merge_people('b5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000002', '  Same player, two IDs  ') $$,
  'the merge goes through');
reset role;

-- match history moved (checked as postgres)
select is((select count(*)::int from public.match_lineups where person_id = 'b5900000-0000-0000-0000-000000000001'), 1, 'the sheet line moved');
select is((select count(*)::int from public.match_events where person_id = 'b5900000-0000-0000-0000-000000000001' and type = 'goal'), 1, 'his goal moved');
select is((select count(*)::int from public.match_events where assist_person_id = 'b5900000-0000-0000-0000-000000000001'), 1, 'his assist moved');
select is((select count(*)::int from public.match_player_stats where person_id = 'b5900000-0000-0000-0000-000000000001'), 1, 'the full-time entry moved');
select is((select person_id from public.match_awards where match_id = 'd5900000-0000-0000-0000-000000000001'),
  'b5900000-0000-0000-0000-000000000001'::uuid, 'the MOM award moved');
select is((select person_id from public.tournament_awards where tournament_id = 'e5900000-0000-0000-0000-000000000001'),
  'b5900000-0000-0000-0000-000000000001'::uuid, 'the tournament award moved');
select is((select home_score from public.matches where id = 'd5900000-0000-0000-0000-000000000001'), 2::smallint, 'the score is unchanged');
select is((select count(*)::int from public.match_lineups where person_id = 'b5900000-0000-0000-0000-000000000002')
  + (select count(*)::int from public.match_events where 'b5900000-0000-0000-0000-000000000002' in (person_id, assist_person_id)), 0,
  'nothing in the match tables points at the dropped person');

-- memberships and teams
select results_eq(
  $$ select team_id, jersey_number, left_at is null from public.team_members
     where person_id = 'b5900000-0000-0000-0000-000000000001' order by joined_at $$,
  $$ values ('c5900000-0000-0000-0000-000000000002'::uuid, 4::smallint, false),
            ('c5900000-0000-0000-0000-000000000001'::uuid, 5::smallint, true) $$,
  'both memberships moved: the past one stays past, the current place and jersey move');
select is((select captain_person_id from public.teams where id = 'c5900000-0000-0000-0000-000000000001'),
  'b5900000-0000-0000-0000-000000000001'::uuid, 'the captaincy moved');
select is((select status::text from public.invites where person_id = 'b5900000-0000-0000-0000-000000000002'), 'cancelled', 'the pending invite is cancelled');
select is((select status::text from public.claims where person_id = 'b5900000-0000-0000-0000-000000000002'), 'cancelled', 'the pending claim is cancelled');
select is((select count(*)::int from public.profile_reports where person_id = 'b5900000-0000-0000-0000-000000000001' and status = 'open'), 1,
  'a reporter with open reports on both keeps one open report');
select is((select count(*)::int from public.profile_reports where person_id = 'b5900000-0000-0000-0000-000000000001'), 2,
  'and both reports now belong to the kept person');

-- details
select results_eq(
  $$ select p.full_name, p.nickname, p.batch_year::int, p.account_id, fp.position::text, pp.phone
     from public.people p
     join public.football_profiles fp on fp.person_id = p.id
     join public.people_private pp on pp.person_id = p.id
     where p.id = 'b5900000-0000-0000-0000-000000000001' $$,
  $$ values ('Rahim Chowdhury'::text, 'Rahim'::text, 2012, 'a5900000-0000-0000-0000-000000000001'::uuid, 'MID'::text, '+880 1700-000001'::text) $$,
  'the kept details stay; empty nickname and batch are filled from the dropped person; his phone stays');

-- the dropped person
select results_eq(
  $$ select deleted_at is not null, delete_reason, photo_path, account_id from public.people
     where id = 'b5900000-0000-0000-0000-000000000002' $$,
  $$ values (true, 'Merged into Rahim Chowdhury'::text, null::text, null::uuid) $$,
  'the dropped person is soft-deleted, says where he went, and has no photo');

-- ratings and card
select is((select appearances from public.football_ratings where person_id = 'b5900000-0000-0000-0000-000000000001'), 1, 'the kept person now has a rating');
select is((select count(*)::int from public.football_ratings where person_id = 'b5900000-0000-0000-0000-000000000002'), 0, 'the dropped person''s rating is gone');
select cmp_ok((select card_version from public.football_profiles where person_id = 'b5900000-0000-0000-0000-000000000001'), '>', 1, 'card_version is bumped');
select is((select goals::int from public.v_player_career_stats where person_id = 'b5900000-0000-0000-0000-000000000001'), 1, 'the career stats follow');

-- audit
select results_eq(
  $$ select actor, reason, before ->> 'drop_name', (after ->> 'lineups')::int from public.audit_log
     where action = 'person.merge' and row_id = 'b5900000-0000-0000-0000-000000000001' $$,
  $$ values ('a5900000-0000-0000-0000-0000000000e0'::uuid, 'Same player, two IDs'::text, 'Rahim C.'::text, 1) $$,
  'the merge is logged with the admin, the reason and the counts');

-- ---------------------------------------------------------------- same squad: keep V, drop S
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5900000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select is(public.merge_people_preview('b5900000-0000-0000-0000-000000000004', 'b5900000-0000-0000-0000-000000000007') ->> 'same_team', 'true',
  'the preview sees both are in the same squad');
select lives_ok($$ select public.merge_people('b5900000-0000-0000-0000-000000000004', 'b5900000-0000-0000-0000-000000000007', 'Same keeper') $$,
  'two people in the same squad can be merged');
reset role;
select results_eq(
  $$ select jersey_number, left_at is null, end_reason::text from public.team_members
     where person_id = 'b5900000-0000-0000-0000-000000000004' order by jersey_number $$,
  $$ values (1::smallint, true, null::text), (21::smallint, false, 'merged'::text) $$,
  'the kept person keeps his place; the dropped person''s row is ended as merged and moved');

-- ---------------------------------------------------------------- the account moves: keep K, drop E
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5900000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select is(public.merge_people_preview('b5900000-0000-0000-0000-000000000008', 'b5900000-0000-0000-0000-000000000009') ->> 'account_moves', 'true',
  'the preview says the login moves');
select lives_ok($$ select public.merge_people('b5900000-0000-0000-0000-000000000008', 'b5900000-0000-0000-0000-000000000009', 'He signed up himself') $$,
  'an unclaimed person can be kept over a claimed one');
reset role;
select is((select account_id from public.people where id = 'b5900000-0000-0000-0000-000000000008'),
  'a5900000-0000-0000-0000-000000000009'::uuid, 'the login moved to the kept person');
select is((select account_id from public.people where id = 'b5900000-0000-0000-0000-000000000009'), null, 'the dropped person has no login');
select results_eq(
  $$ select position::text, bio from public.football_profiles where person_id = 'b5900000-0000-0000-0000-000000000008' $$,
  $$ values ('FWD'::text, 'Left foot'::text) $$,
  'a kept person without a football ID gets the dropped person''s position and bio');
select results_eq(
  $$ select nickname, batch_year::int from public.people where id = 'b5900000-0000-0000-0000-000000000008' $$,
  $$ values ('Ee'::text, 2015) $$,
  'and his empty nickname and batch');
select is((select phone from public.people_private where person_id = 'b5900000-0000-0000-0000-000000000008'), '01711-000009', 'and his phone');

-- the signed-in player follows his profile
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5900000-0000-0000-0000-000000000009", "role": "authenticated"}', true);
select is(public.my_person_id(), 'b5900000-0000-0000-0000-000000000008'::uuid, 'E''s login now opens the kept profile');
reset role;

-- ---------------------------------------------------------------- after the merge
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5900000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok($$ select public.merge_people('b5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000002', 'again') $$,
  'P0002', null, 'a merged (deleted) person can''t be merged again');
select is((select count(*)::int from public.people where id = 'b5900000-0000-0000-0000-000000000002'), 0,
  'the dropped person is hidden everywhere (RLS)');
reset role;

-- no direct writes for anyone but the functions
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5900000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok($$ update public.match_lineups set person_id = 'b5900000-0000-0000-0000-000000000005'
  where person_id = 'b5900000-0000-0000-0000-000000000001' $$,
  '42501', null, 'even an admin can''t move match history by hand');
reset role;
select is((select count(*)::int from public.match_lineups where person_id = 'b5900000-0000-0000-0000-000000000001'), 1,
  'so the history is where the merge put it');
select is((select count(*)::int from public.audit_log where action = 'person.merge'
  and row_id in ('b5900000-0000-0000-0000-000000000001', 'b5900000-0000-0000-0000-000000000004',
                 'b5900000-0000-0000-0000-000000000008')), 3,
  'three merges, three entries (scoped: e2e runs leave their own entries behind)');

select * from finish();
rollback;
