-- set_card_photo (schema.md 6, design.md 8.5): who can save a card photo, path/crop/file rules,
-- card_version bump.
begin;
select plan(24);

-- ---------------------------------------------------------------- setup (as postgres)
-- A, B: players · C: admin · E: blocked player · U: unclaimed player · X: deleted player
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a5000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a5@example.com', '{}', '{}', now(), now()),
  ('a5000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b5@example.com', '{}', '{}', now(), now()),
  ('a5000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c5@example.com', '{}', '{}', now(), now()),
  ('a5000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e5@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a5000000-0000-0000-0000-00000000000c';
update public.accounts set status = 'blocked', blocked_reason = 'test' where id = 'a5000000-0000-0000-0000-00000000000e';

insert into public.people (id, account_id, full_name) values
  ('b5000000-0000-0000-0000-00000000000a', 'a5000000-0000-0000-0000-00000000000a', 'Player A'),
  ('b5000000-0000-0000-0000-00000000000b', 'a5000000-0000-0000-0000-00000000000b', 'Player B'),
  ('b5000000-0000-0000-0000-00000000000e', 'a5000000-0000-0000-0000-00000000000e', 'Player E'),
  ('b5000000-0000-0000-0000-0000000000aa', null, 'Unclaimed U'),
  ('b5000000-0000-0000-0000-0000000000dd', null, 'Deleted X');
insert into public.football_profiles (person_id, position) values
  ('b5000000-0000-0000-0000-00000000000a', 'DEF'),
  ('b5000000-0000-0000-0000-00000000000b', 'MID'),
  ('b5000000-0000-0000-0000-00000000000e', 'GK'),
  ('b5000000-0000-0000-0000-0000000000aa', 'FWD'),
  ('b5000000-0000-0000-0000-0000000000dd', 'FWD');
update public.people set deleted_at = now() where id = 'b5000000-0000-0000-0000-0000000000dd';

-- files already in the bucket (uploaded + re-encoded before the call)
insert into storage.objects (bucket_id, name) values
  ('avatars', 'b5000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.webp'),
  ('avatars', 'b5000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111-cutout.png'),
  ('avatars', 'b5000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp'),
  ('avatars', 'b5000000-0000-0000-0000-00000000000b/33333333-3333-4333-8333-333333333333.webp'),
  ('avatars', 'b5000000-0000-0000-0000-0000000000aa/44444444-4444-4444-8444-444444444444.webp'),
  ('avatars', 'b5000000-0000-0000-0000-00000000000e/55555555-5555-4555-8555-555555555555.webp'),
  ('avatars', 'b5000000-0000-0000-0000-0000000000dd/66666666-6666-4666-8666-666666666666.webp');

-- ---------------------------------------------------------------- player A
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);

select lives_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.webp',
    'b5000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111-cutout.png',
    'cutout', '{"x": 0.5, "y": 0.25, "zoom": 1.4}') $$,
  'A can save his own card photo with a cut-out and crop');
select is((select photo_path from public.people where id = 'b5000000-0000-0000-0000-00000000000a'),
  'b5000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.webp',
  'the original is saved on people.photo_path');
select results_eq(
  $$ select card_cutout_path, card_photo_mode::text, card_crop from public.football_profiles
     where person_id = 'b5000000-0000-0000-0000-00000000000a' $$,
  $$ values ('b5000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111-cutout.png'::text,
             'cutout'::text, '{"x": 0.5, "y": 0.25, "zoom": 1.4}'::jsonb) $$,
  'cut-out, mode and crop are saved on the football profile');
select cmp_ok((select card_version from public.football_profiles
  where person_id = 'b5000000-0000-0000-0000-00000000000a'), '>', 1, 'card_version is bumped');

select lives_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp',
    null, 'original', null) $$,
  'original mode needs no cut-out, and the crop can be empty');
