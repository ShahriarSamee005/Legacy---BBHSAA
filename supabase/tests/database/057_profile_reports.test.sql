-- Profile reports (prd.md A10, schema.md 4.5, 6, 7; step 5.1): who can report, the guards, one
-- open report per user and profile, who can read reports, no direct writes, the audit log.
begin;
select plan(22);

-- ---------------------------------------------------------------- setup (as postgres)
-- A: player · B: account with no profile · C: admin · X: blocked account
-- T: claimed player (target) · U: unclaimed profile · Z: deleted profile
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a5700000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a57@example.com', '{}', '{}', now(), now()),
  ('a5700000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b57@example.com', '{}', '{}', now(), now()),
  ('a5700000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c57@example.com', '{}', '{}', now(), now()),
  ('a5700000-0000-0000-0000-0000000000ee', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x57@example.com', '{}', '{}', now(), now()),
  ('a5700000-0000-0000-0000-0000000000ff', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 't57@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a5700000-0000-0000-0000-00000000000c';
update public.accounts set status = 'blocked', blocked_reason = 'test'
  where id = 'a5700000-0000-0000-0000-0000000000ee';

insert into public.people (id, account_id, full_name, deleted_at) values
  ('b5700000-0000-0000-0000-00000000000a', 'a5700000-0000-0000-0000-00000000000a', 'Reporter A', null),
  ('b5700000-0000-0000-0000-00000000000c', 'a5700000-0000-0000-0000-00000000000c', 'Admin C', null),
  ('b5700000-0000-0000-0000-0000000000ff', 'a5700000-0000-0000-0000-0000000000ff', 'Target T', null),
  ('b5700000-0000-0000-0000-0000000000aa', null, 'Unclaimed U', null),
  ('b5700000-0000-0000-0000-0000000000dd', null, 'Deleted Z', now());
delete from public.audit_log where table_name = 'profile_reports';

-- ---------------------------------------------------------------- visitor
set local role anon;
select throws_ok($$ select public.report_profile('b5700000-0000-0000-0000-0000000000ff', 'other', null) $$,
  '42501', null, 'a visitor can''t report a profile');
reset role;

-- ---------------------------------------------------------------- blocked account
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5700000-0000-0000-0000-0000000000ee", "role": "authenticated"}', true);
select throws_ok($$ select public.report_profile('b5700000-0000-0000-0000-0000000000ff', 'other', null) $$,
  '42501', null, 'a blocked account can''t report');
reset role;

-- ---------------------------------------------------------------- A: player
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5700000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);

select isnt(public.report_profile('b5700000-0000-0000-0000-0000000000ff', 'fake_or_impersonation', '  Not him  '),
  null, 'a player can report a profile and gets the report id');
select results_eq(
  $$ select reason::text, note, status::text, reported_by from public.profile_reports
     where person_id = 'b5700000-0000-0000-0000-0000000000ff' $$,
  $$ values ('fake_or_impersonation'::text, 'Not him'::text, 'open'::text,
             'a5700000-0000-0000-0000-00000000000a'::uuid) $$,
  'the report is open, with the trimmed note and the reporter');
select throws_ok($$ select public.report_profile('b5700000-0000-0000-0000-0000000000ff', 'other', null) $$,
  '23505', null, 'a second open report on the same profile is refused');
select throws_ok($$ select public.report_profile('b5700000-0000-0000-0000-00000000000a', 'other', null) $$,
  '42501', null, 'nobody can report his own profile');
select throws_ok($$ select public.report_profile('b5700000-0000-0000-0000-999999999999', 'other', null) $$,
  'P0002', null, 'an unknown profile is refused');
select throws_ok($$ select public.report_profile('b5700000-0000-0000-0000-0000000000dd', 'other', null) $$,
  'P0002', null, 'a deleted profile is refused');
select throws_ok($$ select public.report_profile('b5700000-0000-0000-0000-0000000000aa', 'other', repeat('x', 501)) $$,
  '22023', null, 'a note over 500 characters is refused');
select throws_ok($$ select public.report_profile('b5700000-0000-0000-0000-0000000000aa', null, null) $$,
  '22023', null, 'a reason is required');
select lives_ok($$ select public.report_profile('b5700000-0000-0000-0000-0000000000aa', 'other', '   ') $$,
  'an unclaimed profile can be reported');
select is((select note from public.profile_reports where person_id = 'b5700000-0000-0000-0000-0000000000aa'),
  null, 'an empty note is stored as null');
select lives_ok($$ select public.report_profile('b5700000-0000-0000-0000-00000000000c', 'other', null) $$,
  'an admin''s profile can be reported');
select is((select count(*)::int from public.profile_reports), 3, 'a reporter reads his own reports');

-- no direct writes
select throws_ok($$ insert into public.profile_reports (person_id, reported_by, reason)
  values ('b5700000-0000-0000-0000-0000000000aa', 'a5700000-0000-0000-0000-00000000000a', 'other') $$,
  '42501', null, 'reports can''t be inserted directly');
select throws_ok($$ update public.profile_reports set status = 'dismissed', action_taken = 'dismissed',
  resolved_at = now() $$,
  '42501', null, 'reports can''t be resolved directly');
select throws_ok($$ delete from public.profile_reports $$,
  '42501', null, 'reports can''t be deleted directly');
reset role;

-- ---------------------------------------------------------------- B: account without a profile
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5700000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
select is((select count(*)::int from public.profile_reports), 0, 'nobody reads another user''s reports');
select lives_ok($$ select public.report_profile('b5700000-0000-0000-0000-0000000000ff', 'inappropriate_photo', null) $$,
  'an active account without a profile can report too');
reset role;

-- ---------------------------------------------------------------- T: the reported player
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5700000-0000-0000-0000-0000000000ff", "role": "authenticated"}', true);
select is((select count(*)::int from public.profile_reports), 0, 'the reported player can''t see the reports on him');
reset role;

-- ---------------------------------------------------------------- C: admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5700000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);
select is((select count(*)::int from public.profile_reports), 4, 'an admin reads every report');
reset role;

-- ---------------------------------------------------------------- audit
select results_eq(
  $$ select action, actor, after ->> 'reason' from public.audit_log
     where table_name = 'profile_reports' and row_id = (
       select id::text from public.profile_reports where person_id = 'b5700000-0000-0000-0000-0000000000ff'
         and reported_by = 'a5700000-0000-0000-0000-00000000000a') $$,
  $$ values ('report.open'::text, 'a5700000-0000-0000-0000-00000000000a'::uuid, 'fake_or_impersonation'::text) $$,
  'a new report is logged as report.open with the reporter');

select * from finish();
rollback;
