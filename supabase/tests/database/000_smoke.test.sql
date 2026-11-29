-- Smoke test: proves pgTAP runs against the local database (step 1.1).
-- Real tests arrive with each migration (plan.md "Database first").
begin;
select plan(2);

select has_schema('public', 'public schema exists');
select has_schema('auth', 'Supabase auth schema exists');

select * from finish();
rollback;
