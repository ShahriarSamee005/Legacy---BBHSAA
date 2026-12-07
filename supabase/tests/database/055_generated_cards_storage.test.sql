-- generated-cards bucket (step 4.5; schema.md 8): public read by URL, PNG only; nobody but the
-- server (secret key, which bypasses RLS) can write: not a visitor, not a player, not an admin.
begin;
select plan(5);

-- ---------------------------------------------------------------- setup (as postgres)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a5500000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x55@example.com', '{}', '{}', now(), now()),
  ('a5500000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p55@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a5500000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name) values
  ('b5500000-0000-0000-0000-0000000000b0', 'a5500000-0000-0000-0000-0000000000b0', 'Player P');

select results_eq(
  $$ select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'generated-cards' $$,
  $$ values ('generated-cards'::text, true, 10485760::bigint, array['image/png']) $$,
  'generated-cards: public read, 10 MB limit, PNG only');

-- a cached file, written as the server would (postgres stands in for the secret key)
insert into storage.objects (bucket_id, name) values ('generated-cards', 'b5500000-0000-0000-0000-0000000000b0/1-story.png');

set local role anon;
select set_config('request.jwt.claims', '', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('generated-cards', 'b5500000-0000-0000-0000-0000000000b0/2-story.png') $$,
  '42501', null, 'a visitor can''t write a card image');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5500000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('generated-cards', 'b5500000-0000-0000-0000-0000000000b0/9-story.png') $$,
  '42501', null, 'a player can''t write his own card image');
select is((select count(*)::int from storage.objects where bucket_id = 'generated-cards'), 0,
  'nor list the cache through the API (files are read by public URL)');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5500000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('generated-cards', 'b5500000-0000-0000-0000-0000000000b0/9-og.png') $$,
  '42501', null, 'not even an admin writes the cache');
reset role;

select * from finish();
rollback;
