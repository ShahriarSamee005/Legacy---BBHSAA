-- team-logos / team-jerseys buckets and the 2.1 avatars rule (schema.md 8): the team's owner or an
-- admin writes team images inside {team_id}/; a team manager may add an avatar for an unclaimed
-- current member of his team. Deletes can't be tested with SQL (Supabase blocks them).
begin;
select plan(23);

-- ---------------------------------------------------------------- setup (as postgres)
-- O: owner of T1 · C: captain of T1 · P: claimed member of T1 · K: owner of T2 · X: admin
-- B: blocked owner of T4 · U: unclaimed member of T1 · Q: unclaimed member of T2 · V: unclaimed free agent
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a2000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000c0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-0000000000f0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b2@example.com', '{}', '{}', now(), now()),
  ('a2000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k2@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a2000000-0000-0000-0000-0000000000e0';
update public.accounts set status = 'blocked', blocked_reason = 'test' where id = 'a2000000-0000-0000-0000-0000000000f0';

insert into public.people (id, account_id, full_name) values
  ('b2000000-0000-0000-0000-0000000000a0', 'a2000000-0000-0000-0000-0000000000a0', 'Owner O'),
  ('b2000000-0000-0000-0000-0000000000c0', 'a2000000-0000-0000-0000-0000000000c0', 'Captain C'),
  ('b2000000-0000-0000-0000-0000000000b0', 'a2000000-0000-0000-0000-0000000000b0', 'Player P'),
  ('b2000000-0000-0000-0000-0000000000e0', 'a2000000-0000-0000-0000-0000000000e0', 'Admin X'),
  ('b2000000-0000-0000-0000-0000000000f0', 'a2000000-0000-0000-0000-0000000000f0', 'Blocked B'),
  ('b2000000-0000-0000-0000-000000000020', 'a2000000-0000-0000-0000-000000000020', 'Owner K'),
  ('b2000000-0000-0000-0000-0000000000aa', null, 'Unclaimed U'),
  ('b2000000-0000-0000-0000-0000000000d0', null, 'Unclaimed Q'),
  ('b2000000-0000-0000-0000-0000000000bb', null, 'Unclaimed V');
insert into public.football_profiles (person_id, position)
  select id, 'MID' from public.people where id::text like 'b2000000-%';
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c2000000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b2000000-0000-0000-0000-0000000000a0'),
  ('c2000000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b2000000-0000-0000-0000-000000000020'),
  ('c2000000-0000-0000-0000-000000000004', 'Blocked FC', 'BFC', 'active', 'b2000000-0000-0000-0000-0000000000f0');
insert into public.team_members (team_id, person_id) values
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000c0'),
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000b0'),
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000aa'),
  ('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-0000000000d0');
update public.teams set captain_person_id = 'b2000000-0000-0000-0000-0000000000c0'
  where id = 'c2000000-0000-0000-0000-000000000001';

select results_eq(
  $$ select id, public, file_size_limit, allowed_mime_types from storage.buckets where id in ('team-logos', 'team-jerseys') order by id $$,
  $$ values ('team-jerseys'::text, true, 10485760::bigint, array['image/jpeg', 'image/png', 'image/webp']),
            ('team-logos'::text, true, 10485760::bigint, array['image/jpeg', 'image/png', 'image/webp']) $$,
  'both team buckets: public read, 10 MB limit, JPEG/PNG/WebP only');

-- ---------------------------------------------------------------- O: owner of T1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-logos', 'c2000000-0000-0000-0000-000000000001/logo.webp') $$,
  'the owner uploads his team''s logo');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-jerseys', 'c2000000-0000-0000-0000-000000000001/jersey.webp') $$,
  'and its jersey photo');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-logos', 'c2000000-0000-0000-0000-000000000002/logo.webp') $$,
  '42501', null, 'but not another team''s logo');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-logos', 'not-a-team/logo.webp') $$,
  '42501', null, 'nor into a folder that isn''t a team id');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-logos', 'logo.webp') $$,
  '42501', null, 'nor at the bucket root');
select lives_ok(
  $$ update storage.objects set metadata = '{"size": 1}' where bucket_id = 'team-logos' and name = 'c2000000-0000-0000-0000-000000000001/logo.webp' $$,
  'the owner can replace his team''s logo');
select is((select count(*)::int from storage.objects where bucket_id in ('team-logos', 'team-jerseys')), 2,
  'the owner reads his own team''s files through the API');
-- avatars: the owner adds a photo for unclaimed member U, but not for claimed member P
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b2000000-0000-0000-0000-0000000000aa/photo.webp') $$,
  'the owner uploads a photo for an unclaimed member of his team');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b2000000-0000-0000-0000-0000000000b0/photo.webp') $$,
  '42501', null, 'but not for a claimed member (his photo is his own)');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b2000000-0000-0000-0000-0000000000d0/photo.webp') $$,
  '42501', null, 'nor for an unclaimed member of another team');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b2000000-0000-0000-0000-0000000000bb/photo.webp') $$,
  '42501', null, 'nor for an unclaimed free agent');
reset role;

-- ---------------------------------------------------------------- C: captain of T1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-logos', 'c2000000-0000-0000-0000-000000000001/logo2.webp') $$,
  '42501', null, 'a captain can''t upload team images (owner-only, like the other team details)');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b2000000-0000-0000-0000-0000000000aa/photo2.webp') $$,
  'a captain uploads a photo for an unclaimed member of his team');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b2000000-0000-0000-0000-0000000000c0/own.webp') $$,
  'and still into his own folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b2000000-0000-0000-0000-0000000000d0/photo.webp') $$,
  '42501', null, 'but not for another team''s unclaimed member');
reset role;

-- ---------------------------------------------------------------- K: owner of T2
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-000000000020", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b2000000-0000-0000-0000-0000000000aa/photo3.webp') $$,
  '42501', null, 'another team''s owner can''t add a photo for U');
select is((select count(*)::int from storage.objects where bucket_id = 'team-logos'), 0,
  'and can''t read T1''s team files through the API');
reset role;

-- ---------------------------------------------------------------- P: plain member
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b2000000-0000-0000-0000-0000000000aa/photo4.webp') $$,
  '42501', null, 'a plain member can''t add photos for team-mates');
reset role;

-- ---------------------------------------------------------------- B: blocked owner of T4
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000f0", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-logos', 'c2000000-0000-0000-0000-000000000004/logo.webp') $$,
  '42501', null, 'a blocked owner can''t upload for his team');
reset role;

-- ---------------------------------------------------------------- X: admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('team-logos', 'c2000000-0000-0000-0000-000000000002/logo.webp') $$,
  'an admin uploads for any team');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b2000000-0000-0000-0000-0000000000bb/photo.webp') $$,
  'and a photo for any person');
reset role;

-- ---------------------------------------------------------------- U leaves T1: the managers lose access
update public.team_members set left_at = now(), end_reason = 'removed'
  where person_id = 'b2000000-0000-0000-0000-0000000000aa';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a2000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'b2000000-0000-0000-0000-0000000000aa/photo5.webp') $$,
  '42501', null, 'once U has left, the captain can''t touch his folder');
reset role;

select * from finish();
rollback;
