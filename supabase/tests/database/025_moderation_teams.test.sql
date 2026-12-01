-- The team-aware moderation functions (schema.md 6, step 2.1): set_card_photo by a team manager,
-- admin_delete_profile ending memberships, cancelling invites and handing over owned teams, and
-- admin_unlink_and_block leaving the profile's teams alone.
begin;
select plan(27);

-- ---------------------------------------------------------------- setup (as postgres)
-- O: owner of T1 and T3 · C: captain of T1 · P: claimed member of T1 · K: owner of T2
-- X: admin with a football ID · Y: admin without one · U: unclaimed member of T1 · Z: claimed member of T2
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a2000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000c0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'y2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-000000000050', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'z2@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true
  where id in ('a2000000-0000-0000-0000-0000000000e0', 'a2000000-0000-0000-0000-0000000000e1');

insert into public.people (id, account_id, full_name) values
  ('b2000000-0000-0000-0000-0000000000a0', 'a2000000-0000-0000-0000-0000000000a0', 'Owner O'),
  ('b2000000-0000-0000-0000-0000000000c0', 'a2000000-0000-0000-0000-0000000000c0', 'Captain C'),
  ('b2000000-0000-0000-0000-0000000000b0', 'a2000000-0000-0000-0000-0000000000b0', 'Player P'),
  ('b2000000-0000-0000-0000-0000000000e0', 'a2000000-0000-0000-0000-0000000000e0', 'Admin X'),
  ('b2000000-0000-0000-0000-000000000020', 'a2000000-0000-0000-0000-000000000020', 'Owner K'),
  ('b2000000-0000-0000-0000-000000000050', 'a2000000-0000-0000-0000-000000000050', 'Player Z'),
  ('b2000000-0000-0000-0000-0000000000aa', null, 'Unclaimed U');
insert into public.football_profiles (person_id, position)
  select id, 'MID' from public.people where id::text like 'b2000000-%';
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c2000000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b2000000-0000-0000-0000-0000000000a0'),
  ('c2000000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b2000000-0000-0000-0000-000000000020'),
  ('c2000000-0000-0000-0000-000000000003', 'Pending FC', 'PFC', 'pending', 'b2000000-0000-0000-0000-0000000000a0');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000c0', 10),
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0', 8),
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000aa', 7),
  ('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000050', 9);
update public.teams set captain_person_id = 'b2000000-0000-0000-0000-0000000000c0'
  where id = 'c2000000-0000-0000-0000-000000000001';
-- K's team has invited P
insert into public.invites (team_id, person_id, invited_by) values
  ('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000b0', 'a2000000-0000-0000-0000-000000000020');
insert into storage.objects (bucket_id, name) values
  ('avatars', 'b2000000-0000-0000-0000-0000000000aa/11111111-1111-4111-8111-111111111111.webp'),
  ('avatars', 'b2000000-0000-0000-0000-0000000000aa/11111111-1111-4111-8111-111111111111-cutout.png'),
  ('avatars', 'b2000000-0000-0000-0000-0000000000b0/22222222-2222-4222-8222-222222222222.webp');
delete from public.audit_log;

-- ================================================================ set_card_photo by team managers
-- K: another team's owner
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000020", "role": "authenticated"}', true);
select throws_ok($$ select public.set_card_photo('b2000000-0000-0000-0000-0000000000aa',
    'b2000000-0000-0000-0000-0000000000aa/11111111-1111-4111-8111-111111111111.webp', null, 'original', null) $$,
  '42501', null, 'another team''s owner can''t set U''s photo');
reset role;
-- P: plain member
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok($$ select public.set_card_photo('b2000000-0000-0000-0000-0000000000aa',
    'b2000000-0000-0000-0000-0000000000aa/11111111-1111-4111-8111-111111111111.webp', null, 'original', null) $$,
  '42501', null, 'a plain team-mate can''t set U''s photo');
reset role;
-- C: captain
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.set_card_photo('b2000000-0000-0000-0000-0000000000b0',
    'b2000000-0000-0000-0000-0000000000b0/22222222-2222-4222-8222-222222222222.webp', null, 'original', null) $$,
  '42501', null, 'the captain can''t set a claimed team-mate''s photo');
select lives_ok($$ select public.set_card_photo('b2000000-0000-0000-0000-0000000000aa',
    'b2000000-0000-0000-0000-0000000000aa/11111111-1111-4111-8111-111111111111.webp',
    'b2000000-0000-0000-0000-0000000000aa/11111111-1111-4111-8111-111111111111-cutout.png', 'cutout', '{"x": 0.5, "y": 0.2, "zoom": 1.2}') $$,
  'the captain sets an unclaimed team-mate''s photo');
select results_eq(
  $$ select p.photo_path, fp.card_cutout_path, fp.card_photo_mode::text from public.people p
     join public.football_profiles fp on fp.person_id = p.id where p.id = 'b2000000-0000-0000-0000-0000000000aa' $$,
  $$ values ('b2000000-0000-0000-0000-0000000000aa/11111111-1111-4111-8111-111111111111.webp'::text,
             'b2000000-0000-0000-0000-0000000000aa/11111111-1111-4111-8111-111111111111-cutout.png'::text, 'cutout'::text) $$,
  'the photo fields are saved');
reset role;
-- O: owner
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select lives_ok($$ select public.set_card_photo('b2000000-0000-0000-0000-0000000000aa',
    'b2000000-0000-0000-0000-0000000000aa/11111111-1111-4111-8111-111111111111.webp', null, 'original', null) $$,
  'the owner can too');
