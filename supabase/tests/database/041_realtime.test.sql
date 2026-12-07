-- Realtime publication (schema.md 9; step 3.6): the public match tables are published, and
-- nothing private is.
begin;
select plan(4);

select ok(
  exists (select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'matches'),
  'matches is in the realtime publication'
);
select ok(
  exists (select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'match_events'),
  'match_events is in the realtime publication'
);
select is(
  (select array_agg(tablename::text order by tablename) from pg_publication_tables
   where pubname = 'supabase_realtime' and schemaname = 'public'),
  array['match_events', 'matches'],
  'only the public match tables are published (no sheets, accounts, people_private or operation keys)'
);
-- Realtime applies the subscriber's RLS: a visitor can't read a draft's matches (033 covers the
-- policies; this checks the published table keeps them on)
select ok(
  (select relrowsecurity from pg_class where oid = 'public.matches'::regclass)
  and (select relrowsecurity from pg_class where oid = 'public.match_events'::regclass),
  'RLS stays on for the published tables'
);

select * from finish();
rollback;
