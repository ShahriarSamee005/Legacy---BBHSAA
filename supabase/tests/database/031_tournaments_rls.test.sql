-- Tournament RLS (schema.md 7): published tournaments and their stages, groups and entries are
-- public; drafts are for admins only; admins are the only writers, and a blocked admin is not one.
begin;
select plan(30);

-- ---------------------------------------------------------------- setup (as postgres)
-- X: admin · P: plain player · B: blocked admin · K: owner of T1, T2 (active), T3 (pending)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a3100000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x31@example.com', '{}', '{}', now(), now()),
  ('a3100000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p31@example.com', '{}', '{}', now(), now()),
  ('a3100000-0000-0000-0000-0000000000f0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b31@example.com', '{}', '{}', now(), now()),
  ('a3100000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k31@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id in ('a3100000-0000-0000-0000-0000000000e0', 'a3100000-0000-0000-0000-0000000000f0');
update public.accounts set status = 'blocked', blocked_reason = 'test' where id = 'a3100000-0000-0000-0000-0000000000f0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b3100000-0000-0000-0000-0000000000e0', 'a3100000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b3100000-0000-0000-0000-0000000000b0', 'a3100000-0000-0000-0000-0000000000b0', 'Player P', 2012),
  ('b3100000-0000-0000-0000-0000000000f0', 'a3100000-0000-0000-0000-0000000000f0', 'Blocked B', 2011),
  ('b3100000-0000-0000-0000-000000000020', 'a3100000-0000-0000-0000-000000000020', 'Owner K', 2001);
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c3100000-0000-0000-0000-000000000001', 'Test FC', 'TFC', 'active', 'b3100000-0000-0000-0000-000000000020'),
  ('c3100000-0000-0000-0000-000000000002', 'Old Boys FC', 'OBFC', 'active', 'b3100000-0000-0000-0000-000000000020'),
  ('c3100000-0000-0000-0000-000000000003', 'Pending FC', 'PFC', 'pending', 'b3100000-0000-0000-0000-000000000020');
-- U: upcoming (published) · D: draft. Each has T1, one league stage, one group with T1.
-- U also has T2 entered but not grouped (the group_teams rule trigger runs before RLS).
insert into public.tournaments (id, name, slug, season_year, status) values
  ('e3100000-0000-0000-0000-000000000001', 'Published Cup', 'published-cup', 2026, 'upcoming'),
  ('e3100000-0000-0000-0000-000000000002', 'Secret Draft', 'secret-draft', 2026, 'draft');
insert into public.tournament_teams (tournament_id, team_id) values
  ('e3100000-0000-0000-0000-000000000001', 'c3100000-0000-0000-0000-000000000001'),
  ('e3100000-0000-0000-0000-000000000001', 'c3100000-0000-0000-0000-000000000002'),
  ('e3100000-0000-0000-0000-000000000002', 'c3100000-0000-0000-0000-000000000001');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f3100000-0000-0000-0000-000000000001', 'e3100000-0000-0000-0000-000000000001', 'League', 'league', 1),
  ('f3100000-0000-0000-0000-000000000002', 'e3100000-0000-0000-0000-000000000002', 'League', 'league', 1);
insert into public.groups (id, stage_id, name) values
  ('f3100000-0000-0000-0000-00000000000a', 'f3100000-0000-0000-0000-000000000001', 'Group A'),
  ('f3100000-0000-0000-0000-00000000000b', 'f3100000-0000-0000-0000-000000000002', 'Group A');
insert into public.group_teams (group_id, team_id) values
  ('f3100000-0000-0000-0000-00000000000a', 'c3100000-0000-0000-0000-000000000001'),
  ('f3100000-0000-0000-0000-00000000000b', 'c3100000-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------- visitor (anon)
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select results_eq(
  $$ select slug from public.tournaments where id::text like 'e3100000-%' $$,
  $$ values ('published-cup'::text) $$,
  'visitors see published tournaments, not drafts');
select is((select count(*)::int from public.tournament_teams where tournament_id::text like 'e3100000-%'), 2, 'visitors see the published tournament''s entries only');
select is((select count(*)::int from public.stages where id::text like 'f3100000-%'), 1, 'visitors see the published tournament''s stages only');
select is((select count(*)::int from public.groups where id::text like 'f3100000-%'), 1, 'visitors see the published tournament''s groups only');
select is((select count(*)::int from public.group_teams where group_id::text like 'f3100000-%'), 1, 'visitors see the published tournament''s group teams only');
select is(public.tournament_visible('e3100000-0000-0000-0000-000000000002'), false, 'the draft is not visible to a visitor');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year) values ('Visitor Cup', 'visitor-cup', 2026) $$,
  '42501', null, 'visitors can''t create tournaments');
select throws_ok(
  $$ insert into public.stages (tournament_id, name, type, order_no) values ('e3100000-0000-0000-0000-000000000001', 'Hack', 'league', 9) $$,
  '42501', null, 'visitors can''t add stages');
