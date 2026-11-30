-- Step 1.5: create_football_id (schema.md 6, appflow.md 2 "create a new ID").
-- An active account with no person yet creates its person + football profile + private phone row.
-- One profile per account (prd.md A8) is enforced by people.account_id being unique.

create function public.create_football_id(
  p_full_name text,
  p_nickname text,
  p_batch_year integer,
  p_position public.football_position,
  p_phone text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_person uuid;
  v_name text := btrim(p_full_name);
  v_this_year integer := extract(year from now() at time zone public.app_timezone());
begin
  if not public.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;

  -- any person row linked to this account (even a deleted one) means no second profile, ever
  if exists (select 1 from public.people p where p.account_id = v_uid) then
    raise exception 'You already have a football ID.' using errcode = '23505';
  end if;

  if v_name is null or char_length(v_name) not between 2 and 80 then
    raise exception 'Full name must be 2–80 characters.' using errcode = '22023';
  end if;
  if p_position is null then
    raise exception 'Position is required.' using errcode = '22023';
  end if;
  if p_batch_year is not null and (p_batch_year < 1961 or p_batch_year > v_this_year) then
    raise exception 'Batch year must be between 1961 and %.', v_this_year using errcode = '22023';
  end if;

  insert into public.people (account_id, full_name, nickname, batch_year, created_by)
  values (v_uid, v_name, nullif(btrim(p_nickname), ''), p_batch_year, v_uid)
  returning id into v_person;

  insert into public.football_profiles (person_id, position)
  values (v_person, p_position);

  insert into public.people_private (person_id, phone)
  values (v_person, nullif(btrim(p_phone), ''));

  -- creating your own ID cancels a pending claim (appflow.md 2; the confirm dialog comes in 2.6)
  update public.claims
  set status = 'cancelled'
  where account_id = v_uid and status = 'pending';

  return v_person;
end;
$$;

revoke all on function public.create_football_id(text, text, integer, public.football_position, text)
  from public, anon;
grant execute on function public.create_football_id(text, text, integer, public.football_position, text)
  to authenticated;
