-- Gate 3 cleanup (plan.md "Gate 3"; run sheet: docs/gate-3.md).
-- Removes everything gate-3-setup.sql made (ids starting 6a7e3000-) and whatever the run added
-- to it: the matches' sheets, events, full-time entries and awards, and players quick-added to
-- the Gate teams (unclaimed profiles that belong to no other team).
--
-- Run it in the same SQL editor as the setup. A played tournament can't be deleted through the
-- app (step 3.3 rules), so this switches the tables' own triggers off for the length of the
-- transaction (the table owner may; foreign keys stay on) and back on before it commits. The audit
-- log keeps its history of the run.
--
-- Storage isn't reachable from SQL: afterwards delete the folders team-sheets/<match id>/ of the
-- five Gate matches (6a7e3000-0000-4000-8000-0000000000a1 … a5) in the dashboard, if sheet photos
-- were attached.

begin;

create temporary table gate_people on commit drop as
  select id from public.people where id::text like '6a7e3000-%'
  union
  -- quick-added during the run: unclaimed, and on no team but a Gate team
  select m.person_id from public.team_members m
  join public.people p on p.id = m.person_id
  where m.team_id::text like '6a7e3000-%' and p.account_id is null
    and not exists (
      select 1 from public.team_members o
      where o.person_id = m.person_id and o.team_id::text not like '6a7e3000-%'
    );

do $$
declare
  t text;
begin
  foreach t in array array[
    'match_events', 'match_lineups', 'match_player_stats', 'match_awards', 'match_team_sheets',
    'matches', 'tournament_awards', 'group_teams', 'groups', 'tournament_teams', 'stages',
    'tournaments', 'invites', 'team_members', 'teams', 'claims', 'football_profiles', 'people'
  ] loop
    execute format('alter table public.%I disable trigger user', t);
  end loop;

  delete from public.match_events where match_id::text like '6a7e3000-%';
  delete from public.match_awards where match_id::text like '6a7e3000-%';
  delete from public.match_player_stats where match_id::text like '6a7e3000-%';
  delete from public.match_lineups where match_id::text like '6a7e3000-%';
  delete from public.match_team_sheets where match_id::text like '6a7e3000-%';
  update public.matches set next_match_id = null, next_match_side = null
    where tournament_id = '6a7e3000-0000-4000-8000-0000000000d1';
  delete from public.matches where tournament_id = '6a7e3000-0000-4000-8000-0000000000d1';
  delete from public.tournament_awards where tournament_id = '6a7e3000-0000-4000-8000-0000000000d1';
  delete from public.group_teams where group_id::text like '6a7e3000-%';
  delete from public.groups where id::text like '6a7e3000-%';
  delete from public.tournament_teams where tournament_id = '6a7e3000-0000-4000-8000-0000000000d1';
  delete from public.stages where tournament_id = '6a7e3000-0000-4000-8000-0000000000d1';
  delete from public.tournaments where id = '6a7e3000-0000-4000-8000-0000000000d1';
  delete from public.invites where team_id::text like '6a7e3000-%';
  update public.teams set captain_person_id = null where id::text like '6a7e3000-%';
  delete from public.team_members where team_id::text like '6a7e3000-%';
  delete from public.teams where id::text like '6a7e3000-%';
  delete from public.claims where person_id in (select id from gate_people);
  delete from public.football_profiles where person_id in (select id from gate_people);
  delete from public.people where id in (select id from gate_people);

  foreach t in array array[
    'match_events', 'match_lineups', 'match_player_stats', 'match_awards', 'match_team_sheets',
    'matches', 'tournament_awards', 'group_teams', 'groups', 'tournament_teams', 'stages',
    'tournaments', 'invites', 'team_members', 'teams', 'claims', 'football_profiles', 'people'
  ] loop
    execute format('alter table public.%I enable trigger user', t);
  end loop;
end;
$$;

commit;

-- Check: all zero
select
  (select count(*) from public.tournaments where id::text like '6a7e3000-%') as tournaments,
  (select count(*) from public.teams where id::text like '6a7e3000-%') as teams,
  (select count(*) from public.people where id::text like '6a7e3000-%') as people;
