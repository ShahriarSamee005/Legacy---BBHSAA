-- Resolving profile reports (schema.md 4.5, 6; step 5.1): admin_dismiss_reports, and the
-- reports closed by admin_remove_photo (photo reports only), admin_delete_profile and
-- admin_unlink_and_block (all of them); the audit log.
begin;
select plan(24);

-- ---------------------------------------------------------------- setup (as postgres)
-- A, B: reporters · C: admin · D: another admin
-- P1: photo + a photo report and a fake report · P2: to delete · P3: claimed, to unlink
-- P4: two reports, to dismiss
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a5800000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a58@example.com', '{}', '{}', now(), now()),
  ('a5800000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b58@example.com', '{}', '{}', now(), now()),
  ('a5800000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c58@example.com', '{}', '{}', now(), now()),
  ('a5800000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd58@example.com', '{}', '{}', now(), now()),
  ('a5800000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p358@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true
  where id in ('a5800000-0000-0000-0000-00000000000c', 'a5800000-0000-0000-0000-00000000000d');

insert into public.people (id, account_id, full_name, photo_path) values
  ('b5800000-0000-0000-0000-00000000000c', 'a5800000-0000-0000-0000-00000000000c', 'Admin C', null),
  ('b5800000-0000-0000-0000-00000000000d', 'a5800000-0000-0000-0000-00000000000d', 'Admin D', null),
  ('b5800000-0000-0000-0000-000000000001', null, 'Photo P1',
   'b5800000-0000-0000-0000-000000000001/11111111-1111-4111-8111-111111111111.webp'),
  ('b5800000-0000-0000-0000-000000000002', null, 'Fake P2', null),
  ('b5800000-0000-0000-0000-000000000003', 'a5800000-0000-0000-0000-000000000003', 'Claimed P3', null),
  ('b5800000-0000-0000-0000-000000000004', null, 'Fine P4', null);

insert into public.profile_reports (person_id, reported_by, reason, note) values
  ('b5800000-0000-0000-0000-000000000001', 'a5800000-0000-0000-0000-00000000000a', 'inappropriate_photo', 'Rude'),
  ('b5800000-0000-0000-0000-000000000001', 'a5800000-0000-0000-0000-00000000000b', 'fake_or_impersonation', null),
  ('b5800000-0000-0000-0000-000000000002', 'a5800000-0000-0000-0000-00000000000a', 'fake_or_impersonation', null),
  ('b5800000-0000-0000-0000-000000000002', 'a5800000-0000-0000-0000-00000000000b', 'inappropriate_photo', null),
  ('b5800000-0000-0000-0000-000000000003', 'a5800000-0000-0000-0000-00000000000a', 'fake_or_impersonation', null),
  ('b5800000-0000-0000-0000-000000000004', 'a5800000-0000-0000-0000-00000000000a', 'other', 'Looks odd'),
  ('b5800000-0000-0000-0000-000000000004', 'a5800000-0000-0000-0000-00000000000b', 'other', null),
  ('b5800000-0000-0000-0000-00000000000d', 'a5800000-0000-0000-0000-00000000000a', 'other', null),
  ('b5800000-0000-0000-0000-00000000000c', 'a5800000-0000-0000-0000-00000000000a', 'other', null);
delete from public.audit_log where table_name = 'profile_reports';

-- ---------------------------------------------------------------- A: not an admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5800000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select throws_ok($$ select public.admin_dismiss_reports('b5800000-0000-0000-0000-000000000004', 'not a problem') $$,
  '42501', null, 'a player can''t dismiss reports');
reset role;

-- ---------------------------------------------------------------- C: admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5800000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);

-- dismiss
select throws_ok($$ select public.admin_dismiss_reports('b5800000-0000-0000-0000-000000000004', 'no') $$,
  '22023', null, 'dismissing needs a reason of 3+ characters');
select throws_ok($$ select public.admin_dismiss_reports('b5800000-0000-0000-0000-00000000000c', 'not a problem') $$,
  '42501', null, 'an admin can''t dismiss reports on their own profile');
select throws_ok($$ select public.admin_dismiss_reports('b5800000-0000-0000-0000-999999999999', 'not a problem') $$,
  'P0002', null, 'an unknown person is refused');
select is(public.admin_dismiss_reports('b5800000-0000-0000-0000-000000000004', '  Not a problem  '), 2,
  'dismiss closes every open report on the profile and returns how many');
