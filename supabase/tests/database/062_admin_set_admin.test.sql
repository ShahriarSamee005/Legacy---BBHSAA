-- admin_set_admin (prd.md 4, schema.md 6; step 5.4): who can grant and remove admin, the guards
-- (blocked account, last admin, already / not an admin), self-removal, and the audit log.
begin;
select plan(17);

-- ---------------------------------------------------------------- setup (as postgres)
-- A, B: admins · P: player · X: blocked account · Q: blocked admin
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a6200000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a62@example.com', '{}', '{}', now(), now()),
  ('a6200000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b62@example.com', '{}', '{}', now(), now()),
  ('a6200000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p62@example.com', '{}', '{}', now(), now()),
  ('a6200000-0000-0000-0000-0000000000ee', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x62@example.com', '{}', '{}', now(), now()),
  ('a6200000-0000-0000-0000-0000000000ff', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'q62@example.com', '{}', '{}', now(), now());
-- this test owns the admin list: everyone else stops being an admin for the transaction
update public.accounts set is_admin = false where is_admin;
update public.accounts set is_admin = true
  where id in ('a6200000-0000-0000-0000-00000000000a', 'a6200000-0000-0000-0000-00000000000b',
               'a6200000-0000-0000-0000-0000000000ff');
update public.accounts set status = 'blocked', blocked_reason = 'test'
  where id in ('a6200000-0000-0000-0000-0000000000ee', 'a6200000-0000-0000-0000-0000000000ff');
delete from public.audit_log where table_name = 'accounts';

-- ---------------------------------------------------------------- P and Q: not active admins
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6200000-0000-0000-0000-000000000001", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-000000000001', true, 'make me admin') $$,
  '42501', null, 'a player can''t make himself an admin');
select throws_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-00000000000a', false, 'remove them') $$,
  '42501', null, 'a player can''t remove an admin');
select throws_ok($$ update public.accounts set is_admin = true where id = 'a6200000-0000-0000-0000-000000000001' $$,
  '42501', null, 'nor change the column directly');
select set_config('request.jwt.claims', '{"sub": "a6200000-0000-0000-0000-0000000000ff", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-000000000001', true, 'grant') $$,
  '42501', null, 'a blocked admin has no powers');
reset role;

-- ---------------------------------------------------------------- A: admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6200000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-000000000001', true, 'x') $$,
  '22023', null, 'a reason is required');
select throws_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-999999999999', true, 'grant') $$,
  'P0002', null, 'an unknown account is refused');
select throws_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-0000000000ee', true, 'grant') $$,
  '22023', 'This account is blocked, so it can''t be made an admin.', 'a blocked account can''t be made an admin');
select throws_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-00000000000b', true, 'grant') $$,
  '22023', 'This account is already an admin.', 'an admin can''t be granted again');
select throws_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-000000000001', false, 'remove') $$,
  '22023', 'This account isn''t an admin.', 'a player can''t be removed as admin');

select lives_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-000000000001', true, '  Runs the next tournament  ') $$,
  'an admin grants admin to a player');
select is((select is_admin from public.accounts where id = 'a6200000-0000-0000-0000-000000000001'), true, 'he is an admin now');
select lives_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-0000000000ff', false, 'Left the committee') $$,
  'a blocked admin''s flag can be removed');
select lives_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-000000000001', false, 'Tournament over') $$,
  'and removed again');
select lives_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-00000000000b', false, 'Stepping down') $$,
  'another admin can be removed while one remains');
select throws_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-00000000000a', false, 'Leaving') $$,
  '22023', 'You can''t remove the last admin.', 'the last active admin can''t remove himself');
reset role;

select results_eq(
  $$ select action, actor, reason from public.audit_log
     where table_name = 'accounts' and row_id = 'a6200000-0000-0000-0000-000000000001' order by id $$,
  $$ values ('account.admin_grant'::text, 'a6200000-0000-0000-0000-00000000000a'::uuid, 'Runs the next tournament'::text),
            ('account.admin_remove'::text, 'a6200000-0000-0000-0000-00000000000a'::uuid, 'Tournament over'::text) $$,
  'each change is logged with the admin and the trimmed reason');

-- self-removal while another admin remains
update public.accounts set is_admin = true where id = 'a6200000-0000-0000-0000-00000000000b';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6200000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select lives_ok($$ select public.admin_set_admin('a6200000-0000-0000-0000-00000000000a', false, 'Handing over to B') $$,
  'an admin can remove himself while another active admin remains');
reset role;

select * from finish();
rollback;
