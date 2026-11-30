-- Admin moderation, Phase 1 (prd.md 6.5, schema.md 4.6, 6): who can moderate, what each action
-- does, the guards, the audit log, and unblocking.
begin;
select plan(45);

-- ---------------------------------------------------------------- setup (as postgres)
-- C: admin (has a profile) · D: another admin (has a profile) · E: blocked admin
-- A: player with a photo · B: player · F: plain player (no admin) · U, V: unclaimed profiles
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a6000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'A6@Example.com', '{}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b6@example.com', '{}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c6@example.com', '{}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd6@example.com', '{}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e6@example.com', '{}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f6@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true
  where id in ('a6000000-0000-0000-0000-00000000000c', 'a6000000-0000-0000-0000-00000000000d',
               'a6000000-0000-0000-0000-00000000000e');
update public.accounts set status = 'blocked', blocked_reason = 'test'
  where id = 'a6000000-0000-0000-0000-00000000000e';
delete from public.audit_log; -- start clean (setup above may have logged)

insert into public.people (id, account_id, full_name, photo_path) values
  ('b6000000-0000-0000-0000-00000000000a', 'a6000000-0000-0000-0000-00000000000a', 'Player A',
   'b6000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.webp'),
  ('b6000000-0000-0000-0000-00000000000b', 'a6000000-0000-0000-0000-00000000000b', 'Player B', null),
  ('b6000000-0000-0000-0000-00000000000c', 'a6000000-0000-0000-0000-00000000000c', 'Admin C', null),
  ('b6000000-0000-0000-0000-00000000000d', 'a6000000-0000-0000-0000-00000000000d', 'Admin D', null),
  ('b6000000-0000-0000-0000-0000000000aa', null, 'Unclaimed U', null),
  ('b6000000-0000-0000-0000-0000000000bb', null, 'Unclaimed V', null);
insert into public.football_profiles (person_id, position, card_cutout_path, card_photo_mode, card_crop) values
  ('b6000000-0000-0000-0000-00000000000a', 'DEF',
   'b6000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111-cutout.png',
   'original', '{"x": 0.5, "y": 0.3, "zoom": 1.5}'),
  ('b6000000-0000-0000-0000-00000000000b', 'MID', null, 'cutout', null),
  ('b6000000-0000-0000-0000-00000000000c', 'GK', null, 'cutout', null),
  ('b6000000-0000-0000-0000-00000000000d', 'FWD', null, 'cutout', null),
  ('b6000000-0000-0000-0000-0000000000aa', 'FWD', null, 'cutout', null),
  ('b6000000-0000-0000-0000-0000000000bb', 'GK', null, 'cutout', null);

-- ---------------------------------------------------------------- F: not an admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a6000000-0000-0000-0000-00000000000f", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_remove_photo('b6000000-0000-0000-0000-00000000000a', 'bad photo') $$,
  '42501', null, 'a player can''t remove someone''s photo');
select throws_ok($$ select public.admin_delete_profile('b6000000-0000-0000-0000-00000000000a', 'fake profile') $$,
  '42501', null, 'a player can''t delete a profile');
select throws_ok($$ select public.admin_unlink_and_block('b6000000-0000-0000-0000-00000000000a', 'abuse') $$,
  '42501', null, 'a player can''t unlink a profile');
select throws_ok($$ select public.admin_unblock_email('x@example.com', 'mistake') $$,
  '42501', null, 'a player can''t unblock an email');
select is((select count(*)::int from public.audit_log), 0, 'a player can''t read the audit log');
select is((select count(*)::int from public.blocked_emails), 0, 'a player can''t read the blocklist');
select throws_ok($$ select * from public.admin_blocked_list() $$,
  '42501', null, 'a player can''t read the blocked list');
reset role;

-- ---------------------------------------------------------------- E: blocked admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a6000000-0000-0000-0000-00000000000e", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_remove_photo('b6000000-0000-0000-0000-00000000000a', 'bad photo') $$,
  '42501', null, 'a blocked admin has no powers');
reset role;

-- ---------------------------------------------------------------- C: admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a6000000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);

