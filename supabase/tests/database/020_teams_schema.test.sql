-- Teams schema (schema.md 4.2, 4.1 "card_version bumps", 4.6 "Team actions"): constraints,
-- unique indexes, the sport copy, the captain rules, card_version bumps and the audit triggers.
-- Everything here runs as postgres (the rules must hold whoever writes).
begin;
select plan(40);

-- ---------------------------------------------------------------- setup
-- O: owner of T1 (active) and T3 (pending) · C: captain of T1 · P: free agent · Q: in T2
-- K: owner of T2 (active) and T4 (rejected) · U: unclaimed member of T1
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a2000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000c0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000d0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'q2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k2@example.com', '{}', '{}', now(), now());

insert into public.people (id, account_id, full_name, batch_year) values
  ('b2000000-0000-0000-0000-0000000000a0', 'a2000000-0000-0000-0000-0000000000a0', 'Owner O', 2005),
  ('b2000000-0000-0000-0000-0000000000c0', 'a2000000-0000-0000-0000-0000000000c0', 'Captain C', 2010),
  ('b2000000-0000-0000-0000-0000000000b0', 'a2000000-0000-0000-0000-0000000000b0', 'Player P', 2012),
  ('b2000000-0000-0000-0000-0000000000d0', 'a2000000-0000-0000-0000-0000000000d0', 'Player Q', 2013),
  ('b2000000-0000-0000-0000-000000000020', 'a2000000-0000-0000-0000-000000000020', 'Owner K', 2001),
  ('b2000000-0000-0000-0000-0000000000aa', null, 'Unclaimed U', 2014);
insert into public.football_profiles (person_id, position) values
  ('b2000000-0000-0000-0000-0000000000a0', 'MID'),
  ('b2000000-0000-0000-0000-0000000000c0', 'DEF'),
  ('b2000000-0000-0000-0000-0000000000b0', 'FWD'),
  ('b2000000-0000-0000-0000-0000000000d0', 'GK'),
  ('b2000000-0000-0000-0000-000000000020', 'MID'),
  ('b2000000-0000-0000-0000-0000000000aa', 'FWD');

insert into public.teams (id, name, short_name, status, owner_person_id, requested_by, primary_color) values
  ('c2000000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b2000000-0000-0000-0000-0000000000a0', 'a2000000-0000-0000-0000-0000000000a0', '#112233'),
  ('c2000000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b2000000-0000-0000-0000-000000000020', null, '#2460A8'),
  ('c2000000-0000-0000-0000-000000000003', 'Pending FC', 'PFC', 'pending', 'b2000000-0000-0000-0000-0000000000a0', 'a2000000-0000-0000-0000-0000000000a0', '#2460A8'),
  ('c2000000-0000-0000-0000-000000000004', 'Rejected FC', 'RFC', 'rejected', 'b2000000-0000-0000-0000-000000000020', 'a2000000-0000-0000-0000-000000000020', '#2460A8');
insert into public.team_members (team_id, person_id, jersey_number, added_by) values
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000c0', 10, 'a2000000-0000-0000-0000-0000000000a0'),
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000aa', 7, 'a2000000-0000-0000-0000-0000000000a0'),
  ('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000d0', 9, 'a2000000-0000-0000-0000-000000000020');
update public.teams set captain_person_id = 'b2000000-0000-0000-0000-0000000000c0'
  where id = 'c2000000-0000-0000-0000-000000000001';
delete from public.audit_log;

-- ---------------------------------------------------------------- enums
select has_enum('public', 'sport', 'the sport enum exists');
select enum_has_labels('public', 'team_status', array['pending', 'active', 'rejected', 'archived'], 'team_status labels');
select enum_has_labels('public', 'invite_status', array['pending', 'accepted', 'declined', 'cancelled'], 'invite_status labels');
select enum_has_labels('public', 'membership_end', array['left', 'removed', 'merged'], 'membership_end labels');

-- ---------------------------------------------------------------- teams constraints
select throws_ok(
  $$ insert into public.teams (name, short_name, owner_person_id) values ('Short FC', 'AB', 'b2000000-0000-0000-0000-0000000000a0') $$,
  '23514', null, 'a 2-letter short name is refused');
