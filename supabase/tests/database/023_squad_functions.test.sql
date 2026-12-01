-- Squad functions (schema.md 6; prd.md T5–T8, 6.1; appflow.md 6): invite_player, respond_invite,
-- cancel_invite, add_unclaimed_player, set_jersey, set_player_position, remove_member, leave_team.
begin;
select plan(77);

-- ---------------------------------------------------------------- setup (as postgres)
-- O: owner of T1 (active) and T3 (pending) · C: captain of T1 · P, R, S: free agents · Q: in T2
-- X: admin · B: blocked · N: account with no person · K: owner of T2 · U: unclaimed member of T1
-- V: unclaimed free agent · D: deleted
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a2000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000c0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000d0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'q2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000f0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-000000000030', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'r2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-000000000040', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 's2@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a2000000-0000-0000-0000-0000000000e0';
update public.accounts set status = 'blocked', blocked_reason = 'test' where id = 'a2000000-0000-0000-0000-0000000000f0';

insert into public.people (id, account_id, full_name, batch_year, deleted_at) values
  ('b2000000-0000-0000-0000-0000000000a0', 'a2000000-0000-0000-0000-0000000000a0', 'Owner O', 2005, null),
  ('b2000000-0000-0000-0000-0000000000c0', 'a2000000-0000-0000-0000-0000000000c0', 'Captain C', 2010, null),
  ('b2000000-0000-0000-0000-0000000000b0', 'a2000000-0000-0000-0000-0000000000b0', 'Player P', 2012, null),
  ('b2000000-0000-0000-0000-0000000000d0', 'a2000000-0000-0000-0000-0000000000d0', 'Player Q', 2013, null),
  ('b2000000-0000-0000-0000-0000000000e0', 'a2000000-0000-0000-0000-0000000000e0', 'Admin X', 2000, null),
  ('b2000000-0000-0000-0000-0000000000f0', 'a2000000-0000-0000-0000-0000000000f0', 'Blocked B', 2011, null),
  ('b2000000-0000-0000-0000-000000000020', 'a2000000-0000-0000-0000-000000000020', 'Owner K', 2001, null),
  ('b2000000-0000-0000-0000-000000000030', 'a2000000-0000-0000-0000-000000000030', 'Player R', 2015, null),
  ('b2000000-0000-0000-0000-000000000040', 'a2000000-0000-0000-0000-000000000040', 'Player S', 2016, null),
  ('b2000000-0000-0000-0000-0000000000aa', null, 'Unclaimed U', 2014, null),
  ('b2000000-0000-0000-0000-0000000000bb', null, 'Unclaimed V', 2017, null),
  ('b2000000-0000-0000-0000-0000000000dd', null, 'Deleted D', 2017, now());
insert into public.football_profiles (person_id, position)
  select id, 'MID' from public.people where id::text like 'b2000000-%';

insert into public.teams (id, name, short_name, status, owner_person_id, requested_by) values
  ('c2000000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b2000000-0000-0000-0000-0000000000a0', 'a2000000-0000-0000-0000-0000000000a0'),
  ('c2000000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b2000000-0000-0000-0000-000000000020', null),
  ('c2000000-0000-0000-0000-000000000003', 'Pending FC', 'PFC', 'pending', 'b2000000-0000-0000-0000-0000000000a0', 'a2000000-0000-0000-0000-0000000000a0');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000c0', 10),
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000aa', 7),
  ('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000d0', 9);
update public.teams set captain_person_id = 'b2000000-0000-0000-0000-0000000000c0'
  where id = 'c2000000-0000-0000-0000-000000000001';
delete from public.audit_log;

-- ================================================================ invite_player
-- P: a plain player
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000030') $$,
  '42501', null, 'a plain player can''t invite');
reset role;
-- K: owner of another team
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000020", "role": "authenticated"}', true);
select throws_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000030') $$,
  '42501', null, 'another team''s owner can''t invite to this team');
reset role;
-- B: blocked (but is T1's... nothing; blocked accounts have no powers)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000f0", "role": "authenticated"}', true);
select throws_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000030') $$,
  '42501', null, 'a blocked account can''t invite');
reset role;
-- O: owner of T1 and pending T3
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select throws_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-000000000030') $$,
  '22023', null, 'a pending team can''t invite yet');
reset role;
-- C: captain of T1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000bb') $$,
  '22023', null, 'an unclaimed person can''t be invited (add him directly)');
select throws_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000d0') $$,
  '23505', null, 'a player who is in a team can''t be invited');
select throws_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000dd') $$,
  'P0002', null, 'a deleted person can''t be invited');
select throws_ok($$ select public.invite_player('c2000000-0000-0000-0000-999999999999', 'b2000000-0000-0000-0000-0000000000b0') $$,
  'P0002', null, 'an unknown team is refused');