-- reason and guards
select throws_ok($$ select public.admin_remove_photo('b6000000-0000-0000-0000-00000000000a', ' x ') $$,
  '22023', null, 'a reason under 3 characters is refused');
select throws_ok($$ select public.admin_delete_profile('b6000000-0000-0000-0000-00000000000c', 'testing') $$,
  '42501', null, 'an admin can''t moderate their own profile');
select throws_ok($$ select public.admin_delete_profile('b6000000-0000-0000-0000-00000000000d', 'testing') $$,
  '42501', null, 'an admin can''t moderate another admin''s profile');
select throws_ok($$ select public.admin_unlink_and_block('b6000000-0000-0000-0000-0000000000aa', 'testing') $$,
  '22023', null, 'unlink needs a claimed profile');
select throws_ok($$ select public.admin_remove_photo('b6000000-0000-0000-0000-999999999999', 'testing') $$,
  'P0002', null, 'an unknown person is refused');

-- remove photo
select lives_ok($$ select public.admin_remove_photo('b6000000-0000-0000-0000-00000000000a', '  Inappropriate photo  ') $$,
  'an admin can remove a photo');
select is((select photo_path from public.people where id = 'b6000000-0000-0000-0000-00000000000a'),
  null, 'the original photo path is cleared');
select results_eq(
  $$ select card_cutout_path, card_photo_mode::text, card_crop from public.football_profiles
     where person_id = 'b6000000-0000-0000-0000-00000000000a' $$,
  $$ values (null::text, 'cutout'::text, null::jsonb) $$,
  'the cut-out, mode and crop are reset (the card shows the silhouette)');
select cmp_ok((select card_version from public.football_profiles
  where person_id = 'b6000000-0000-0000-0000-00000000000a'), '>', 1, 'card_version is bumped');
select is((select deleted_at from public.people where id = 'b6000000-0000-0000-0000-00000000000a'),
  null, 'the profile stays');
select results_eq(
  $$ select action, actor, reason from public.audit_log order by id $$,
  $$ values ('person.photo_remove'::text, 'a6000000-0000-0000-0000-00000000000c'::uuid,
             'Inappropriate photo'::text) $$,
  'the audit log has the photo removal, the admin and the trimmed reason');

-- delete profile + block email
select lives_ok($$ select public.admin_delete_profile('b6000000-0000-0000-0000-00000000000a', 'Fake profile') $$,
  'an admin can delete a profile');
select is((select count(*)::int from public.people where id = 'b6000000-0000-0000-0000-00000000000a'),
  0, 'the deleted profile is hidden, even from admins (RLS)');
reset role;
select results_eq(
  $$ select deleted_by, delete_reason from public.people
     where id = 'b6000000-0000-0000-0000-00000000000a' and deleted_at is not null $$,
  $$ values ('a6000000-0000-0000-0000-00000000000c'::uuid, 'Fake profile'::text) $$,
  'the profile is soft-deleted with who and why');
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a6000000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);
select results_eq(
  $$ select status::text, blocked_reason, blocked_by from public.accounts
     where id = 'a6000000-0000-0000-0000-00000000000a' $$,
  $$ values ('blocked'::text, 'Fake profile'::text, 'a6000000-0000-0000-0000-00000000000c'::uuid) $$,
  'the linked account is blocked with the reason');
select results_eq(
  $$ select email, person_id from public.blocked_emails where email = 'a6@example.com' $$,
  $$ values ('a6@example.com'::text, 'b6000000-0000-0000-0000-00000000000a'::uuid) $$,
  'its email is blocklisted (lower-case) with the profile that caused it');
select results_eq(
  $$ select action from public.audit_log where reason = 'Fake profile' order by action $$,
  $$ values ('account.block'::text), ('email.block'::text), ('person.delete'::text) $$,
  'delete, block and blocklist are each in the audit log with the reason');
select throws_ok($$ select public.admin_delete_profile('b6000000-0000-0000-0000-00000000000a', 'again') $$,
  'P0002', null, 'a deleted profile can''t be moderated again');

