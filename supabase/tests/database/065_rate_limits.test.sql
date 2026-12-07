-- Abuse limits (plan.md 5.6; schema.md 6 report_profile, 8 storage; step 5.6): 10 reports per
-- account per 24 hours; 10 files per hour into one folder of avatars / team-logos / team-jerseys;
-- admins exempt; only recent rows count; reading isn't limited.
begin;
select plan(15);

-- ---------------------------------------------------------------- setup (as postgres)
-- A: player · B: player · C: admin · O: team owner (team T) · twelve people to report
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a6500000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a65@example.com', '{}', '{}', now(), now()),
  ('a6500000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b65@example.com', '{}', '{}', now(), now()),
  ('a6500000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c65@example.com', '{}', '{}', now(), now()),
  ('a6500000-0000-0000-0000-0000000000f0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o65@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a6500000-0000-0000-0000-00000000000c';
insert into public.people (id, account_id, full_name) values
  ('b6500000-0000-0000-0000-00000000000a', 'a6500000-0000-0000-0000-00000000000a', 'Player A'),
  ('b6500000-0000-0000-0000-00000000000b', 'a6500000-0000-0000-0000-00000000000b', 'Player B'),
  ('b6500000-0000-0000-0000-00000000000c', 'a6500000-0000-0000-0000-00000000000c', 'Admin C'),
  ('b6500000-0000-0000-0000-0000000000f0', 'a6500000-0000-0000-0000-0000000000f0', 'Owner O');
insert into public.people (id, full_name)
select ('b6500000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, 'Target ' || n
from generate_series(1, 12) as n;
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c6500000-0000-0000-0000-000000000001', 'Limit FC', 'LIM', 'active', 'b6500000-0000-0000-0000-0000000000f0');

-- ---------------------------------------------------------------- reports
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6500000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select lives_ok($$
  select public.report_profile(('b6500000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, 'other', null)
  from generate_series(1, 10) as n $$,
  'a player can send 10 reports in a day');
select throws_ok($$ select public.report_profile('b6500000-0000-0000-0000-000000000111', 'other', null) $$,
  '54000', 'You''ve sent a lot of reports today. Try again tomorrow.', 'the 11th in 24 hours is refused');
select set_config('request.jwt.claims', '{"sub": "a6500000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
select lives_ok($$ select public.report_profile('b6500000-0000-0000-0000-000000000111', 'other', null) $$,
  'another player isn''t affected');
select set_config('request.jwt.claims', '{"sub": "a6500000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);
select lives_ok($$
  select public.report_profile(('b6500000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, 'other', null)
  from generate_series(1, 12) as n $$,
  'admins aren''t limited');
reset role;
update public.profile_reports set created_at = now() - interval '25 hours'
  where reported_by = 'a6500000-0000-0000-0000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6500000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select lives_ok($$ select public.report_profile('b6500000-0000-0000-0000-000000000111', 'other', null) $$,
  'reports older than 24 hours don''t count');
reset role;

-- ---------------------------------------------------------------- uploads: avatars
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6500000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select lives_ok($$
  insert into storage.objects (bucket_id, name)
  select 'avatars', 'b6500000-0000-0000-0000-00000000000a/' || n || '.webp' from generate_series(1, 10) as n $$,
  'a player can add 10 files to his folder in an hour');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'b6500000-0000-0000-0000-00000000000a/11.webp') $$,
  '42501', null, 'the 11th within the hour is refused');
select is((select count(*)::int from storage.objects where name like 'b6500000-0000-0000-0000-00000000000a/%'), 10,
  'reading his files isn''t limited');
-- a Storage upsert (the Sharp re-encode) writes the same name again; that file isn't counted
select ok(private.under_upload_limit('avatars', 'b6500000-0000-0000-0000-00000000000a/10.webp'),
  'replacing an existing file still passes at the limit');
select set_config('request.jwt.claims', '{"sub": "a6500000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'b6500000-0000-0000-0000-00000000000b/1.webp') $$,
  'another player''s folder isn''t affected');
select set_config('request.jwt.claims', '{"sub": "a6500000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'b6500000-0000-0000-0000-00000000000a/by-admin.webp') $$,
  'an admin can still add to the full folder');
reset role;
update storage.objects set created_at = now() - interval '2 hours'
  where bucket_id = 'avatars' and name like 'b6500000-0000-0000-0000-00000000000a/%';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6500000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'b6500000-0000-0000-0000-00000000000a/12.webp') $$,
  'files older than an hour don''t count');
reset role;

-- ---------------------------------------------------------------- uploads: team media
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6500000-0000-0000-0000-0000000000f0", "role": "authenticated"}', true);
select lives_ok($$
  insert into storage.objects (bucket_id, name)
  select 'team-logos', 'c6500000-0000-0000-0000-000000000001/' || n || '.webp' from generate_series(1, 10) as n $$,
  'an owner can add 10 logos in an hour');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('team-logos', 'c6500000-0000-0000-0000-000000000001/11.webp') $$,
  '42501', null, 'the 11th logo within the hour is refused');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('team-jerseys', 'c6500000-0000-0000-0000-000000000001/1.webp') $$,
  'each bucket counts on its own');
reset role;

select * from finish();
rollback;