select lives_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0') $$,
  'the captain invites free agent P');
select throws_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0') $$,
  '23505', null, 'P can''t be invited twice by the same team');
select lives_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000030') $$,
  'the captain invites free agent R');
select lives_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000040') $$,
  'the captain invites free agent S');
select results_eq(
  $$ select status::text, invited_by from public.invites where person_id = 'b2000000-0000-0000-0000-0000000000b0' $$,
  $$ values ('pending'::text, 'a2000000-0000-0000-0000-0000000000c0'::uuid) $$,
  'the invite is pending, sent by the captain');
reset role;
-- K invites P to T2 as well
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000020", "role": "authenticated"}', true);
select lives_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000b0') $$,
  'another team invites P too');
reset role;

-- ================================================================ respond_invite
-- Q: not the invitee
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000d0", "role": "authenticated"}', true);
select throws_ok($$ select public.respond_invite((select id from public.invites where person_id = 'b2000000-0000-0000-0000-0000000000b0' and team_id = 'c2000000-0000-0000-0000-000000000001'), true) $$,
  'P0002', null, 'only the invited player can respond');
reset role;
-- P accepts T1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select lives_ok($$ select public.respond_invite((select id from public.invites where person_id = 'b2000000-0000-0000-0000-0000000000b0' and team_id = 'c2000000-0000-0000-0000-000000000001'), true) $$,
  'P accepts T1''s invite');
select results_eq(
  $$ select team_id, jersey_number, left_at, added_by from public.team_members where person_id = 'b2000000-0000-0000-0000-0000000000b0' $$,
  $$ values ('c2000000-0000-0000-0000-000000000001'::uuid, null::smallint, null::timestamptz, 'a2000000-0000-0000-0000-0000000000c0'::uuid) $$,
  'P is in T1''s squad without a number yet, added by the inviter');
select results_eq(
  $$ select t.name, i.status::text, i.responded_at is not null from public.invites i join public.teams t on t.id = i.team_id
     where i.person_id = 'b2000000-0000-0000-0000-0000000000b0' order by t.name $$,
  $$ values ('Old Boys FC'::text, 'cancelled'::text, true), ('Test FC'::text, 'accepted'::text, true) $$,
  'the accepted invite is marked, the other pending one is cancelled');
select throws_ok($$ select public.respond_invite((select id from public.invites where person_id = 'b2000000-0000-0000-0000-0000000000b0' and team_id = 'c2000000-0000-0000-0000-000000000002'), true) $$,
  '22023', null, 'a cancelled invite can''t be accepted');
select is((select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-0000000000b0'),
  2, 'joining a team bumps the card');
reset role;
-- R declines
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000030", "role": "authenticated"}', true);
select lives_ok($$ select public.respond_invite((select id from public.invites where person_id = 'b2000000-0000-0000-0000-000000000030'), false) $$,
  'R declines');
select is((select status::text from public.invites where person_id = 'b2000000-0000-0000-0000-000000000030'),
  'declined', 'the invite is declined');
select is((select count(*)::int from public.team_members where person_id = 'b2000000-0000-0000-0000-000000000030'),
  0, 'and R is in no squad');
reset role;
-- S joined T2 another way in the meantime (as postgres), then tries to accept T1
insert into public.team_members (team_id, person_id) values ('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000040');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000040", "role": "authenticated"}', true);
select throws_ok($$ select public.respond_invite((select id from public.invites where person_id = 'b2000000-0000-0000-0000-000000000040'), true) $$,
  '23505', null, 'a player who joined another team can''t accept');
reset role;

-- ================================================================ cancel_invite
-- C invites V? no: V is unclaimed. C invites R again, then cancels.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select lives_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000030') $$,
  'after a decline the captain can invite R again');
reset role;
-- P (a member, not a manager) can't cancel it
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok($$ select public.cancel_invite((select id from public.invites where person_id = 'b2000000-0000-0000-0000-000000000030' and status = 'pending')) $$,
  'P0002', null, 'a squad member who isn''t a manager can''t cancel an invite');
reset role;
-- O (owner) cancels it
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select lives_ok($$ select public.cancel_invite((select id from public.invites where person_id = 'b2000000-0000-0000-0000-000000000030' and status = 'pending')) $$,
  'the owner cancels a pending invite');
select is((select count(*)::int from public.invites where person_id = 'b2000000-0000-0000-0000-000000000030' and status = 'cancelled'),
  1, 'the invite is cancelled');
select throws_ok($$ select public.cancel_invite((select id from public.invites where person_id = 'b2000000-0000-0000-0000-000000000030' and status = 'cancelled')) $$,
  '22023', null, 'a closed invite can''t be cancelled again');
reset role;