select results_eq(
  $$ select distinct status::text, action_taken, resolved_by, resolved_at is not null
     from public.profile_reports where person_id = 'b5800000-0000-0000-0000-000000000004' $$,
  $$ values ('dismissed'::text, 'dismissed'::text, 'a5800000-0000-0000-0000-00000000000c'::uuid, true) $$,
  'the reports are dismissed, with who and when');
select throws_ok($$ select public.admin_dismiss_reports('b5800000-0000-0000-0000-000000000004', 'not a problem') $$,
  'P0002', null, 'a profile with no open report has nothing to dismiss');
select is(public.admin_dismiss_reports('b5800000-0000-0000-0000-00000000000d', 'Another admin, fine'), 1,
  'reports on another admin''s profile can be dismissed');
select throws_ok($$ select public.admin_remove_photo('b5800000-0000-0000-0000-00000000000d', 'testing') $$,
  '42501', null, 'but another admin still can''t be moderated otherwise');

-- remove photo: only the photo reports
select lives_ok($$ select public.admin_remove_photo('b5800000-0000-0000-0000-000000000001', 'Rude photo') $$,
  'remove photo works');
select results_eq(
  $$ select reason::text, status::text, action_taken from public.profile_reports
     where person_id = 'b5800000-0000-0000-0000-000000000001' order by reason $$,
  $$ values ('fake_or_impersonation'::text, 'open'::text, null::text),
            ('inappropriate_photo'::text, 'actioned'::text, 'photo_removed'::text) $$,
  'remove photo closes the photo report and leaves the others open');

-- delete: all of them
select lives_ok($$ select public.admin_delete_profile('b5800000-0000-0000-0000-000000000002', 'Fake profile') $$,
  'delete works');
select results_eq(
  $$ select distinct status::text, action_taken from public.profile_reports
     where person_id = 'b5800000-0000-0000-0000-000000000002' $$,
  $$ values ('actioned'::text, 'profile_deleted'::text) $$,
  'delete closes every open report as profile_deleted');
select is((select count(*)::int from public.profile_reports
  where person_id = 'b5800000-0000-0000-0000-000000000002'), 2,
  'reports on a deleted profile stay readable for admins');
select throws_ok($$ select public.admin_dismiss_reports('b5800000-0000-0000-0000-000000000002', 'not a problem') $$,
  'P0002', null, 'a deleted profile can''t be dismissed');

-- unlink: all of them
select lives_ok($$ select public.admin_unlink_and_block('b5800000-0000-0000-0000-000000000003', 'Wrong claim') $$,
  'unlink works');
select results_eq(
  $$ select status::text, action_taken, resolved_by from public.profile_reports
     where person_id = 'b5800000-0000-0000-0000-000000000003' $$,
  $$ values ('actioned'::text, 'unlinked'::text, 'a5800000-0000-0000-0000-00000000000c'::uuid) $$,
  'unlink closes every open report as unlinked');
reset role;

-- ---------------------------------------------------------------- A reports again
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a5800000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select lives_ok($$ select public.report_profile('b5800000-0000-0000-0000-000000000004', 'other', null) $$,
  'once his report is resolved, the same user can report the profile again');
select throws_ok($$ select public.report_profile('b5800000-0000-0000-0000-000000000002', 'other', null) $$,
  'P0002', null, 'a deleted profile can''t be reported');
select results_eq(
  $$ select status::text, action_taken from public.profile_reports
     where person_id = 'b5800000-0000-0000-0000-000000000003' $$,
  $$ values ('actioned'::text, 'unlinked'::text) $$,
  'the reporter can see his report was resolved');
reset role;

-- ---------------------------------------------------------------- audit
select is((select count(*)::int from public.audit_log where action = 'report.dismissed'), 3,
  'each dismissed report is logged');
select results_eq(
  $$ select distinct reason, actor from public.audit_log
     where action = 'report.dismissed'
       and row_id in (select id::text from public.profile_reports
                      where person_id = 'b5800000-0000-0000-0000-000000000004'
                        and status = 'dismissed') $$,
  $$ values ('Not a problem'::text, 'a5800000-0000-0000-0000-00000000000c'::uuid) $$,
  'with the admin and the trimmed reason');
select is((select count(*)::int from public.audit_log where action = 'report.actioned'), 4,
  'each actioned report is logged (1 photo, 2 deleted, 1 unlinked)');
select results_eq(
  $$ select after ->> 'action_taken', reason from public.audit_log
     where action = 'report.actioned' and row_id = (
       select id::text from public.profile_reports
       where person_id = 'b5800000-0000-0000-0000-000000000003') $$,
  $$ values ('unlinked'::text, 'Wrong claim'::text) $$,
  'the log says what was done and why');

select * from finish();
rollback;