select results_eq(
  $$ select email, reason, person_name, person_deleted from public.admin_blocked_list() $$,
  $$ values ('a6@example.com'::text, 'Fake profile'::text, 'Player A'::text, true) $$,
  'the blocked list shows the deleted profile''s name to admins');
select is((select blocked_by_name from public.admin_blocked_list() limit 1),
  (select display_name from public.accounts where id = 'a6000000-0000-0000-0000-00000000000c'),
  'and which admin blocked it');

-- deleting an unclaimed profile blocks nobody
select lives_ok($$ select public.admin_delete_profile('b6000000-0000-0000-0000-0000000000bb', 'Duplicate') $$,
  'an unclaimed profile can be deleted');
select is((select count(*)::int from public.blocked_emails), 1, 'no email is blocked for it');

-- unlink + block email
select lives_ok($$ select public.admin_unlink_and_block('b6000000-0000-0000-0000-00000000000b', 'Wrong claim') $$,
  'an admin can unlink a claimed profile');
select results_eq(
  $$ select account_id, deleted_at from public.people where id = 'b6000000-0000-0000-0000-00000000000b' $$,
  $$ values (null::uuid, null::timestamptz) $$,
  'the profile stays, back to unclaimed');
select is((select status::text from public.accounts where id = 'a6000000-0000-0000-0000-00000000000b'),
  'blocked', 'the account is blocked');
select is((select count(*)::int from public.blocked_emails where email = 'b6@example.com'), 1,
  'its email is blocklisted');
select is((select count(*)::int from public.audit_log where action = 'person.unlink' and reason = 'Wrong claim'),
  1, 'the unlink is in the audit log');

-- unblock
select throws_ok($$ select public.admin_unblock_email('nobody@example.com', 'mistake') $$,
  'P0002', null, 'unblocking an email that isn''t blocked is refused');
select lives_ok($$ select public.admin_unblock_email(' A6@example.COM ', 'Sorted out') $$,
  'an admin can unblock an email (any case, spaces trimmed)');
select is((select count(*)::int from public.blocked_emails where email = 'a6@example.com'), 0,
  'the email is off the blocklist');
select results_eq(
  $$ select status::text, blocked_reason from public.accounts where id = 'a6000000-0000-0000-0000-00000000000a' $$,
  $$ values ('active'::text, null::text) $$,
  'the account is active again');
reset role;
select results_eq(
  $$ select account_id from public.people where id = 'b6000000-0000-0000-0000-00000000000a' and deleted_at is not null $$,
  $$ values (null::uuid) $$,
  'the deleted profile stays deleted and is detached from the account');
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a6000000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);
select results_eq(
  $$ select action from public.audit_log where reason = 'Sorted out' order by action $$,
  $$ values ('account.unblock'::text), ('email.unblock'::text), ('person.unlink'::text) $$,
  'the unblock is in the audit log');
reset role;

-- ---------------------------------------------------------------- A after unblocking
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a6000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select lives_ok($$ select public.create_football_id('Player A Again', null, null, 'MID', null) $$,
  'after unblocking, the person can start fresh with a new football ID');
reset role;

-- ---------------------------------------------------------------- the blocklist at sign-up
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a6000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'B6@example.com', '{}', '{}', now(), now());
-- (the sign-up trigger skips the row on the duplicate email; the app treats "no row" as blocked)
select is((select count(*)::int from public.accounts
  where id = 'a6000000-0000-0000-0000-0000000000b2' and status = 'active'), 0,
  'a blocked email gets no active account through another login');

-- ---------------------------------------------------------------- visitors and claims audit
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is((select count(*)::int from public.people where id = 'b6000000-0000-0000-0000-0000000000bb'), 0,
  'a deleted profile is hidden from visitors');
reset role;

insert into public.claims (person_id, account_id)
  values ('b6000000-0000-0000-0000-00000000000b', 'a6000000-0000-0000-0000-00000000000f');
select is((select count(*)::int from public.audit_log where action = 'claim.pending'), 1,
  'a new claim is in the audit log');

select * from finish();
rollback;