-- ================================================================ add_unclaimed_player
-- P: member but not a manager
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok($$ select public.add_unclaimed_player('c2000000-0000-0000-0000-000000000001', 'Nobody New', 2010, 'FWD', 11) $$,
  '42501', null, 'a squad member can''t add players');
reset role;
-- O on the pending team
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select throws_ok($$ select public.add_unclaimed_player('c2000000-0000-0000-0000-000000000003', 'Nobody New', 2010, 'FWD', 11) $$,
  '22023', null, 'a pending team can''t build a squad yet');
reset role;
-- C: captain
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.add_unclaimed_player('c2000000-0000-0000-0000-000000000001', 'N', 2010, 'FWD', 11) $$,
  '22023', null, 'the name must be 2–80 characters');
select throws_ok($$ select public.add_unclaimed_player('c2000000-0000-0000-0000-000000000001', 'Nobody New', 2010, null, 11) $$,
  '22023', null, 'position is required');
select throws_ok($$ select public.add_unclaimed_player('c2000000-0000-0000-0000-000000000001', 'Nobody New', 2999, 'FWD', 11) $$,
  '22023', null, 'the batch year can''t be in the future');
select throws_ok($$ select public.add_unclaimed_player('c2000000-0000-0000-0000-000000000001', 'Nobody New', 2010, 'FWD', 100) $$,
  '22023', null, 'jersey numbers are 0–99');
select throws_ok($$ select public.add_unclaimed_player('c2000000-0000-0000-0000-000000000001', 'Nobody New', 2010, 'FWD', 10) $$,
  '23505', null, 'jersey 10 is taken by the captain');
select lives_ok($$ select public.add_unclaimed_player('c2000000-0000-0000-0000-000000000001', '  Nobody New ', 2010, 'FWD', 11) $$,
  'the captain adds a player who isn''t on the app');
select lives_ok($$ select public.add_unclaimed_player('c2000000-0000-0000-0000-000000000001', 'No Number Yet', null, 'GK', null) $$,
  'the jersey number and batch are optional');
select results_eq(
  $$ select p.account_id, p.full_name, p.batch_year, p.created_by, fp.position::text, tm.team_id, tm.jersey_number, tm.added_by
     from public.people p
     join public.football_profiles fp on fp.person_id = p.id
     join public.team_members tm on tm.person_id = p.id and tm.left_at is null
     where p.full_name = 'Nobody New' $$,
  $$ values (null::uuid, 'Nobody New'::text, 2010::smallint, 'a2000000-0000-0000-0000-0000000000c0'::uuid, 'FWD'::text,
             'c2000000-0000-0000-0000-000000000001'::uuid, 11::smallint, 'a2000000-0000-0000-0000-0000000000c0'::uuid) $$,
  'an unclaimed person with a profile and a current membership, all by the captain');
select is((select count(*)::int from public.team_members where team_id = 'c2000000-0000-0000-0000-000000000001' and left_at is null),
  5, 'T1 now has 5 current members (C, U, P, and the two new ones)');
select is((select count(*)::int from public.people_private where person_id in (select id from public.people where full_name = 'Nobody New')),
  0, 'the captain can''t read the new player''s private row');
reset role;
select is((select count(*)::int from public.people_private where person_id in (select id from public.people where full_name = 'Nobody New')),
  1, 'but it exists (empty phone), like for every person');

-- ================================================================ set_jersey
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok($$ select public.set_jersey('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0', 8) $$,
  '42501', null, 'a player can''t set his own number');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.set_jersey('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0', 150) $$,
  '22023', null, 'jersey numbers are 0–99');
select throws_ok($$ select public.set_jersey('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0', 10) $$,
  '23505', null, 'the captain''s 10 is taken');
select throws_ok($$ select public.set_jersey('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000d0', 8) $$,
  'P0002', null, 'a player from another team isn''t in this squad');
select lives_ok($$ select public.set_jersey('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0', 8) $$,
  'the captain gives P number 8');
select lives_ok($$ select public.set_jersey('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0', 8) $$,
  'setting the same number again is fine');
select lives_ok($$ select public.set_jersey('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000c0', 0) $$,
  '0 is a valid number');
select lives_ok($$ select public.set_jersey('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000aa', null) $$,
  'null clears a number');
select results_eq(
  $$ select person_id, jersey_number from public.team_members where team_id = 'c2000000-0000-0000-0000-000000000001' and left_at is null
     and person_id in ('b2000000-0000-0000-0000-0000000000b0', 'b2000000-0000-0000-0000-0000000000c0', 'b2000000-0000-0000-0000-0000000000aa') order by person_id $$,
  $$ values ('b2000000-0000-0000-0000-0000000000aa'::uuid, null::smallint), ('b2000000-0000-0000-0000-0000000000b0'::uuid, 8::smallint),
            ('b2000000-0000-0000-0000-0000000000c0'::uuid, 0::smallint) $$,
  'the numbers are saved');
