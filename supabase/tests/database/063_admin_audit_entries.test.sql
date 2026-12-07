-- admin_audit_entries (schema.md 6; step 5.4): admins only; newest first with the actor's name;
-- the match, person and actor filters; paging with before_id and the page size.
begin;
select plan(11);

-- ---------------------------------------------------------------- setup (as postgres)
-- A: admin (person "Admin A") · P: player (person "Player P") · M: a match id · T: a team id
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a6300000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a63@example.com', '{"full_name": "Login A"}', '{}', now(), now()),
  ('a6300000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p63@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a6300000-0000-0000-0000-00000000000a';
insert into public.people (id, account_id, full_name) values
  ('b6300000-0000-0000-0000-00000000000a', 'a6300000-0000-0000-0000-00000000000a', 'Admin A'),
  ('b6300000-0000-0000-0000-000000000001', 'a6300000-0000-0000-0000-000000000001', 'Player P');
delete from public.audit_log;

insert into public.audit_log (actor, action, table_name, row_id, before, after, reason) values
  -- 1: the match's status
  ('a6300000-0000-0000-0000-00000000000a', 'match.live', 'matches', 'd6300000-0000-0000-0000-000000000001', null, '{"status": "live"}', null),
  -- 2: a team sheet of the match
  ('a6300000-0000-0000-0000-00000000000a', 'lineup.save', 'match_lineups', 'd6300000-0000-0000-0000-000000000001/c6300000-0000-0000-0000-000000000001', null,
   '{"players": [{"person_id": "b6300000-0000-0000-0000-000000000001"}]}', null),
  -- 3: P's goal in the match
  ('a6300000-0000-0000-0000-00000000000a', 'event.create', 'match_events', 'e6300000-0000-0000-0000-000000000001', null,
   '{"match_id": "d6300000-0000-0000-0000-000000000001", "person_id": "b6300000-0000-0000-0000-000000000001", "type": "goal"}', null),
  -- 4: another match
  ('a6300000-0000-0000-0000-00000000000a', 'match.live', 'matches', 'd6300000-0000-0000-0000-000000000002', null, '{"status": "live"}', null),
  -- 5: P's profile edited
  ('a6300000-0000-0000-0000-00000000000a', 'person.update', 'people', 'b6300000-0000-0000-0000-000000000001', '{"full_name": "P"}', '{"full_name": "Player P"}', 'Spelling'),
  -- 6: P's account blocked
  ('a6300000-0000-0000-0000-00000000000a', 'account.block', 'accounts', 'a6300000-0000-0000-0000-000000000001', '{"status": "active"}', '{"status": "blocked"}', 'Spam'),
  -- 7: written by P himself (a report)
  ('a6300000-0000-0000-0000-000000000001', 'report.open', 'profile_reports', 'f6300000-0000-0000-0000-000000000001', null,
   '{"person_id": "b6300000-0000-0000-0000-00000000000a", "reason": "other"}', null),
  -- 8: a system write (no actor)
  (null, 'rating_config.update', 'rating_config', 'football', '{}', '{}', null);

-- ---------------------------------------------------------------- P: not an admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6300000-0000-0000-0000-000000000001", "role": "authenticated"}', true);
select throws_ok($$ select * from public.admin_audit_entries() $$, '42501', null, 'a player can''t read the log');
reset role;

-- ---------------------------------------------------------------- A: admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6300000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);

select is((select array_agg(action order by id desc) from public.admin_audit_entries()),
  (select array_agg(action order by id desc) from public.audit_log), 'every entry, newest first');
select results_eq(
  $$ select actor_name, actor_email from public.admin_audit_entries() where action = 'person.update' $$,
  $$ values ('Admin A'::text, 'a63@example.com'::text) $$,
  'the actor is named by his football ID, with his email');
select is((select actor_name from public.admin_audit_entries() where action = 'rating_config.update'), null,
  'a system write has no actor');

select is((select array_agg(action order by id) from public.admin_audit_entries(p_match_id => 'd6300000-0000-0000-0000-000000000001')),
  array['match.live', 'lineup.save', 'event.create'], 'the match filter: its status, its team sheets and its events');
select is((select array_agg(action order by id) from public.admin_audit_entries(p_person_id => 'b6300000-0000-0000-0000-000000000001')),
  array['lineup.save', 'event.create', 'person.update', 'account.block', 'report.open'],
  'the person filter: sheets, events, his profile, his login, and what he wrote');
select is((select array_agg(action order by id) from public.admin_audit_entries(p_actor_id => 'a6300000-0000-0000-0000-000000000001')),
  array['report.open'], 'the actor filter');
select is((select count(*)::int from public.admin_audit_entries(
    p_match_id => 'd6300000-0000-0000-0000-000000000001', p_person_id => 'b6300000-0000-0000-0000-000000000001')),
  2, 'filters combine (the match''s entries that name him)');

select is((select count(*)::int from public.admin_audit_entries(p_page_size => 3)), 3, 'the page size limits the rows');
select is((select count(*)::int from public.admin_audit_entries(p_page_size => 1000)), 8, 'and is capped at 100');
select is((select array_agg(action order by id desc) from public.admin_audit_entries(
    p_before_id => (select min(id) + 2 from public.audit_log))),
  array['lineup.save', 'match.live'], 'before_id pages back to older entries');
reset role;

select * from finish();
rollback;