reset role;
-- after U leaves, the captain can't any more
update public.team_members set left_at = now(), end_reason = 'removed'
  where person_id = 'b2000000-0000-0000-0000-0000000000aa';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.set_card_photo('b2000000-0000-0000-0000-0000000000aa',
    'b2000000-0000-0000-0000-0000000000aa/11111111-1111-4111-8111-111111111111.webp', null, 'original', null) $$,
  '42501', null, 'once U has left the team, the captain can''t set his photo');
reset role;
-- X: admin still can (unclaimed)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok($$ select public.set_card_photo('b2000000-0000-0000-0000-0000000000aa',
    'b2000000-0000-0000-0000-0000000000aa/11111111-1111-4111-8111-111111111111.webp', null, 'original', null) $$,
  'an admin sets any unclaimed person''s photo');
reset role;
delete from public.audit_log;

-- ================================================================ admin_delete_profile: a squad member
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok($$ select public.admin_delete_profile('b2000000-0000-0000-0000-0000000000b0', 'Fake profile') $$,
  'an admin deletes P, a member of T1 with a pending invite from T2');
select results_eq(
  $$ select left_at is not null, end_reason::text from public.team_members where person_id = 'b2000000-0000-0000-0000-0000000000b0' $$,
  $$ values (true, 'removed'::text) $$,
  'his membership is ended as removed (history kept)');
select is((select status::text from public.invites where person_id = 'b2000000-0000-0000-0000-0000000000b0'),
  'cancelled', 'his pending invite is cancelled');
select is((select status::text from public.accounts where id = 'a2000000-0000-0000-0000-0000000000b0'),
  'blocked', 'his account is blocked');
select results_eq(
  $$ select action from public.audit_log where reason = 'Fake profile' order by action $$,
  $$ values ('account.block'::text), ('email.block'::text), ('invite.cancelled'::text), ('membership.end'::text),
            ('person.delete'::text) $$,
  'every effect is in the audit log with the reason (P had no photo to remove)');

-- ================================================================ admin_delete_profile: the captain
select lives_ok($$ select public.admin_delete_profile('b2000000-0000-0000-0000-0000000000c0', 'Abusive captain') $$,
  'an admin deletes the captain');
select is((select captain_person_id from public.teams where id = 'c2000000-0000-0000-0000-000000000001'),
  null, 'the team has no captain');
select is((select count(*)::int from public.team_members where team_id = 'c2000000-0000-0000-0000-000000000001' and left_at is null),
  0, 'T1 has no current members left');
reset role;

-- ================================================================ admin_delete_profile: an owner
-- Y: admin without a football ID
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000e1", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_delete_profile('b2000000-0000-0000-0000-0000000000a0', 'Fake owner') $$,
  '22023', null, 'an admin without a football ID can''t delete an owner (nobody to hand the teams to)');
select is((select deleted_at from public.people where id = 'b2000000-0000-0000-0000-0000000000a0'), null,
  'and nothing happened to O');
reset role;
-- X: admin with a football ID
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok($$ select public.admin_delete_profile('b2000000-0000-0000-0000-0000000000a0', 'Fake owner') $$,
  'an admin with a football ID deletes an owner');
select results_eq(
  $$ select id, owner_person_id from public.teams where id in ('c2000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000003') order by id $$,
  $$ values ('c2000000-0000-0000-0000-000000000001'::uuid, 'b2000000-0000-0000-0000-0000000000e0'::uuid),
            ('c2000000-0000-0000-0000-000000000003'::uuid, 'b2000000-0000-0000-0000-0000000000e0'::uuid) $$,
  'both teams he owned now belong to the acting admin, to reassign');
select is((select owner_person_id from public.teams where id = 'c2000000-0000-0000-0000-000000000002'),
  'b2000000-0000-0000-0000-000000000020', 'another owner''s team is untouched');
select is((select count(*)::int from public.audit_log where action = 'team.owner' and reason = 'Fake owner'), 2,
  'both handovers are logged with the reason');
select is(public.is_team_owner('c2000000-0000-0000-0000-000000000001'), true, 'the admin is now T1''s owner');

-- ================================================================ admin_unlink_and_block keeps the teams
select lives_ok($$ select public.admin_unlink_and_block('b2000000-0000-0000-0000-000000000050', 'Wrongly claimed') $$,
  'an admin unlinks Z, a claimed member of T2');
select results_eq(
  $$ select p.account_id, tm.left_at from public.people p join public.team_members tm on tm.person_id = p.id
     where p.id = 'b2000000-0000-0000-0000-000000000050' $$,
  $$ values (null::uuid, null::timestamptz) $$,
  'the profile is unclaimed again and still in T2''s squad');
select is((select status::text from public.accounts where id = 'a2000000-0000-0000-0000-000000000050'),
  'blocked', 'the account is blocked');
-- K (T2's owner) can now set the unclaimed Z's photo
reset role;
insert into storage.objects (bucket_id, name) values
  ('avatars', 'b2000000-0000-0000-0000-000000000050/33333333-3333-4333-8333-333333333333.webp');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000020", "role": "authenticated"}', true);
select lives_ok($$ select public.set_card_photo('b2000000-0000-0000-0000-000000000050',
    'b2000000-0000-0000-0000-000000000050/33333333-3333-4333-8333-333333333333.webp', null, 'original', null) $$,
  'his team''s owner can now manage his photo like any unclaimed member''s');
reset role;

select * from finish();
rollback;