reset role;

-- ================================================================ set_player_position
-- P: plain member
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok($$ select public.set_player_position('b2000000-0000-0000-0000-0000000000aa', 'GK') $$,
  '42501', null, 'a plain member can''t change a team-mate''s position');
select throws_ok($$ select public.set_player_position('b2000000-0000-0000-0000-0000000000b0', 'GK') $$,
  '42501', null, 'nor his own through this function (he uses update_my_profile)');
reset role;
-- C: captain
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.set_player_position('b2000000-0000-0000-0000-0000000000d0', 'GK') $$,
  '42501', null, 'a captain can''t change another team''s player');
select throws_ok($$ select public.set_player_position('b2000000-0000-0000-0000-0000000000bb', 'GK') $$,
  '42501', null, 'nor a free agent''s');
select throws_ok($$ select public.set_player_position('b2000000-0000-0000-0000-0000000000aa', null) $$,
  '22023', null, 'position is required');
select throws_ok($$ select public.set_player_position('b2000000-0000-0000-0000-0000000000dd', 'GK') $$,
  'P0002', null, 'a deleted person is not found');
select lives_ok($$ select public.set_player_position('b2000000-0000-0000-0000-0000000000aa', 'GK') $$,
  'the captain changes a squad player''s position');
select results_eq(
  $$ select position::text, card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-0000000000aa' $$,
  $$ values ('GK'::text, 3) $$,
  'the position changed and the card was bumped (joining was the first bump)');
select lives_ok($$ select public.set_player_position('b2000000-0000-0000-0000-0000000000aa', 'GK') $$,
  'setting the same position is a no-op');
reset role;
select results_eq(
  $$ select actor, before, after from public.audit_log where action = 'person.position' $$,
  $$ values ('a2000000-0000-0000-0000-0000000000c0'::uuid, '{"position": "MID"}'::jsonb, '{"position": "GK"}'::jsonb) $$,
  'the change is in the audit log once, with before and after (the no-op isn''t logged)');
-- X: admin changes anyone's
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok($$ select public.set_player_position('b2000000-0000-0000-0000-0000000000bb', 'DEF') $$,
  'an admin changes a free agent''s position');
reset role;

-- ================================================================ remove_member
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok($$ select public.remove_member('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000aa') $$,
  '42501', null, 'a plain member can''t remove players');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.remove_member('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000d0') $$,
  '42501', null, 'a captain can''t remove from another team');
select throws_ok($$ select public.remove_member('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000d0') $$,
  'P0002', null, 'a non-member can''t be removed');
select lives_ok($$ select public.remove_member('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000aa') $$,
  'the captain removes U');
select results_eq(
  $$ select left_at is not null, end_reason::text from public.team_members where person_id = 'b2000000-0000-0000-0000-0000000000aa' $$,
  $$ values (true, 'removed'::text) $$,
  'the membership is ended as removed, not deleted');
select throws_ok($$ select public.remove_member('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000aa') $$,
  'P0002', null, 'he can''t be removed twice');
reset role;
-- O removes the captain
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select lives_ok($$ select public.remove_member('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000c0') $$,
  'the owner removes the captain');
select is((select captain_person_id from public.teams where id = 'c2000000-0000-0000-0000-000000000001'),
  null, 'the team has no captain now');
reset role;
-- C has no powers any more
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.set_jersey('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0', 9) $$,
  '42501', null, 'the ex-captain can''t manage the squad any more');
reset role;

-- ================================================================ leave_team
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000010", "role": "authenticated"}', true);
select throws_ok($$ select public.leave_team('c2000000-0000-0000-0000-000000000001') $$,
  'P0002', null, 'an account without a football ID has no team to leave');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000d0", "role": "authenticated"}', true);
select throws_ok($$ select public.leave_team('c2000000-0000-0000-0000-000000000001') $$,
  'P0002', null, 'you can''t leave a team you''re not in');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select lives_ok($$ select public.leave_team('c2000000-0000-0000-0000-000000000001') $$, 'P leaves T1');
select results_eq(
  $$ select left_at is not null, end_reason::text from public.team_members where person_id = 'b2000000-0000-0000-0000-0000000000b0' $$,
  $$ values (true, 'left'::text) $$,
  'the membership is ended as left');
select is((select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-0000000000b0'),
  3, 'leaving bumps the card');
reset role;
-- P is a free agent again: K can invite him
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000020", "role": "authenticated"}', true);
select lives_ok($$ select public.invite_player('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000b0') $$,
  'after leaving, P can be invited again');
reset role;

select * from finish();
rollback;
