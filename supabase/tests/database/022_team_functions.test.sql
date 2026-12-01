-- Team functions (schema.md 6; prd.md T1–T3; appflow.md 4, 5): register_team, admin_create_team,
-- update_team, review_team, set_captain, admin_create_person. Who may call each, and what it does.
begin;
select plan(53);

-- ---------------------------------------------------------------- setup (as postgres)
-- O: owner of T1 (active) and T3 (pending) · C: captain of T1 · P: free agent · Q: in T2
-- X: admin · B: blocked · N: account with no person · K: owner of T2 (active) and T4 (rejected)
-- U: unclaimed member of T1 · W: unclaimed owner-to-be with no football profile
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a2000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000c0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000d0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'q2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000f0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k2@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a2000000-0000-0000-0000-0000000000e0';
update public.accounts set status = 'blocked', blocked_reason = 'test' where id = 'a2000000-0000-0000-0000-0000000000f0';

insert into public.people (id, account_id, full_name, batch_year) values
  ('b2000000-0000-0000-0000-0000000000a0', 'a2000000-0000-0000-0000-0000000000a0', 'Owner O', 2005),
  ('b2000000-0000-0000-0000-0000000000c0', 'a2000000-0000-0000-0000-0000000000c0', 'Captain C', 2010),
  ('b2000000-0000-0000-0000-0000000000b0', 'a2000000-0000-0000-0000-0000000000b0', 'Player P', 2012),
  ('b2000000-0000-0000-0000-0000000000d0', 'a2000000-0000-0000-0000-0000000000d0', 'Player Q', 2013),
  ('b2000000-0000-0000-0000-0000000000e0', 'a2000000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b2000000-0000-0000-0000-0000000000f0', 'a2000000-0000-0000-0000-0000000000f0', 'Blocked B', 2011),
  ('b2000000-0000-0000-0000-000000000020', 'a2000000-0000-0000-0000-000000000020', 'Owner K', 2001),
  ('b2000000-0000-0000-0000-0000000000aa', null, 'Unclaimed U', 2014),
  ('b2000000-0000-0000-0000-0000000000cc', null, 'Owner W', 1995);
insert into public.football_profiles (person_id, position)
  select id, 'MID' from public.people where id::text like 'b2000000-%' and id <> 'b2000000-0000-0000-0000-0000000000cc';

insert into public.teams (id, name, short_name, status, owner_person_id, requested_by) values
  ('c2000000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b2000000-0000-0000-0000-0000000000a0', 'a2000000-0000-0000-0000-0000000000a0'),
  ('c2000000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b2000000-0000-0000-0000-000000000020', null),
  ('c2000000-0000-0000-0000-000000000003', 'Pending FC', 'PFC', 'pending', 'b2000000-0000-0000-0000-0000000000a0', 'a2000000-0000-0000-0000-0000000000a0'),
  ('c2000000-0000-0000-0000-000000000004', 'Rejected FC', 'RFC', 'rejected', 'b2000000-0000-0000-0000-000000000020', 'a2000000-0000-0000-0000-000000000020');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000c0', 10),
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000aa', 7),
  ('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000d0', 9);
update public.teams set captain_person_id = 'b2000000-0000-0000-0000-0000000000c0'
  where id = 'c2000000-0000-0000-0000-000000000001';
insert into storage.objects (bucket_id, name) values
  ('team-logos', 'c2000000-0000-0000-0000-000000000001/11111111-1111-4111-8111-111111111111.webp'),
  ('team-jerseys', 'c2000000-0000-0000-0000-000000000001/22222222-2222-4222-8222-222222222222.webp');
delete from public.audit_log;

-- ---------------------------------------------------------------- register_team
-- N: no football ID
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000010", "role": "authenticated"}', true);
select throws_ok($$ select public.register_team('New FC', 'NFC', null, null, null) $$,
  'P0002', null, 'you need a football ID to register a team');
