-- update_my_profile (schema.md 6) and the card_version triggers (schema.md 4.1).
begin;
select plan(20);

-- ---------------------------------------------------------------- setup (as postgres)
-- A: player · E: blocked player · F: account without a football ID
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a2000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f2@example.com', '{}', '{}', now(), now());

update public.accounts set status = 'blocked', blocked_reason = 'test' where id = 'a2000000-0000-0000-0000-00000000000e';

insert into public.people (id, account_id, full_name, batch_year) values
  ('b2000000-0000-0000-0000-00000000000a', 'a2000000-0000-0000-0000-00000000000a', 'Rahim Chowdhury', 2012),
  ('b2000000-0000-0000-0000-00000000000e', 'a2000000-0000-0000-0000-00000000000e', 'Blocked Player', 2010);
insert into public.football_profiles (person_id, position) values
  ('b2000000-0000-0000-0000-00000000000a', 'DEF'),
  ('b2000000-0000-0000-0000-00000000000e', 'MID');

-- ---------------------------------------------------------------- A saves his profile
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a2000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);

select lives_ok(
  $$ select public.update_my_profile('  Rahim Uddin ', '', 2014, 'MID', ' Left foot ', ' +880 1712-345678 ') $$,
  'A can save his profile');
select results_eq(
  $$ select full_name, nickname, batch_year::int from public.people where id = 'b2000000-0000-0000-0000-00000000000a' $$,
  $$ values ('Rahim Uddin'::text, null::text, 2014) $$,
  'name is trimmed, an empty nickname clears it, batch is saved');
select results_eq(
  $$ select position::text, bio from public.football_profiles where person_id = 'b2000000-0000-0000-0000-00000000000a' $$,
  $$ values ('MID'::text, 'Left foot'::text) $$,
  'position and trimmed bio are saved');
select is((select phone from public.people_private where person_id = 'b2000000-0000-0000-0000-00000000000a'),
  '+880 1712-345678', 'phone is saved as typed (trimmed)');
select cmp_ok((select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-00000000000a'),
  '>', 1, 'changing name, batch and position bumps card_version');

-- a bio-only change doesn't touch the card
create temporary table v as
  select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-00000000000a';
select lives_ok(
  $$ select public.update_my_profile('Rahim Uddin', null, 2014, 'MID', 'Right foot', '+880 1712-345678') $$,
  'A can save again');
select is((select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-00000000000a'),
  (select card_version from v), 'a bio-only change doesn''t bump card_version');

select lives_ok(
  $$ select public.update_my_profile('Rahim Uddin', null, null, 'MID', null, '') $$,
  'A can clear his batch, bio and phone');
select results_eq(
  $$ select batch_year::int, (select bio from public.football_profiles where person_id = p.id),
            (select phone from public.people_private where person_id = p.id)
     from public.people p where id = 'b2000000-0000-0000-0000-00000000000a' $$,
  $$ values (null::int, null::text, null::text) $$,
  'cleared fields are stored as empty (null)');

-- input rules (schema.md 4.1 field rules)
select throws_ok($$ select public.update_my_profile('X', null, null, 'MID', null, null) $$,
  '22023', null, 'a one-letter name is refused');
select throws_ok($$ select public.update_my_profile('Rahim Uddin', null, null, null, null, null) $$,
  '22023', null, 'position is required');
select throws_ok($$ select public.update_my_profile('Rahim Uddin', null, 1950, 'MID', null, null) $$,
  '22023', null, 'a batch year before 1961 is refused');
select throws_ok(
  format($$ select public.update_my_profile('Rahim Uddin', null, %s, 'MID', null, null) $$,
         extract(year from now() at time zone 'Asia/Dhaka')::int + 1),
  '22023', null, 'a batch year in the future is refused');
select throws_ok($$ select public.update_my_profile('Rahim Uddin', null, null, 'MID', null, 'call me maybe') $$,
  '23514', null, 'a phone with letters is refused');
select throws_ok($$ select public.update_my_profile('Rahim Uddin', null, null, 'MID', repeat('x', 301), null) $$,
  '23514', null, 'a bio over 300 characters is refused');
select throws_ok($$ select public.update_my_profile('Rahim Uddin', repeat('n', 31), null, 'MID', null, null) $$,
  '23514', null, 'a nickname over 30 characters is refused');
reset role;

-- ---------------------------------------------------------------- who may not call it
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a2000000-0000-0000-0000-00000000000e", "role": "authenticated"}', true);
select throws_ok($$ select public.update_my_profile('Blocked Player', null, null, 'MID', null, null) $$,
  '42501', null, 'a blocked account can''t edit its profile');
reset role;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a2000000-0000-0000-0000-00000000000f", "role": "authenticated"}', true);
select throws_ok($$ select public.update_my_profile('No Profile', null, null, 'MID', null, null) $$,
  'P0002', null, 'an account without a football ID gets a clear error');
reset role;

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select public.update_my_profile('Visitor', null, null, 'MID', null, null) $$,
  '42501', null, 'visitors can''t call update_my_profile');
reset role;

-- ---------------------------------------------------------------- photo change bumps the card
create temporary table v2 as
  select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-00000000000a';
update public.people set photo_path = 'b2000000-0000-0000-0000-00000000000a/new.webp'
  where id = 'b2000000-0000-0000-0000-00000000000a';
select is((select card_version from public.football_profiles where person_id = 'b2000000-0000-0000-0000-00000000000a'),
  (select card_version + 1 from v2), 'a new photo bumps card_version by one');

select * from finish();
rollback;