select throws_ok(
  $$ insert into public.teams (name, short_name, owner_person_id) values ('Lower FC', 'abc', 'b2000000-0000-0000-0000-0000000000a0') $$,
  '23514', null, 'a lower-case short name is refused (stored upper-case)');
select throws_ok(
  $$ insert into public.teams (name, short_name, owner_person_id, primary_color) values ('Colour FC', 'CFC', 'b2000000-0000-0000-0000-0000000000a0', 'blue') $$,
  '23514', null, 'a non-hex colour is refused');
select throws_ok(
  $$ insert into public.teams (name, short_name, owner_person_id) values ('test fc', 'TFC', 'b2000000-0000-0000-0000-0000000000a0') $$,
  '23505', null, 'a team name is unique among pending and active teams, ignoring case');
select lives_ok(
  $$ insert into public.teams (name, short_name, owner_person_id) values ('Rejected FC', 'RFC', 'b2000000-0000-0000-0000-0000000000a0') $$,
  'a rejected team''s name can be used again');
select is((select primary_color from public.teams where name = 'Rejected FC' and status = 'pending'),
  '#2460A8', 'the default colour is used when none is given');

-- ---------------------------------------------------------------- team_members constraints
select is((select sport::text from public.team_members where person_id = 'b2000000-0000-0000-0000-0000000000c0'),
  'football', 'team_members.sport is copied from the team');
select throws_ok(
  $$ insert into public.team_members (team_id, person_id) values ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000d0') $$,
  '23505', null, 'one current team per sport: Q (in T2) can''t also be in T1');
select throws_ok(
  $$ insert into public.team_members (team_id, person_id, jersey_number) values ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0', 10) $$,
  '23505', null, 'jersey 10 is already taken in T1''s current squad');
select throws_ok(
  $$ insert into public.team_members (team_id, person_id, jersey_number) values ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0', 100) $$,
  '23514', null, 'jersey numbers are 0–99');
select throws_ok(
  $$ insert into public.team_members (team_id, person_id, left_at) values ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0', now()) $$,
  '23514', null, 'left_at needs an end_reason (and the other way round)');
select lives_ok(
  $$ insert into public.team_members (team_id, person_id, jersey_number) values ('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000b0', 10) $$,
  'the same jersey number is fine in another team');

-- Q leaves T2; his number and his one-team slot free up
update public.team_members set left_at = now(), end_reason = 'left'
  where person_id = 'b2000000-0000-0000-0000-0000000000d0';
select lives_ok(
  $$ insert into public.team_members (team_id, person_id, jersey_number) values ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000d0', 9) $$,
  'after leaving, Q can join another team');
select lives_ok(
  $$ insert into public.team_members (team_id, person_id, jersey_number) values ('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000020', 9) $$,
  'a leaver''s jersey number can be reused');

