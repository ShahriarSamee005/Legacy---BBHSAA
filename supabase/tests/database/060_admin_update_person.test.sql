-- Admin edit person (prd.md 4 "Edit or merge any person", schema.md 6 admin_update_person; step
-- 5.2): who can edit whom, the field rules, people without a football ID, the audit log.
begin;
select plan(19);

-- ---------------------------------------------------------------- setup (as postgres)
-- A: admin · B: another admin · P: claimed player · Q: blocked admin
-- U: unclaimed player · K: unclaimed owner without a football ID · Z: deleted profile
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a6000000-0000-0000-0000-0000000060a0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a60@example.com', '{}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-0000000060b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b60@example.com', '{}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-000000006001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p60@example.com', '{}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-0000000060c0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'q60@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true
  where id in ('a6000000-0000-0000-0000-0000000060a0', 'a6000000-0000-0000-0000-0000000060b0',
               'a6000000-0000-0000-0000-0000000060c0');
update public.accounts set status = 'blocked', blocked_reason = 'test'
  where id = 'a6000000-0000-0000-0000-0000000060c0';

insert into public.people (id, account_id, full_name, nickname, batch_year, deleted_at) values
  ('b6000000-0000-0000-0000-0000000060a0', 'a6000000-0000-0000-0000-0000000060a0', 'Admin A', null, 2000, null),
  ('b6000000-0000-0000-0000-0000000060b0', 'a6000000-0000-0000-0000-0000000060b0', 'Admin B', null, 2001, null),
  ('b6000000-0000-0000-0000-000000006001', 'a6000000-0000-0000-0000-000000006001', 'Player P', 'Pee', 2010, null),
  ('b6000000-0000-0000-0000-000000006002', null, 'Unclaimed U', null, null, null),
  ('b6000000-0000-0000-0000-000000006003', null, 'Owner K', null, 1990, null),
  ('b6000000-0000-0000-0000-000000006009', null, 'Deleted Z', null, null, now());
insert into public.football_profiles (person_id, position, bio) values
  ('b6000000-0000-0000-0000-0000000060a0', 'MID', null),
  ('b6000000-0000-0000-0000-0000000060b0', 'MID', null),
  ('b6000000-0000-0000-0000-000000006001', 'FWD', 'Quick'),
  ('b6000000-0000-0000-0000-000000006002', 'GK', null),
  ('b6000000-0000-0000-0000-000000006009', 'GK', null);
insert into public.people_private (person_id, phone) values
  ('b6000000-0000-0000-0000-000000006001', '01711-111111');

-- ---------------------------------------------------------------- P: a player
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a6000000-0000-0000-0000-000000006001", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006002', 'Unclaimed U', null, null, 'GK', null, null, 'fix name') $$,
  '42501', null, 'a player can''t edit someone else''s profile');
reset role;

-- ---------------------------------------------------------------- Q: blocked admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a6000000-0000-0000-0000-0000000060c0", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006002', 'Unclaimed U', null, null, 'GK', null, null, 'fix name') $$,
  '42501', null, 'a blocked admin can''t edit');
reset role;

-- ---------------------------------------------------------------- A: admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a6000000-0000-0000-0000-0000000060a0", "role": "authenticated"}', true);

select throws_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006002', 'Unclaimed U', null, null, 'GK', null, null, 'x') $$,
  '22023', null, 'a reason is required');
select throws_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-0000000060a0', 'Admin A', null, 2000, 'MID', null, null, 'my name') $$,
  '42501', null, 'an admin edits his own profile on Me, not here');
select throws_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006009', 'Deleted Z', null, null, 'GK', null, null, 'fix name') $$,
  'P0002', null, 'a deleted profile can''t be edited');
select throws_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006002', 'U', null, null, 'GK', null, null, 'fix name') $$,
  '22023', null, 'the name needs 2–80 characters');
select throws_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006002', 'Unclaimed U', repeat('n', 31), null, 'GK', null, null, 'fix name') $$,
  '22023', null, 'a nickname over 30 characters is refused');
select throws_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006002', 'Unclaimed U', null, 1950, 'GK', null, null, 'fix name') $$,
  '22023', null, 'a batch before 1961 is refused');
select throws_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006002', 'Unclaimed U', null, null, null, null, null, 'fix name') $$,
  '22023', null, 'a football ID needs a position');
select throws_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006002', 'Unclaimed U', null, null, 'GK', null, 'call me', 'fix name') $$,
  '22023', null, 'a bad phone number is refused');
select throws_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006003', 'Owner K', null, 1990, 'MID', null, null, 'fix name') $$,
  '22023', null, 'a person without a football ID gets no position here');

-- a claimed player
select lives_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006001', '  Player Pete  ', '  ', 2011, 'MID', 'Quick feet', '+880 1711-222222', '  Name spelt wrong  ') $$,
  'an admin can edit a claimed player');
reset role;
select results_eq(
  $$ select p.full_name, p.nickname, p.batch_year::int, fp.position::text, fp.bio, pp.phone
     from public.people p
     join public.football_profiles fp on fp.person_id = p.id
     join public.people_private pp on pp.person_id = p.id
     where p.id = 'b6000000-0000-0000-0000-000000006001' $$,
  $$ values ('Player Pete'::text, null::text, 2011, 'MID'::text, 'Quick feet'::text, '+880 1711-222222'::text) $$,
  'every field is saved; the name is trimmed and an empty nickname clears it');
select results_eq(
  $$ select actor, reason, before ->> 'full_name', after ->> 'full_name', after ->> 'phone_changed',
            (before::text || after::text) like '%1711%'
     from public.audit_log where action = 'person.update'
       and row_id = 'b6000000-0000-0000-0000-000000006001' $$,
  $$ values ('a6000000-0000-0000-0000-0000000060a0'::uuid, 'Name spelt wrong'::text, 'Player P'::text,
             'Player Pete'::text, 'true'::text, false) $$,
  'the edit is logged with the reason, before and after, and only whether the phone changed');
select cmp_ok((select card_version from public.football_profiles where person_id = 'b6000000-0000-0000-0000-000000006001'),
  '>', 1, 'the card version is bumped (name and position are on the card)');

-- unclaimed people, with and without a football ID; another admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a6000000-0000-0000-0000-0000000060a0", "role": "authenticated"}', true);
select lives_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-000000006003', 'Owner Karim', 'K', 1991, null, null, '01811-333333', 'Real name') $$,
  'a person without a football ID is edited without a position');
select lives_ok($$ select public.admin_update_person('b6000000-0000-0000-0000-0000000060b0', 'Admin Bashir', null, 2001, 'DEF', null, null, 'Full name') $$,
  'another admin''s profile can be edited');
reset role;
select is((select count(*)::int from public.football_profiles where person_id = 'b6000000-0000-0000-0000-000000006003'), 0,
  'no football ID is created for him');
select is((select phone from public.people_private where person_id = 'b6000000-0000-0000-0000-000000006003'), '01811-333333',
  'his phone is saved');

select * from finish();
rollback;
