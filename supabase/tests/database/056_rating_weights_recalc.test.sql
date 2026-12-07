-- Step 4.6: saving new rating weights recalculates every rating (schema.md 4.6): ratings follow
-- the new weights, card_version moves only for players whose rating changed, the change is
-- audited, an unchanged save does nothing, and a non-admin still can't change the weights.
--   One finished match, Home 1-0 Away (Home Forward scores). Points: Home Forward 2 + goal 4 = 6;
--   Home Keeper 2 + clean sheet 4 = 6; Away Back and Away Mid 2. With min_apps 1:
--   rating = round(50 + 4 × points / (1 + 5)): 54, 54, 51, 51. A forward's goal at 10: 12 → 58.
begin;
select plan(11);

-- ---------------------------------------------------------------- setup (as postgres)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a5600000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x56@example.com', '{}', '{}', now(), now()),
  ('a5600000-0000-0000-0000-000000000099', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k56@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true where id = 'a5600000-0000-0000-0000-0000000000e0';
insert into public.people (id, account_id, full_name, batch_year) values
  ('b5600000-0000-0000-0000-0000000000e0', 'a5600000-0000-0000-0000-0000000000e0', 'Admin X', 2000),
  ('b5600000-0000-0000-0000-000000000099', 'a5600000-0000-0000-0000-000000000099', 'Player K', 2001),
  ('b5600000-0000-0000-0000-000000000011', null, 'Home Keeper', 2005),
  ('b5600000-0000-0000-0000-000000000012', null, 'Home Forward', 2006),
  ('b5600000-0000-0000-0000-000000000021', null, 'Away Back', 2005),
  ('b5600000-0000-0000-0000-000000000022', null, 'Away Mid', 2006);
insert into public.football_profiles (person_id, position) values
  ('b5600000-0000-0000-0000-0000000000e0', 'MID'), ('b5600000-0000-0000-0000-000000000099', 'MID'),
  ('b5600000-0000-0000-0000-000000000011', 'GK'), ('b5600000-0000-0000-0000-000000000012', 'FWD'),
  ('b5600000-0000-0000-0000-000000000021', 'DEF'), ('b5600000-0000-0000-0000-000000000022', 'MID');
insert into public.teams (id, name, short_name, status, owner_person_id) values
  ('c5600000-0000-0000-0000-000000000001', 'Home FC', 'HFC', 'active', 'b5600000-0000-0000-0000-0000000000e0'),
  ('c5600000-0000-0000-0000-000000000002', 'Away FC', 'AFC', 'active', 'b5600000-0000-0000-0000-0000000000e0');
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c5600000-0000-0000-0000-000000000001', 'b5600000-0000-0000-0000-000000000011', 1),
  ('c5600000-0000-0000-0000-000000000001', 'b5600000-0000-0000-0000-000000000012', 9),
  ('c5600000-0000-0000-0000-000000000002', 'b5600000-0000-0000-0000-000000000021', 4),
  ('c5600000-0000-0000-0000-000000000002', 'b5600000-0000-0000-0000-000000000022', 8);
insert into public.tournaments (id, name, slug, season_year, status, players_on_field, squad_size) values
  ('e5600000-0000-0000-0000-000000000001', 'Weights Cup', 'weights-cup-56', 2026, 'upcoming', 2, 2);
insert into public.tournament_teams (tournament_id, team_id) values
  ('e5600000-0000-0000-0000-000000000001', 'c5600000-0000-0000-0000-000000000001'),
  ('e5600000-0000-0000-0000-000000000001', 'c5600000-0000-0000-0000-000000000002');
insert into public.stages (id, tournament_id, name, type, order_no) values
  ('f5600000-0000-0000-0000-000000000001', 'e5600000-0000-0000-0000-000000000001', 'League', 'league', 1);
insert into public.groups (id, stage_id, name) values
  ('f5600000-0000-0000-0000-00000000000a', 'f5600000-0000-0000-0000-000000000001', 'Table');
insert into public.group_teams (group_id, team_id) values
  ('f5600000-0000-0000-0000-00000000000a', 'c5600000-0000-0000-0000-000000000001'),
  ('f5600000-0000-0000-0000-00000000000a', 'c5600000-0000-0000-0000-000000000002');
insert into public.matches (id, tournament_id, stage_id, group_id, round_label, home_team_id, away_team_id) values
  ('d5600000-0000-0000-0000-000000000001', 'e5600000-0000-0000-0000-000000000001', 'f5600000-0000-0000-0000-000000000001',
   'f5600000-0000-0000-0000-00000000000a', 'Matchday 1', 'c5600000-0000-0000-0000-000000000001', 'c5600000-0000-0000-0000-000000000002');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5600000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok($$
  select public.save_team_sheet('d5600000-0000-0000-0000-000000000001', 'c5600000-0000-0000-0000-000000000001', array[1, 9]);
  select public.save_team_sheet('d5600000-0000-0000-0000-000000000001', 'c5600000-0000-0000-0000-000000000002', array[4, 8]);
  select public.start_match('d5600000-0000-0000-0000-000000000001');
  select public.record_event('d5600000-0000-0000-0000-000000000001', 'c5600000-0000-0000-0000-000000000001', 'goal', 'b5600000-0000-0000-0000-000000000012');
  select public.finish_match('d5600000-0000-0000-0000-000000000001');
  $$, 'one match is played and confirmed');
reset role;

create temp table v0 as
select person_id, card_version from public.football_profiles where person_id::text like 'b5600000-%';
create function pg_temp.bumps(p_person uuid) returns integer language sql as $$
  select fp.card_version - v0.card_version from public.football_profiles fp join v0 using (person_id) where fp.person_id = p_person
$$;
create function pg_temp.reset_baseline() returns void language sql as $$
  update v0 set card_version = fp.card_version from public.football_profiles fp where fp.person_id = v0.person_id
$$;
grant all on v0 to authenticated;

select is((select count(*)::int from public.football_ratings where person_id::text like 'b5600000-%' and rating is null), 4,
  'after one match every card says NEW');

-- ---------------------------------------------------------------- the admin lowers min_apps to 1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5600000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
update public.rating_config set weights = jsonb_set(weights, '{min_apps}', '1') where sport = 'football';
reset role;
select results_eq(
  $$ select person_id, rating from public.football_ratings where person_id::text like 'b5600000-%' order by person_id $$,
  $$ values
     ('b5600000-0000-0000-0000-000000000011'::uuid, 54::smallint), ('b5600000-0000-0000-0000-000000000012'::uuid, 54::smallint),
     ('b5600000-0000-0000-0000-000000000021'::uuid, 51::smallint), ('b5600000-0000-0000-0000-000000000022'::uuid, 51::smallint) $$,
  'saving the weights recalculates every rating');
select results_eq(
  $$ select person_id, pg_temp.bumps(person_id) from v0 order by person_id $$,
  $$ values
     ('b5600000-0000-0000-0000-000000000011'::uuid, 1), ('b5600000-0000-0000-0000-000000000012'::uuid, 1),
     ('b5600000-0000-0000-0000-000000000021'::uuid, 1), ('b5600000-0000-0000-0000-000000000022'::uuid, 1),
     ('b5600000-0000-0000-0000-000000000099'::uuid, 0), ('b5600000-0000-0000-0000-0000000000e0'::uuid, 0) $$,
  'every card whose rating changed (NEW → a number) moves on; players without a rating don''t');
select results_eq(
  $$ select actor, row_id, (before ->> 'min_apps')::int, ("after" ->> 'min_apps')::int from public.audit_log
     where action = 'rating_config.update' order by id desc limit 1 $$,
  $$ values ('a5600000-0000-0000-0000-0000000000e0'::uuid, 'football'::text, 3, 1) $$,
  'the change is audited with the old and new weights and who made it');

-- ---------------------------------------------------------------- only the forward's goal changes
select pg_temp.reset_baseline();
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5600000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
update public.rating_config set weights = jsonb_set(weights, '{goal,FWD}', '10') where sport = 'football';
reset role;
select is((select rating from public.football_ratings where person_id = 'b5600000-0000-0000-0000-000000000012'), 58::smallint,
  'a forward''s goal worth 10: the scorer goes to 58');
select results_eq(
  $$ select person_id, pg_temp.bumps(person_id) from v0
     where person_id in ('b5600000-0000-0000-0000-000000000011', 'b5600000-0000-0000-0000-000000000012',
                         'b5600000-0000-0000-0000-000000000021', 'b5600000-0000-0000-0000-000000000022')
     order by person_id $$,
  $$ values
     ('b5600000-0000-0000-0000-000000000011'::uuid, 0), ('b5600000-0000-0000-0000-000000000012'::uuid, 1),
     ('b5600000-0000-0000-0000-000000000021'::uuid, 0), ('b5600000-0000-0000-0000-000000000022'::uuid, 0) $$,
  'only his card moves on: the others'' ratings didn''t change');

-- ---------------------------------------------------------------- an unchanged save does nothing
select pg_temp.reset_baseline();
create temp table audits as select count(*)::int as n from public.audit_log where action = 'rating_config.update';
grant all on audits to authenticated;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5600000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
update public.rating_config set weights = weights where sport = 'football';
reset role;
select is((select sum(pg_temp.bumps(person_id))::int from v0), 0, 'saving the same weights moves no card');
select is((select count(*)::int from public.audit_log where action = 'rating_config.update'), (select n from audits),
  'and writes no audit entry');

-- ---------------------------------------------------------------- a player can't change the weights
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a5600000-0000-0000-0000-000000000099", "role": "authenticated"}', true);
update public.rating_config set weights = jsonb_set(weights, '{goal,FWD}', '20') where sport = 'football';
reset role;
select is((select (weights -> 'goal' ->> 'FWD')::int from public.rating_config where sport = 'football'), 10,
  'a player''s update changes nothing (RLS)');
select is((select rating from public.football_ratings where person_id = 'b5600000-0000-0000-0000-000000000012'), 58::smallint,
  'and no rating moves');

select * from finish();
rollback;
