-- tournament-media bucket (step 3.3; schema.md 8): public read; only an active admin writes,
-- and only inside an existing tournament's folder. Deletes can't be tested with SQL (Supabase
-- blocks them).
begin;
select plan(9);

-- ---------------------------------------------------------------- setup (as postgres)
-- X: admin · B: blocked admin · P: plain player
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a4000000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x40@example.com', '{}', '{}', now(), now()),
  ('a4000000-0000-0000-0000-0000000000f0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b40@example.com', '{}', '{}', now(), now()),
  ('a4000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p40@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id in ('a4000000-0000-0000-0000-0000000000e0', 'a4000000-0000-0000-0000-0000000000f0');
update public.accounts set status = 'blocked', blocked_reason = 'test' where id = 'a4000000-0000-0000-0000-0000000000f0';
insert into public.tournaments (id, name, slug, season_year) values
  ('e4000000-0000-0000-0000-000000000001', 'Alumni Cup', 'alumni-cup-40', 2026);

select results_eq(
  $$ select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'tournament-media' $$,
  $$ values ('tournament-media'::text, true, 10485760::bigint, array['image/jpeg', 'image/png', 'image/webp']) $$,
  'tournament-media: public read, 10 MB limit, JPEG/PNG/WebP only');

-- ---------------------------------------------------------------- X: admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a4000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('tournament-media', 'e4000000-0000-0000-0000-000000000001/logo.webp') $$,
  'an admin uploads into the tournament''s folder');
select lives_ok(
  $$ update storage.objects set metadata = '{"size": 1}' where bucket_id = 'tournament-media' and name = 'e4000000-0000-0000-0000-000000000001/logo.webp' $$,
  'and can replace it');
select is((select count(*)::int from storage.objects where bucket_id = 'tournament-media'), 1, 'and read it through the API');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('tournament-media', 'e4000000-0000-0000-0000-000000000009/logo.webp') $$,
  '42501', null, 'not into the folder of a tournament that doesn''t exist');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('tournament-media', 'logo.webp') $$,
  '42501', null, 'not at the bucket root');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('tournament-media', 'e4000000-0000-0000-0000-000000000001/deeper/logo.webp') $$,
  '42501', null, 'not in a sub-folder');
reset role;

-- ---------------------------------------------------------------- P: plain player
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a4000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('tournament-media', 'e4000000-0000-0000-0000-000000000001/banner.webp') $$,
  '42501', null, 'a player can''t upload tournament media');
reset role;

-- ---------------------------------------------------------------- B: blocked admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a4000000-0000-0000-0000-0000000000f0", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('tournament-media', 'e4000000-0000-0000-0000-000000000001/banner.webp') $$,
  '42501', null, 'a blocked admin can''t upload tournament media');
reset role;

select * from finish();
rollback;
