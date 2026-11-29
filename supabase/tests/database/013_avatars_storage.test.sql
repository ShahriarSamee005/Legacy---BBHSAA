-- avatars bucket (schema.md 8), Phase 1 rules: your own {person_id}/ folder, or admin anywhere.
-- Note: direct SQL deletes on storage.objects are blocked by Supabase (protect_objects_delete),
-- so the delete rule is exercised through the Storage API in later steps, not here.
begin;
select plan(9);

-- ---------------------------------------------------------------- setup (as postgres)
-- A, B: players · C: admin · D: blocked player
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a3000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a3@example.com', '{}', '{}', now(), now()),
  ('a3000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b3@example.com', '{}', '{}', now(), now()),
  ('a3000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c3@example.com', '{}', '{}', now(), now()),
  ('a3000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd3@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a3000000-0000-0000-0000-00000000000c';
update public.accounts set status = 'blocked', blocked_reason = 'test' where id = 'a3000000-0000-0000-0000-00000000000d';

insert into public.people (id, account_id, full_name) values
  ('b3000000-0000-0000-0000-00000000000a', 'a3000000-0000-0000-0000-00000000000a', 'Player A'),
  ('b3000000-0000-0000-0000-00000000000b', 'a3000000-0000-0000-0000-00000000000b', 'Player B'),
  ('b3000000-0000-0000-0000-00000000000d', 'a3000000-0000-0000-0000-00000000000d', 'Player D');

insert into storage.objects (bucket_id, name)
values ('avatars', 'b3000000-0000-0000-0000-00000000000b/existing.webp');

select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'avatars' $$,
  $$ values (true, 10485760::bigint, array['image/jpeg', 'image/png', 'image/webp']) $$,
  'avatars bucket: public read, 10 MB limit, JPEG/PNG/WebP only');

-- ---------------------------------------------------------------- player A
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a3000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);

select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b3000000-0000-0000-0000-00000000000a/photo.webp') $$,
  'A can upload into his own folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b3000000-0000-0000-0000-00000000000b/photo.webp') $$,
  '42501', null, 'A can''t upload into B''s folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'photo.webp') $$,
  '42501', null, 'A can''t upload outside any person folder');
select is(
  (select count(*)::int from storage.objects where name = 'b3000000-0000-0000-0000-00000000000b/existing.webp'),
  0, 'A can''t see B''s files through the API');
update storage.objects set metadata = '{"hacked": true}'
  where name = 'b3000000-0000-0000-0000-00000000000b/existing.webp';
reset role;

select is(
  (select metadata from storage.objects where name = 'b3000000-0000-0000-0000-00000000000b/existing.webp'),
  null, 'A''s attempt to replace B''s file changed nothing');

-- ---------------------------------------------------------------- admin C
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a3000000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b3000000-0000-0000-0000-00000000000b/by-admin.webp') $$,
  'an admin can upload into any person''s folder');
reset role;

-- ---------------------------------------------------------------- blocked D
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a3000000-0000-0000-0000-00000000000d", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b3000000-0000-0000-0000-00000000000d/photo.webp') $$,
  '42501', null, 'a blocked account can''t upload, even into its own folder');
reset role;

-- ---------------------------------------------------------------- visitor
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b3000000-0000-0000-0000-00000000000a/anon.webp') $$,
  '42501', null, 'visitors can''t upload');
reset role;

select * from finish();
rollback;