reset role;
-- B: blocked
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000f0", "role": "authenticated"}', true);
select throws_ok($$ select public.register_team('New FC', 'NFC', null, null, null) $$,
  '42501', null, 'a blocked account can''t register a team');
reset role;
-- P: a player
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok($$ select public.register_team(' ', 'NFC', null, null, null) $$,
  '22023', null, 'the team name is required');
select throws_ok($$ select public.register_team('New FC', 'ab', null, null, null) $$,
  '22023', null, 'the short name must be 3–4 letters');
select throws_ok($$ select public.register_team('New FC', 'NF1', null, null, null) $$,
  '22023', null, 'the short name is letters only');
select throws_ok($$ select public.register_team('New FC', 'NFC', null, null, 'red') $$,
  '22023', null, 'the colour must be hex');
select throws_ok($$ select public.register_team('test fc', 'NFC', null, null, null) $$,
  '23505', null, 'the name must be unique among pending and active teams (any case)');
select throws_ok($$ select public.register_team('New FC', 'NFC', 'somewhere/else.webp', null, null) $$,
  '22023', null, 'a logo path outside the new team''s folder is refused');
select lives_ok($$ select public.register_team('Rejected FC', 'RFC', null, null, null) $$,
  'a rejected team''s name is free to reuse');
select lives_ok($$ select public.register_team('  New FC ', ' nfc ', null, null, '') $$,
  'a player with a football ID registers a team');
select results_eq(
  $$ select name, short_name, status::text, owner_person_id, requested_by, primary_color, logo_path, captain_person_id
     from public.teams where name = 'New FC' $$,
  $$ values ('New FC'::text, 'NFC'::text, 'pending'::text, 'b2000000-0000-0000-0000-0000000000b0'::uuid,
             'a2000000-0000-0000-0000-0000000000b0'::uuid, '#2460A8'::text, null::text, null::uuid) $$,
  'the team is pending, owned and requested by the caller, trimmed and upper-cased, default colour, no captain');
select is((select count(*)::int from public.team_members tm join public.teams t on t.id = tm.team_id where t.name = 'New FC'),
  0, 'registering doesn''t put the owner in the squad');
select is((select count(*)::int from public.teams where id::text like 'c2000000-%' or requested_by = 'a2000000-0000-0000-0000-0000000000b0'),
  4, 'the requester sees his own pending teams');
reset role;
select results_eq(
  $$ select action, actor from public.audit_log where action = 'team.pending' and actor is not null order by id $$,
  $$ values ('team.pending'::text, 'a2000000-0000-0000-0000-0000000000b0'::uuid), ('team.pending'::text, 'a2000000-0000-0000-0000-0000000000b0'::uuid) $$,
  'both registrations are in the audit log with the requester as actor');

-- ---------------------------------------------------------------- admin_create_team
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_create_team('Admin FC', 'AFC', null, null, null, 'b2000000-0000-0000-0000-0000000000cc') $$,
  '42501', null, 'an owner can''t create teams for others');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_create_team('Admin FC', 'AFC', null, null, null, 'b2000000-0000-0000-0000-999999999999') $$,
  'P0002', null, 'the owner must exist');
select throws_ok($$ select public.admin_create_team('Old Boys FC', 'AFC', null, null, null, 'b2000000-0000-0000-0000-0000000000cc') $$,
  '23505', null, 'the name must be unique');
select lives_ok($$ select public.admin_create_team('Admin FC', 'afc', null, null, '#aabbcc', 'b2000000-0000-0000-0000-0000000000cc') $$,
  'an admin creates a team for an unclaimed owner without a football profile');
select results_eq(
  $$ select status::text, owner_person_id, requested_by, reviewed_by, reviewed_at is not null, short_name, primary_color
     from public.teams where name = 'Admin FC' $$,
  $$ values ('active'::text, 'b2000000-0000-0000-0000-0000000000cc'::uuid, null::uuid,
             'a2000000-0000-0000-0000-0000000000e0'::uuid, true, 'AFC'::text, '#aabbcc'::text) $$,
  'the team is active at once, with the admin as reviewer');
