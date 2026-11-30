-- Sign-up trigger (schema.md 4.1): one accounts row per login, blocked when the email is
-- missing, blocklisted or a duplicate; never breaks sign-up.
begin;
select plan(14);

insert into public.blocked_emails (email, reason) values ('banned@example.com', 'test block');

-- normal sign-up (mixed-case email, name in full_name)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'Rahim@Example.com', '{"full_name": "Rahim Chowdhury"}', '{}', now(), now());

select is((select status::text from public.accounts where id = 'a0000000-0000-0000-0000-000000000001'),
  'active', 'a normal sign-up creates an active account');
select is((select email from public.accounts where id = 'a0000000-0000-0000-0000-000000000001'),
  'rahim@example.com', 'the email is stored lower-case');
select is((select display_name from public.accounts where id = 'a0000000-0000-0000-0000-000000000001'),
  'Rahim Chowdhury', 'display_name comes from the provider''s full_name');
select is((select is_admin from public.accounts where id = 'a0000000-0000-0000-0000-000000000001'),
  false, 'new accounts are never admins');

-- no email from the provider (name in "name")
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        null, '{"name": "No Email"}', '{}', now(), now());

select results_eq(
  $$ select status::text, blocked_reason, email from public.accounts where id = 'a0000000-0000-0000-0000-000000000002' $$,
  $$ values ('blocked', 'no_email', null::text) $$,
  'no email → blocked with reason no_email');
select is((select display_name from public.accounts where id = 'a0000000-0000-0000-0000-000000000002'),
  'No Email', 'display_name falls back to the provider''s name');
select isnt((select blocked_at from public.accounts where id = 'a0000000-0000-0000-0000-000000000002'),
  null, 'blocked accounts get a blocked_at time');

-- blocklisted email (different case)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('a0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'Banned@Example.com', '{}', '{}', now(), now());

select results_eq(
  $$ select status::text, blocked_reason, email from public.accounts where id = 'a0000000-0000-0000-0000-000000000003' $$,
  $$ values ('blocked', 'blocklisted', 'banned@example.com') $$,
  'blocklisted email → blocked with reason blocklisted (email kept so an admin can unblock it)');

-- duplicate email (a second login that identity linking didn't merge)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('a0000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'rahim@example.com', '{}', '{}', now(), now());

select results_eq(
  $$ select status::text, blocked_reason, email from public.accounts where id = 'a0000000-0000-0000-0000-000000000004' $$,
  $$ values ('blocked', 'duplicate_email', null::text) $$,
  'duplicate email → blocked with reason duplicate_email, email left empty');
select is((select count(*)::int from public.accounts where email = 'rahim@example.com'),
  1, 'still exactly one account per email');

-- the trigger never breaks sign-up, even when writing the account fails
alter table public.accounts add constraint test_force_failure check (false) not valid;

select lives_ok(
  $$ insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
     values ('a0000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
             'broken@example.com', '{}', '{}', now(), now()) $$,
  'sign-up still succeeds when the account row can''t be written');
select is((select count(*)::int from public.accounts where id = 'a0000000-0000-0000-0000-000000000005'),
  0, '…and no account row exists (the app treats that login as blocked)');

alter table public.accounts drop constraint test_force_failure;

-- deleting the login deletes the account row
delete from auth.users where id = 'a0000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.accounts where id = 'a0000000-0000-0000-0000-000000000001'),
  0, 'deleting a login deletes its account row');

select is((select count(*)::int from public.accounts where id::text like 'a0000000-%'), 3,
  'one account row per remaining login that could be written');

select * from finish();
rollback;
