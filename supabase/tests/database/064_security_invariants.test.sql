-- Security invariants (plan.md 5.6; schema.md 1, 7, 8; teckstack.md 5.6): the step 5.6 audit as a
-- test, so a later migration can't quietly open a hole. If one of these fails, either fix the
-- migration or, when the change is meant, update schema.md 7 / 8 and this list together.
begin;
select plan(10);

select is(
  (select array_agg(c.relname::text order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  null, 'every public table has row-level security');

select is(
  (select array_agg(distinct table_name::text order by table_name::text) from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'anon' and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')),
  null, 'visitors can''t write any table');

select is(
  (select array_agg(distinct table_name::text order by table_name::text) from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'authenticated' and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')),
  array['group_teams', 'groups', 'stages', 'tournament_awards', 'tournament_teams', 'tournaments'],
  'signed-in users write directly only to the admin tournament tables (schema.md 7)');

select is(
  (select array_agg(column_name::text) from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'rating_config' and grantee = 'authenticated' and privilege_type = 'UPDATE'),
  array['weights'], 'rating_config: only weights can be updated (by admins, RLS)');

select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  null, 'every security definer function pins its search_path');

select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')),
  array['app_timezone', 'can_manage_team', 'current_football_team', 'group_standings', 'group_visible',
        'is_active', 'is_admin', 'is_team_captain', 'is_team_owner', 'match_visible', 'my_person_id',
        'stage_visible', 'tournament_visible'],
  'visitors can run only the read-only helpers');

select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'EXECUTE')),
  null, 'visitors can''t run any private function');

select is(
  (select array_agg(c.relname::text order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'v' and not coalesce(c.reloptions::text like '%security_invoker=true%', false)),
  null, 'every view runs with the reader''s permissions (security_invoker)');

select results_eq(
  $$ select id::text, public, file_size_limit, coalesce(array_length(allowed_mime_types, 1), 0) > 0
     from storage.buckets order by id $$,
  $$ values ('avatars'::text, true, 10485760::bigint, true), ('generated-cards', true, 10485760, true),
            ('team-jerseys', true, 10485760, true), ('team-logos', true, 10485760, true),
            ('team-sheets', false, 10485760, true), ('tournament-media', true, 10485760, true) $$,
  'buckets: only team-sheets is private, all capped at 10 MB with a type list (schema.md 8)');

select is(
  (select array_agg(policyname::text order by policyname) from pg_policies
   where schemaname = 'storage' and tablename = 'objects' and cmd = 'INSERT'
     and (with_check like '%avatars%' or with_check like '%team-logos%')
     and with_check not like '%under_upload_limit%'),
  null, 'the avatar and team media upload policies keep the rate limit');

select * from finish();
rollback;