reset role;

-- ---------------------------------------------------------------- update_team
-- C: captain can't
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.update_team('c2000000-0000-0000-0000-000000000001', 'Test FC', 'TFC', null, null, null) $$,
  '42501', null, 'a captain can''t edit team details (owner-only)');
reset role;
-- K: another owner can't
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000020", "role": "authenticated"}', true);
select throws_ok($$ select public.update_team('c2000000-0000-0000-0000-000000000001', 'Test FC', 'TFC', null, null, null) $$,
  '42501', null, 'another team''s owner can''t edit this team');
select throws_ok($$ select public.update_team('c2000000-0000-0000-0000-000000000004', 'Rejected FC', 'RFC', null, null, null) $$,
  '22023', null, 'a rejected team can''t be edited');
reset role;
-- O: the owner
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select throws_ok($$ select public.update_team('c2000000-0000-0000-0000-999999999999', 'Test FC', 'TFC', null, null, null) $$,
  'P0002', null, 'an unknown team is refused');
select throws_ok($$ select public.update_team('c2000000-0000-0000-0000-000000000001', 'Old Boys FC', 'TFC', null, null, null) $$,
  '23505', null, 'renaming onto another active team''s name is refused');
select throws_ok($$ select public.update_team('c2000000-0000-0000-0000-000000000001', 'Test FC', 'TFC',
    'c2000000-0000-0000-0000-000000000002/11111111-1111-4111-8111-111111111111.webp', null, null) $$,
  '22023', null, 'a logo path in another team''s folder is refused');
select throws_ok($$ select public.update_team('c2000000-0000-0000-0000-000000000001', 'Test FC', 'TFC',
    'c2000000-0000-0000-0000-000000000001/33333333-3333-4333-8333-333333333333.webp', null, null) $$,
  'P0002', null, 'a logo that isn''t in the bucket is refused');
select lives_ok($$ select public.update_team('c2000000-0000-0000-0000-000000000001', 'Test United', 'tun',
    'c2000000-0000-0000-0000-000000000001/11111111-1111-4111-8111-111111111111.webp',
    'c2000000-0000-0000-0000-000000000001/22222222-2222-4222-8222-222222222222.webp', '#FF0000') $$,
  'the owner edits every field');
select results_eq(
  $$ select name, short_name, logo_path, jersey_path, primary_color from public.teams where id = 'c2000000-0000-0000-0000-000000000001' $$,
  $$ values ('Test United'::text, 'TUN'::text,
             'c2000000-0000-0000-0000-000000000001/11111111-1111-4111-8111-111111111111.webp'::text,
             'c2000000-0000-0000-0000-000000000001/22222222-2222-4222-8222-222222222222.webp'::text, '#FF0000'::text) $$,
  'every field is saved');
select lives_ok($$ select public.update_team('c2000000-0000-0000-0000-000000000001', 'Test United', 'TUN', null, null, null) $$,
  'saving with empty optionals clears them');
select results_eq(
  $$ select logo_path, jersey_path, primary_color from public.teams where id = 'c2000000-0000-0000-0000-000000000001' $$,
  $$ values (null::text, null::text, '#2460A8'::text) $$,
  'logo and jersey cleared, colour back to the default');
select lives_ok($$ select public.update_team('c2000000-0000-0000-0000-000000000003', 'Pending United', 'PUN', null, null, null) $$,
  'the owner can edit his pending team too');
