-- Gate 4 setup (plan.md "Gate 4"; run sheet: docs/gate-4.md).
-- Gate 4 reuses the Gate 3 tournament (gate-3-setup.sql, already played). This adds only what
-- that tournament doesn't have, for the card line "long names, NEW, no photo and free agent all
-- look right": three free agents with long names, no photo and no match (so their cards show NEW).
-- One name for each long-name rule (design.md 8.8): shrink, first + last, ellipsis.
--
-- Run it once in the SQL editor:
--   - local:  Supabase Studio http://127.0.0.1:54323 → SQL editor
--   - cloud:  Supabase dashboard → the Legacy project → SQL editor (for the real run)
-- It needs no accounts: they are unclaimed profiles. Every id starts 6a7e4000-, so it refuses to
-- run twice and gate-4-cleanup.sql removes exactly this data afterwards.
--
-- It runs as the database owner, like make-admin.sql; the data rules (triggers) still apply.

begin;

do $$
begin
  if exists (select 1 from public.people where id::text like '6a7e4000-%') then
    raise exception 'Gate 4 is already set up. Run gate-4-cleanup.sql first to start again.';
  end if;
end;
$$;

insert into public.people (id, account_id, full_name, batch_year) values
  ('6a7e4000-0000-4000-8000-000000000001', null, 'Mohammed Shahriar Kabir Khan', 2004),
  ('6a7e4000-0000-4000-8000-000000000002', null, 'Muhammad Abdur Rahman Chowdhury', 2008),
  ('6a7e4000-0000-4000-8000-000000000003', null, 'Abdulmuhaiminulislamchowdhurykhan', 2012);

insert into public.football_profiles (person_id, position) values
  ('6a7e4000-0000-4000-8000-000000000001', 'DEF'),
  ('6a7e4000-0000-4000-8000-000000000002', 'GK'),
  ('6a7e4000-0000-4000-8000-000000000003', 'MID');

commit;

-- Check: 3 free agents, no photo, no team
select p.id, p.full_name, f.position, p.photo_path is null as no_photo,
  not exists (select 1 from public.team_members m where m.person_id = p.id and m.left_at is null) as free_agent
from public.people p join public.football_profiles f on f.person_id = p.id
where p.id::text like '6a7e4000-%' order by p.id;
