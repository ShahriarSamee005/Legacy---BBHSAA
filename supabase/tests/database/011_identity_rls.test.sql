-- Identity RLS and permissions (schema.md 7, principle 6): who can read what, and that
-- nobody (not even the owner) can write identity tables directly.
begin;
select plan(34);

-- ---------------------------------------------------------------- setup (as postgres)
-- A, B: players · C: admin · D: blocked account that is also flagged admin
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a1000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.com', '{}', '{}', now(), now()),
  ('a1000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.com', '{}', '{}', now(), now()),
  ('a1000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@example.com', '{}', '{}', now(), now()),
  ('a1000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd@example.com', '{}', '{}', now(), now());

update public.accounts set is_admin = true where id = 'a1000000-0000-0000-0000-00000000000c';
update public.accounts set is_admin = true, status = 'blocked', blocked_reason = 'test'
  where id = 'a1000000-0000-0000-0000-00000000000d';

insert into public.people (id, account_id, full_name, deleted_at) values
  ('b1000000-0000-0000-0000-00000000000a', 'a1000000-0000-0000-0000-00000000000a', 'Player A', null),
  ('b1000000-0000-0000-0000-00000000000b', 'a1000000-0000-0000-0000-00000000000b', 'Player B', null),
  ('b1000000-0000-0000-0000-0000000000dd', null, 'Deleted Person', now()),
  ('b1000000-0000-0000-0000-0000000000ee', null, 'Unclaimed Person', null);

insert into public.people_private (person_id, phone) values
  ('b1000000-0000-0000-0000-00000000000a', '+8801711111111'),
  ('b1000000-0000-0000-0000-00000000000b', '+8801722222222');

insert into public.football_profiles (person_id, position) values
  ('b1000000-0000-0000-0000-00000000000a', 'FWD'),
  ('b1000000-0000-0000-0000-00000000000b', 'GK'),
  ('b1000000-0000-0000-0000-0000000000dd', 'DEF'),
  ('b1000000-0000-0000-0000-0000000000ee', 'MID');

insert into public.claims (person_id, account_id) values
  ('b1000000-0000-0000-0000-0000000000ee', 'a1000000-0000-0000-0000-00000000000b');
insert into public.audit_log (action) values ('test.event');
insert into public.blocked_emails (email, reason) values ('someone@example.com', 'test');

-- ---------------------------------------------------------------- visitor (anon)
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);

select is((select count(*)::int from public.people where id::text like 'b1000000-%'), 3,
  'visitors see every profile except the deleted one');
select is((select count(*)::int from public.football_profiles
           where person_id = 'b1000000-0000-0000-0000-0000000000dd'), 0,
  'visitors don''t see a deleted person''s football profile');
select throws_ok('select * from public.people_private', '42501', null, 'visitors can''t read phone numbers');
select throws_ok('select * from public.accounts', '42501', null, 'visitors can''t read accounts');
select throws_ok('select * from public.claims', '42501', null, 'visitors can''t read claims');
select throws_ok('select * from public.audit_log', '42501', null, 'visitors can''t read the audit log');
select is(public.my_person_id(), null, 'visitors have no person');
select is(public.is_active(), false, 'visitors are not active accounts');
reset role;

-- ---------------------------------------------------------------- player A
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a1000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);

select is(public.my_person_id(), 'b1000000-0000-0000-0000-00000000000a'::uuid, 'my_person_id() is A''s own person');
select is(public.is_active(), true, 'A is active');
select is(public.is_admin(), false, 'A is not an admin');
select results_eq('select phone from public.people_private', $$ values ('+8801711111111'::text) $$,
  'A reads only his own phone');
select is((select count(*)::int from public.people_private
           where person_id = 'b1000000-0000-0000-0000-00000000000b'), 0,
  'A can''t read B''s phone');
select results_eq('select id from public.accounts', $$ values ('a1000000-0000-0000-0000-00000000000a'::uuid) $$,
  'A reads only his own account');
select is((select count(*)::int from public.claims), 0, 'A can''t see B''s claim');
select is((select count(*)::int from public.audit_log), 0, 'A can''t read the audit log');
select is((select count(*)::int from public.blocked_emails), 0, 'A can''t read the blocklist');

select throws_ok($$ update public.people set full_name = 'Hacked' where id = 'b1000000-0000-0000-0000-00000000000a' $$,
  '42501', null, 'A can''t update even his own people row directly');
select throws_ok($$ update public.people set account_id = 'a1000000-0000-0000-0000-00000000000a'
                    where id = 'b1000000-0000-0000-0000-0000000000ee' $$,
  '42501', null, 'A can''t link himself to an unclaimed profile');
select throws_ok($$ insert into public.people (full_name) values ('Fake Person') $$,
  '42501', null, 'A can''t insert people directly');
select throws_ok($$ delete from public.people $$, '42501', null, 'A can''t delete people');
select throws_ok($$ update public.people_private set phone = '+8800000000000' $$,
  '42501', null, 'A can''t write phone numbers directly');
select throws_ok($$ update public.football_profiles set card_version = 99 $$,
  '42501', null, 'A can''t write football profiles directly');
select throws_ok($$ update public.accounts set is_admin = true $$,
  '42501', null, 'A can''t make himself an admin');
select throws_ok($$ insert into public.claims (person_id, account_id)
                    values ('b1000000-0000-0000-0000-0000000000ee', 'a1000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'A can''t insert claims directly');
select throws_ok($$ insert into public.audit_log (action) values ('forged') $$,
  '42501', null, 'A can''t write the audit log');
reset role;

-- ---------------------------------------------------------------- player B
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a1000000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
select is((select count(*)::int from public.claims), 1, 'B sees his own claim');
reset role;

-- ---------------------------------------------------------------- admin C
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a1000000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);
select is(public.is_admin(), true, 'C is an admin');
select is((select phone from public.people_private where person_id = 'b1000000-0000-0000-0000-00000000000b'),
  '+8801722222222', 'an admin can read any phone');
select is((select count(*)::int from public.accounts where id::text like 'a1000000-%'), 4,
  'an admin can read every account');
select cmp_ok((select count(*)::int from public.audit_log), '>=', 1, 'an admin can read the audit log');
select cmp_ok((select count(*)::int from public.blocked_emails), '>=', 1, 'an admin can read the blocklist');
reset role;

-- ---------------------------------------------------------------- blocked D (flagged admin)
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a1000000-0000-0000-0000-00000000000d", "role": "authenticated"}', true);
select is(public.is_active(), false, 'a blocked account is not active');
select is(public.is_admin(), false, 'a blocked admin has no admin powers');
reset role;

select * from finish();
rollback;
