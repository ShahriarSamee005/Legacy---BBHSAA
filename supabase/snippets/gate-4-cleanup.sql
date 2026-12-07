-- Gate 4 cleanup (plan.md "Gate 4"; run sheet: docs/gate-4.md).
-- Removes the three free agents gate-4-setup.sql made (ids starting 6a7e4000-). The Gate 3
-- tournament is removed separately, with gate-3-cleanup.sql.
--
-- Storage isn't reachable from SQL: afterwards delete their generated-cards/<person id>/ folders
-- in the dashboard (Storage → generated-cards), if their cards were shared or previewed.

begin;

delete from public.football_ratings where person_id::text like '6a7e4000-%';
delete from public.football_profiles where person_id::text like '6a7e4000-%';
delete from public.people where id::text like '6a7e4000-%';

commit;

-- Check: zero
select count(*) as people from public.people where id::text like '6a7e4000-%';
