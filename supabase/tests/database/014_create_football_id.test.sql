-- create_football_id (schema.md 6): one football ID per account, input rules, privacy.
begin;
select plan(17);

-- ---------------------------------------------------------------- setup (as postgres)
-- A: new account · B: account with a pending claim · E: blocked · F: has a deleted profile
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a4000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a4@example.com', '{}', '{}', now(), now()),
  ('a4000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b4@example.com', '{}', '{}', now(), now()),
  ('a4000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e4@example.com', '{}', '{}', now(), now()),
  ('a4000000-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f4@example.com', '{}', '{}', now(), now());
update public.accounts set status = 'blocked', blocked_reason = 'test' where id = 'a4000000-0000-0000-0000-00000000000e';

insert into public.people (id, account_id, full_name) values
  ('b4000000-0000-0000-0000-0000000000ee', null, 'Unclaimed Player'),
  ('b4000000-0000-0000-0000-0000000000ff', 'a4000000-0000-0000-0000-00000000000f', 'Deleted Self');
update public.people set deleted_at = now() where id = 'b4000000-0000-0000-0000-0000000000ff';
insert into public.claims (person_id, account_id)
  values ('b4000000-0000-0000-0000-0000000000ee', 'a4000000-0000-0000-0000-00000000000b');

-- ---------------------------------------------------------------- A creates his ID
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a4000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);

select lives_ok(
  $$ select public.create_football_id('  Karim Ahmed ', 'KA', 2015, 'FWD', ' 01712-000000 ') $$,
  'an active account without a profile can create a football ID');
select isnt(public.my_person_id(), null, 'the new person is linked to the account');
select results_eq(
  $$ select full_name, nickname, batch_year::int from public.people where id = public.my_person_id() $$,
  $$ values ('Karim Ahmed'::text, 'KA'::text, 2015) $$,
  'name is trimmed; nickname and batch are saved');
select is((select position::text from public.football_profiles where person_id = public.my_person_id()),
  'FWD', 'the football profile has the chosen position');
select is((select card_version from public.football_profiles where person_id = public.my_person_id()),
  1, 'a new card starts at version 1');
select is((select phone from public.people_private where person_id = public.my_person_id()),
  '01712-000000', 'the phone is saved privately (trimmed)');
select is((select created_by from public.people where id = public.my_person_id()),
  'a4000000-0000-0000-0000-00000000000a'::uuid, 'created_by is the account itself');

select throws_ok($$ select public.create_football_id('Karim Again', null, null, 'MID', null) $$,
  '23505', null, 'a second football ID for the same account is refused');
reset role;

-- visitors can read the profile but never the phone
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is((select count(*)::int from public.people where full_name = 'Karim Ahmed'), 1,
  'the new profile is public');
select throws_ok('select phone from public.people_private', '42501', null, 'the phone is not');
reset role;

-- ---------------------------------------------------------------- B has a pending claim
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a4000000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
select lives_ok($$ select public.create_football_id('Bashir Uddin', null, null, 'GK', null) $$,
  'an account with a pending claim can still create its own ID');
select is((select status::text from public.claims where account_id = 'a4000000-0000-0000-0000-00000000000b'),
  'cancelled', 'creating the ID cancels the pending claim');
select is((select account_id from public.people where id = 'b4000000-0000-0000-0000-0000000000ee'),
  null, 'the claimed profile stays unclaimed');
reset role;

-- ---------------------------------------------------------------- refused callers and input
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a4000000-0000-0000-0000-00000000000e", "role": "authenticated"}', true);
select throws_ok($$ select public.create_football_id('Blocked Person', null, null, 'MID', null) $$,
  '42501', null, 'a blocked account can''t create a football ID');
reset role;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a4000000-0000-0000-0000-00000000000f", "role": "authenticated"}', true);
select throws_ok($$ select public.create_football_id('Back Again', null, null, 'MID', null) $$,
  '23505', null, 'an account whose profile was deleted can''t create another one');
reset role;

-- input rules run before anything is written (fresh account so the "already has one" rule doesn't fire)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('a4000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c4@example.com', '{}', '{}', now(), now());
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a4000000-0000-0000-0000-0000000000c1", "role": "authenticated"}', true);
select throws_ok($$ select public.create_football_id('X', null, null, 'MID', null) $$,
  '22023', null, 'a one-letter name is refused');
reset role;

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select public.create_football_id('Visitor', null, null, 'MID', null) $$,
  '42501', null, 'visitors can''t call create_football_id');
reset role;

select * from finish();
rollback;