-- ---------------------------------------------------------------- captain rules
select throws_ok(
  $$ update public.teams set captain_person_id = 'b2000000-0000-0000-0000-0000000000a0' where id = 'c2000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'the captain must be a current member (the owner isn''t in the squad)');
select lives_ok(
  $$ update public.teams set captain_person_id = 'b2000000-0000-0000-0000-0000000000aa' where id = 'c2000000-0000-0000-0000-000000000001' $$,
  'an unclaimed current member can be captain');
update public.team_members set left_at = now(), end_reason = 'removed'
  where person_id = 'b2000000-0000-0000-0000-0000000000aa';
select is((select captain_person_id from public.teams where id = 'c2000000-0000-0000-0000-000000000001'),
  null, 'when the captain''s membership ends, the team has no captain');

-- ---------------------------------------------------------------- card_version bumps
-- (the setup memberships already bumped C, U and Q from 1 to 2)
select is((select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-0000000000d0'),
  4, 'Q''s card was bumped when he left T2 and again when he joined T1');
select is((select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-0000000000aa'),
  3, 'U''s card was bumped when his membership ended');
select is((select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-0000000000c0'),
  2, 'C''s card is untouched since he joined');

update public.teams set jersey_path = 'c2000000-0000-0000-0000-000000000001/x.webp' where id = 'c2000000-0000-0000-0000-000000000001';
select is((select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-0000000000c0'),
  2, 'a jersey photo change doesn''t bump cards (not on the card)');
update public.teams set name = 'Test United' where id = 'c2000000-0000-0000-0000-000000000001';
select results_eq(
  $$ select person_id, card_version from public.football_profiles
     where person_id in ('b2000000-0000-0000-0000-0000000000c0', 'b2000000-0000-0000-0000-0000000000d0',
                         'b2000000-0000-0000-0000-0000000000aa', 'b2000000-0000-0000-0000-0000000000b0')
     order by person_id $$,
  $$ values ('b2000000-0000-0000-0000-0000000000aa'::uuid, 3), ('b2000000-0000-0000-0000-0000000000b0'::uuid, 2),
            ('b2000000-0000-0000-0000-0000000000c0'::uuid, 3), ('b2000000-0000-0000-0000-0000000000d0'::uuid, 5) $$,
  'a team name change bumps every current member (C, Q) but not the ex-member U or P in another team');
update public.teams set short_name = 'TUN' where id = 'c2000000-0000-0000-0000-000000000001';
update public.teams set logo_path = 'c2000000-0000-0000-0000-000000000001/l.webp' where id = 'c2000000-0000-0000-0000-000000000001';
update public.teams set primary_color = '#ABCDEF' where id = 'c2000000-0000-0000-0000-000000000001';
select is((select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-0000000000c0'),
  6, 'short name, logo and colour changes each bump the squad''s cards');
select cmp_ok((select updated_at from public.teams where id = 'c2000000-0000-0000-0000-000000000001'), '>=',
  (select created_at from public.teams where id = 'c2000000-0000-0000-0000-000000000001'), 'updated_at is maintained');

-- ---------------------------------------------------------------- invites
insert into public.invites (team_id, person_id, invited_by) values
  ('c2000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-0000000000b0', 'a2000000-0000-0000-0000-0000000000a0');
select throws_ok(
  $$ insert into public.invites (team_id, person_id) values ('c2000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-0000000000b0') $$,
  '23505', null, 'one pending invite per team and person');
update public.invites set status = 'declined', responded_at = now()
  where team_id = 'c2000000-0000-0000-0000-000000000003' and person_id = 'b2000000-0000-0000-0000-0000000000b0';
select lives_ok(
  $$ insert into public.invites (team_id, person_id) values ('c2000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-0000000000b0') $$,
  'after a decline, a new invite can be sent');

-- ---------------------------------------------------------------- audit log
select is((select count(*)::int from public.audit_log where action = 'team.pending'), 1,
  'a new team is logged with its status');
select is((select count(*)::int from public.audit_log where action = 'membership.add'), 3,
  'every membership added since setup is logged');
select is((select count(*)::int from public.audit_log where action = 'membership.end'), 2,
  'every membership ended is logged');
select results_eq(
  $$ select before, after from public.audit_log where action = 'team.captain' order by id $$,
  $$ values ('{"captain_person_id": "b2000000-0000-0000-0000-0000000000c0"}'::jsonb, '{"captain_person_id": "b2000000-0000-0000-0000-0000000000aa"}'::jsonb),
            ('{"captain_person_id": "b2000000-0000-0000-0000-0000000000aa"}'::jsonb, '{"captain_person_id": null}'::jsonb) $$,
  'captain changes are logged with before and after (incl. the automatic clear)');
select is((select count(*)::int from public.audit_log where action = 'team.update'), 5,
  'each team detail change is logged as team.update');
select is((select count(*)::int from public.audit_log where action = 'invite.pending'), 2,
  'new invites are logged');
select is((select count(*)::int from public.audit_log where action = 'invite.declined'), 1,
  'invite status changes are logged');

update public.teams set status = 'archived' where id = 'c2000000-0000-0000-0000-000000000004';
select is((select count(*)::int from public.audit_log where action = 'team.archived'), 1,
  'a team status change is logged as team.<status>');
update public.teams set owner_person_id = 'b2000000-0000-0000-0000-0000000000a0' where id = 'c2000000-0000-0000-0000-000000000004';
select is((select count(*)::int from public.audit_log where action = 'team.owner'), 1,
  'an owner change is logged');

-- membership.end rows name the reason
select results_eq(
  $$ select after ->> 'end_reason' from public.audit_log where action = 'membership.end' order by id $$,
  $$ values ('left'::text), ('removed'::text) $$,
  'membership.end carries the end reason');

select * from finish();
rollback;