select is((select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-0000000000c0'),
  4, 'the squad''s cards were bumped by the two card-affecting edits (joining was the first bump)');
reset role;

-- ---------------------------------------------------------------- review_team
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select throws_ok($$ select public.review_team('c2000000-0000-0000-0000-000000000003', true, null) $$,
  '42501', null, 'an owner can''t approve his own team');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok($$ select public.review_team('c2000000-0000-0000-0000-000000000001', true, null) $$,
  '22023', null, 'an active team can''t be reviewed again');
select throws_ok($$ select public.review_team('c2000000-0000-0000-0000-000000000003', false, ' ') $$,
  '22023', null, 'a reject needs a reason');
select lives_ok($$ select public.review_team('c2000000-0000-0000-0000-000000000003', true, null) $$,
  'an admin approves a pending team');
select results_eq(
  $$ select status::text, reviewed_by, reviewed_at is not null, reject_reason from public.teams where id = 'c2000000-0000-0000-0000-000000000003' $$,
  $$ values ('active'::text, 'a2000000-0000-0000-0000-0000000000e0'::uuid, true, null::text) $$,
  'the team is active with the reviewer recorded');
select lives_ok($$ select public.review_team((select id from public.teams where name = 'New FC'), false, '  Not an alumni team  ') $$,
  'an admin rejects a pending team with a reason');
select results_eq(
  $$ select status::text, reject_reason from public.teams where name = 'New FC' $$,
  $$ values ('rejected'::text, 'Not an alumni team'::text) $$,
  'the team is rejected with the trimmed reason (shown to the requester)');
select results_eq(
  $$ select action, reason from public.audit_log where action in ('team.active', 'team.rejected') and actor = 'a2000000-0000-0000-0000-0000000000e0' order by id $$,
  $$ values ('team.active'::text, null::text), ('team.active'::text, null::text), ('team.rejected'::text, 'Not an alumni team'::text) $$,
  'the admin-created team, the approval and the rejection (with its reason) are logged');
reset role;

-- ---------------------------------------------------------------- set_captain
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.set_captain('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000aa') $$,
  '42501', null, 'a captain can''t hand over the captaincy (owner-only)');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select throws_ok($$ select public.set_captain('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000d0') $$,
  '42501', null, 'an owner can''t set another team''s captain');
select throws_ok($$ select public.set_captain('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0') $$,
  '23514', null, 'the captain must be a current member');
select lives_ok($$ select public.set_captain('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000aa') $$,
  'the owner makes an unclaimed member captain');
select is((select captain_person_id from public.teams where id = 'c2000000-0000-0000-0000-000000000001'),
  'b2000000-0000-0000-0000-0000000000aa', 'the captain changed');
select lives_ok($$ select public.set_captain('c2000000-0000-0000-0000-000000000001', null) $$,
  'the owner clears the captain');
select is((select captain_person_id from public.teams where id = 'c2000000-0000-0000-0000-000000000001'),
  null, 'the team has no captain');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok($$ select public.set_captain('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000d0') $$,
  'an admin sets any team''s captain');
reset role;

-- ---------------------------------------------------------------- admin_create_person
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_create_person('Someone New', 1999, null) $$,
  '42501', null, 'an owner can''t create unclaimed people (admin-only; captains use add_unclaimed_player)');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_create_person('X', 1999, null) $$,
  '22023', null, 'the name must be 2–80 characters');
select throws_ok($$ select public.admin_create_person('Someone New', 1950, null) $$,
  '22023', null, 'the batch year must be 1961 or later');
select lives_ok($$ select public.admin_create_person('  Someone New ', 1999, ' +880 1700-000099 ') $$,
  'an admin creates an unclaimed owner with a phone');
select results_eq(
  $$ select p.account_id, p.full_name, p.batch_year, p.created_by, pp.phone,
            exists (select 1 from public.football_profiles fp where fp.person_id = p.id)
     from public.people p join public.people_private pp on pp.person_id = p.id where p.full_name = 'Someone New' $$,
  $$ values (null::uuid, 'Someone New'::text, 1999::smallint, 'a2000000-0000-0000-0000-0000000000e0'::uuid,
             '+880 1700-000099'::text, false) $$,
  'unclaimed, trimmed, with the phone in people_private and no football profile');
reset role;

select * from finish();
rollback;
