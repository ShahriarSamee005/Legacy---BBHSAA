-- Standings sample cleanup (plan.md step 4.3; LOCAL Supabase only).
-- Removes everything standings-sample-setup.sql made (ids starting 43000000-): the played
-- matches with their sheets, events, full-time entries and awards, the tournament, the five
-- teams, their players (and ratings), the owner and the sample admin login.
--
-- A played tournament can't be deleted through the app (step 3.3 rules), so this switches the
-- tables' own triggers off for the length of the transaction (the table owner may; foreign keys
-- stay on) and back on before it commits, like gate-3-cleanup.sql. The audit log keeps its
-- history (its actor becomes empty when the sample admin goes).

begin;

do $$
declare
  t text;
  tables text[] := array[
    'match_events', 'match_lineups', 'match_player_stats', 'match_awards', 'match_team_sheets',
    'matches', 'tournament_awards', 'group_teams', 'groups', 'tournament_teams', 'stages',
    'tournaments', 'invites', 'team_members', 'teams', 'claims', 'football_profiles',
    'football_ratings', 'people'
  ];
begin
  foreach t in array tables loop
    execute format('alter table public.%I disable trigger user', t);
  end loop;

  delete from public.match_events where match_id::text like '43000000-%';
  delete from public.match_awards where match_id::text like '43000000-%';
  delete from public.match_player_stats where match_id::text like '43000000-%';
  delete from public.match_lineups where match_id::text like '43000000-%';
  delete from public.match_team_sheets where match_id::text like '43000000-%';
  update public.matches set next_match_id = null, next_match_side = null
    where tournament_id = '43000000-0000-4000-8000-0000000000d1';
  delete from public.matches where tournament_id = '43000000-0000-4000-8000-0000000000d1';
  delete from public.tournament_awards where tournament_id = '43000000-0000-4000-8000-0000000000d1';
  delete from public.group_teams where group_id::text like '43000000-%';
  delete from public.groups where id::text like '43000000-%';
  delete from public.tournament_teams where tournament_id = '43000000-0000-4000-8000-0000000000d1';
  delete from public.stages where tournament_id = '43000000-0000-4000-8000-0000000000d1';
  delete from public.tournaments where id = '43000000-0000-4000-8000-0000000000d1';
  delete from public.invites where team_id::text like '43000000-%';
  update public.teams set captain_person_id = null where id::text like '43000000-%';
  delete from public.team_members where team_id::text like '43000000-%';
  delete from public.teams where id::text like '43000000-%';
  delete from public.claims where person_id::text like '43000000-%';
  delete from public.football_ratings where person_id::text like '43000000-%';
  delete from public.football_profiles where person_id::text like '43000000-%';
  delete from public.people where id::text like '43000000-%';

  foreach t in array tables loop
    execute format('alter table public.%I enable trigger user', t);
  end loop;
end;
$$;

-- the sample admin (its accounts row and operation keys go with it)
delete from auth.users where id = '43000000-0000-4000-8000-0000000000e0';

commit;

-- Check: all zero
select
  (select count(*) from public.tournaments where id::text like '43000000-%') as tournaments,
  (select count(*) from public.teams where id::text like '43000000-%') as teams,
  (select count(*) from public.people where id::text like '43000000-%') as people,
  (select count(*) from auth.users where id = '43000000-0000-4000-8000-0000000000e0') as admins;
