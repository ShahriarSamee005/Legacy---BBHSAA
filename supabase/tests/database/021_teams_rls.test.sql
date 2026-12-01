-- Teams RLS and permissions (schema.md 7, principle 6): who can read teams, squads and invites,
-- the role helpers, and that nobody (owner, captain or admin) can write these tables directly.
begin;
select plan(39);

-- ---------------------------------------------------------------- setup (as postgres)
-- O: owner of T1 (active) and T3 (pending) · C: captain of T1 · P: free agent · Q: in T2
-- X: admin · B: blocked · N: account with no person · K: owner of T2 (active) and T4 (rejected)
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
  ('b2000000-0000-0000-0000-0000000000aa', null, 'Unclaimed U', 2014);
insert into public.football_profiles (person_id, position)
  select id, 'MID' from public.people where id::text like 'b2000000-%';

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
-- invites: T1 → P (sent by C), T2 → P (sent by K)
insert into public.invites (id, team_id, person_id, invited_by) values
  ('d2000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0', 'a2000000-0000-0000-0000-0000000000c0'),
  ('d2000000-0000-0000-0000-000000000002', 'c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000b0', 'a2000000-0000-0000-0000-000000000020');

-- ---------------------------------------------------------------- visitor (anon)
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select results_eq(
  $$ select name from public.teams where id::text like 'c2000000-%' order by name $$,
  $$ values ('Old Boys FC'::text), ('Test FC'::text) $$,
  'visitors see active teams only');
select is((select count(*)::int from public.team_members where team_id::text like 'c2000000-%'), 3, 'visitors see squads');
select throws_ok('select * from public.invites', '42501', null, 'visitors can''t read invites');
select is(public.can_manage_team('c2000000-0000-0000-0000-000000000001'), false, 'visitors manage nothing');
reset role;

-- ---------------------------------------------------------------- O: owner of T1, requester of T3
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select results_eq(
  $$ select name from public.teams where id::text like 'c2000000-%' order by name $$,
  $$ values ('Old Boys FC'::text), ('Pending FC'::text), ('Test FC'::text) $$,
  'the requester sees his pending team, but not someone else''s rejected one');
select is(public.is_team_owner('c2000000-0000-0000-0000-000000000001'), true, 'O owns T1');
select is(public.is_team_owner('c2000000-0000-0000-0000-000000000002'), false, 'O doesn''t own T2');
select is(public.is_team_captain('c2000000-0000-0000-0000-000000000001'), false, 'O isn''t T1''s captain');
select is(public.can_manage_team('c2000000-0000-0000-0000-000000000001'), true, 'an owner manages his team');
select is(public.can_manage_team('c2000000-0000-0000-0000-000000000002'), false, 'but not another team');
select is((select count(*)::int from public.invites), 1, 'O sees T1''s invite only');
-- direct writes are refused, even for the owner
select throws_ok(
  $$ insert into public.teams (name, short_name, owner_person_id) values ('Direct FC', 'DFC', 'b2000000-0000-0000-0000-0000000000a0') $$,
  '42501', null, 'an owner can''t insert a team directly');
select throws_ok(
  $$ update public.teams set name = 'Hacked FC' where id = 'c2000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'an owner can''t update his team directly');
select throws_ok(
  $$ insert into public.team_members (team_id, person_id) values ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0') $$,
  '42501', null, 'an owner can''t add a member directly');
select throws_ok(
  $$ update public.team_members set jersey_number = 1 where team_id = 'c2000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'an owner can''t change jersey numbers directly');
select throws_ok(
  $$ insert into public.invites (team_id, person_id) values ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000d0') $$,
  '42501', null, 'an owner can''t insert an invite directly');
select throws_ok(
  $$ delete from public.invites where id = 'd2000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'an owner can''t delete an invite directly');
reset role;

-- ---------------------------------------------------------------- C: captain of T1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select is(public.is_team_captain('c2000000-0000-0000-0000-000000000001'), true, 'C is T1''s captain');
select is(public.is_team_owner('c2000000-0000-0000-0000-000000000001'), false, 'C doesn''t own T1');
select is(public.can_manage_team('c2000000-0000-0000-0000-000000000001'), true, 'a captain manages his team');
select is(public.can_manage_team('c2000000-0000-0000-0000-000000000002'), false, 'but not another team');
select results_eq(
  $$ select id from public.invites $$,
  $$ values ('d2000000-0000-0000-0000-000000000001'::uuid) $$,
  'a captain sees his team''s invites, not another team''s');
select is((select count(*)::int from public.teams where id = 'c2000000-0000-0000-0000-000000000003'), 0,
  'a captain doesn''t see someone else''s pending team');
select throws_ok(
  $$ update public.teams set captain_person_id = null where id = 'c2000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'a captain can''t update the team directly');
reset role;

-- ---------------------------------------------------------------- P: free agent, invited twice
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select is((select count(*)::int from public.invites), 2, 'the invited player sees both his invites');
select is(public.can_manage_team('c2000000-0000-0000-0000-000000000001'), false, 'a plain player manages nothing');
select throws_ok(
  $$ update public.invites set status = 'accepted' where id = 'd2000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'the invited player can''t accept by updating the row');
reset role;

-- ---------------------------------------------------------------- Q: in T2, not invited
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000d0", "role": "authenticated"}', true);
select is((select count(*)::int from public.invites), 0, 'a player sees no invites that aren''t his');
select is((select count(*)::int from public.teams where id::text like 'c2000000-%'), 2, 'a player sees active teams only');
reset role;

-- ---------------------------------------------------------------- N: no person
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000010", "role": "authenticated"}', true);
select is(public.can_manage_team('c2000000-0000-0000-0000-000000000001'), false, 'an account without a football ID manages nothing');
select is((select count(*)::int from public.invites), 0, 'and sees no invites');
reset role;

-- ---------------------------------------------------------------- B: blocked
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000f0", "role": "authenticated"}', true);
select is((select count(*)::int from public.teams where id::text like 'c2000000-%'), 2, 'a blocked user still reads public teams');
select is(public.is_active(), false, 'but is not active (every write function refuses)');
reset role;

-- ---------------------------------------------------------------- X: admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select is((select count(*)::int from public.teams where id::text like 'c2000000-%'), 4, 'an admin sees every team');
select is((select count(*)::int from public.invites where id::text like 'd2000000-%'), 2, 'an admin sees every invite');
select is(public.can_manage_team('c2000000-0000-0000-0000-000000000002'), true, 'an admin manages every team');
select is(public.is_team_owner('c2000000-0000-0000-0000-000000000002'), false, 'without owning it');
select throws_ok(
  $$ update public.teams set status = 'active' where id = 'c2000000-0000-0000-0000-000000000003' $$,
  '42501', null, 'even an admin can''t write teams directly (functions only)');
select throws_ok(
  $$ delete from public.team_members where team_id = 'c2000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'even an admin can''t delete memberships (history is never deleted)');
reset role;

select * from finish();
rollback;