reset role;

-- ---------------------------------------------------------------- P: plain player
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3100000-0000-0000-0000-0000000000b0", "role": "authenticated"}', true);
select results_eq(
  $$ select slug from public.tournaments where id::text like 'e3100000-%' $$,
  $$ values ('published-cup'::text) $$,
  'a player sees published tournaments, not drafts');
select is((select count(*)::int from public.stages where id::text like 'f3100000-%'), 1, 'a player sees the published tournament''s stages only');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year) values ('Player Cup', 'player-cup', 2026) $$,
  '42501', null, 'a player can''t create a tournament');
select throws_ok(
  $$ insert into public.tournament_teams (tournament_id, team_id) values ('e3100000-0000-0000-0000-000000000001', 'c3100000-0000-0000-0000-000000000002') $$,
  '42501', null, 'a player can''t enter a team');
select throws_ok(
  $$ insert into public.groups (stage_id, name) values ('f3100000-0000-0000-0000-000000000001', 'Group B') $$,
  '42501', null, 'a player can''t add a group');
select throws_ok(
  $$ insert into public.group_teams (group_id, team_id) values ('f3100000-0000-0000-0000-00000000000a', 'c3100000-0000-0000-0000-000000000002') $$,
  '42501', null, 'a player can''t place a team in a group');
-- updates and deletes of rows he can read just hit nothing (RLS hides them from the write)
update public.tournaments set name = 'Hacked Cup' where id = 'e3100000-0000-0000-0000-000000000001';
delete from public.stages where id = 'f3100000-0000-0000-0000-000000000001';
delete from public.tournaments where id = 'e3100000-0000-0000-0000-000000000001';
reset role;
select is((select name from public.tournaments where id = 'e3100000-0000-0000-0000-000000000001'), 'Published Cup', 'a player''s update changes nothing');
select is((select count(*)::int from public.stages where id = 'f3100000-0000-0000-0000-000000000001'), 1, 'a player''s delete removes nothing');
select is((select count(*)::int from public.tournaments where id = 'e3100000-0000-0000-0000-000000000001'), 1, 'not even the tournament');

-- ---------------------------------------------------------------- B: blocked admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3100000-0000-0000-0000-0000000000f0", "role": "authenticated"}', true);
select is((select count(*)::int from public.tournaments where id::text like 'e3100000-%'), 1, 'a blocked admin sees no drafts');
select throws_ok(
  $$ insert into public.tournaments (name, slug, season_year) values ('Blocked Cup', 'blocked-cup', 2026) $$,
  '42501', null, 'a blocked admin can''t create a tournament');
update public.tournaments set status = 'completed' where id = 'e3100000-0000-0000-0000-000000000001';
reset role;
select is((select status::text from public.tournaments where id = 'e3100000-0000-0000-0000-000000000001'), 'upcoming', 'a blocked admin''s update changes nothing');

-- ---------------------------------------------------------------- X: admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a3100000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select is((select count(*)::int from public.tournaments where id::text like 'e3100000-%'), 2, 'an admin sees drafts too');
select is((select count(*)::int from public.group_teams where group_id::text like 'f3100000-%'), 2, 'including their group teams');
select lives_ok(
  $$ insert into public.tournaments (id, name, slug, season_year) values ('e3100000-0000-0000-0000-000000000003', 'Admin Cup', 'admin-cup', 2026) $$,
  'an admin creates a tournament');
select is((select created_by from public.tournaments where id = 'e3100000-0000-0000-0000-000000000003'),
  'a3100000-0000-0000-0000-0000000000e0', 'created_by defaults to the admin');
select lives_ok(
  $$ update public.tournaments set start_date = '2026-12-20' where id = 'e3100000-0000-0000-0000-000000000003' $$,
  'an admin edits it (publishing has its own rules since 3.3, pgTAP 039)');
select lives_ok(
  $$ insert into public.tournament_teams (tournament_id, team_id) values ('e3100000-0000-0000-0000-000000000003', 'c3100000-0000-0000-0000-000000000002') $$,
  'an admin enters a team');
select throws_ok(
  $$ insert into public.tournament_teams (tournament_id, team_id) values ('e3100000-0000-0000-0000-000000000003', 'c3100000-0000-0000-0000-000000000003') $$,
  '23514', null, 'but not a pending team: the data rules bind admins too');
select lives_ok(
  $$ insert into public.stages (id, tournament_id, name, type, order_no) values ('f3100000-0000-0000-0000-000000000003', 'e3100000-0000-0000-0000-000000000003', 'Final', 'knockout', 1) $$,
  'an admin adds a stage');
select lives_ok(
  $$ delete from public.stages where id = 'f3100000-0000-0000-0000-000000000003' $$,
  'and deletes it');
select lives_ok(
  $$ delete from public.tournaments where id = 'e3100000-0000-0000-0000-000000000003' $$,
  'an admin deletes a tournament');
reset role;

select * from finish();
rollback;