select results_eq(
  $$ select card_cutout_path, card_photo_mode::text, card_crop from public.football_profiles
     where person_id = 'b5000000-0000-0000-0000-00000000000a' $$,
  $$ values (null::text, 'original'::text, null::jsonb) $$,
  'the old cut-out and crop are cleared');

-- someone else's photo
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000b',
    'b5000000-0000-0000-0000-00000000000b/33333333-3333-4333-8333-333333333333.webp',
    null, 'original', null) $$,
  '42501', null, 'A can''t change B''s photo');
select is((select photo_path from public.people where id = 'b5000000-0000-0000-0000-00000000000b'),
  null, 'B''s photo is unchanged');
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-0000000000aa',
    'b5000000-0000-0000-0000-0000000000aa/44444444-4444-4444-8444-444444444444.webp',
    null, 'original', null) $$,
  '42501', null, 'a player can''t set an unclaimed player''s photo');

-- path rules
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000b/33333333-3333-4333-8333-333333333333.webp',
    null, 'original', null) $$,
  '22023', null, 'a photo in someone else''s folder is refused');
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/photo.jpg',
    null, 'original', null) $$,
  '22023', null, 'a photo path that isn''t {uuid}.webp is refused');
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.webp',
    'b5000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222-cutout.png',
    'cutout', null) $$,
  '22023', null, 'a cut-out with a different uuid is refused');
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp',
    null, 'cutout', null) $$,
  '22023', null, 'cutout mode without a cut-out is refused');

-- crop rules
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp',
    null, 'original', '{"x": 0.5, "y": 0.5}') $$,
  '22023', null, 'a crop without zoom is refused');
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp',
    null, 'original', '{"x": 0.5, "y": 0.5, "zoom": 1, "extra": 1}') $$,
  '22023', null, 'a crop with extra keys is refused');
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp',
    null, 'original', '{"x": 1.2, "y": 0.5, "zoom": 1}') $$,
  '22023', null, 'x outside 0–1 is refused');
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp',
    null, 'original', '{"x": 0.5, "y": 0.5, "zoom": 0.8}') $$,
  '22023', null, 'zoom under 1 is refused');
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp',
    null, 'original', '{"x": "0.5", "y": 0.5, "zoom": 1}') $$,
  '22023', null, 'a crop value that isn''t a number is refused');

-- the file must exist
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/99999999-9999-4999-8999-999999999999.webp',
    null, 'original', null) $$,
  'P0002', null, 'a photo that isn''t in the bucket is refused');
reset role;

-- ---------------------------------------------------------------- blocked player E
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5000000-0000-0000-0000-00000000000e", "role": "authenticated"}', true);
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000e',
    'b5000000-0000-0000-0000-00000000000e/55555555-5555-4555-8555-555555555555.webp',
    null, 'original', null) $$,
  '42501', null, 'a blocked account can''t save a photo, even its own');
reset role;

-- ---------------------------------------------------------------- admin C
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5000000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);
select lives_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-0000000000aa',
    'b5000000-0000-0000-0000-0000000000aa/44444444-4444-4444-8444-444444444444.webp',
    null, 'original', null) $$,
  'an admin can set an unclaimed player''s photo');
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000b',
    'b5000000-0000-0000-0000-00000000000b/33333333-3333-4333-8333-333333333333.webp',
    null, 'original', null) $$,
  '42501', null, 'an admin can''t set a claimed player''s photo (that''s the player''s choice)');
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-0000000000dd',
    'b5000000-0000-0000-0000-0000000000dd/66666666-6666-4666-8666-666666666666.webp',
    null, 'original', null) $$,
  'P0002', null, 'a deleted player''s photo can''t be set');
reset role;

-- ---------------------------------------------------------------- visitors
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select public.set_card_photo(
    'b5000000-0000-0000-0000-00000000000a',
    'b5000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp',
    null, 'original', null) $$,
  '42501', null, 'visitors can''t call it');
reset role;

select * from finish();
rollback;
