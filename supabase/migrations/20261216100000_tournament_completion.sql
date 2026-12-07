-- Step 5.3: tournament completion (prd.md R9, 10; appflow.md 7; schema.md 4.3, 4.4).
-- The award list, "completed is final" for matches, and the tournament.complete audit entry.

-- ---------------------------------------------------------------------------
-- The four end-of-tournament awards (prd.md 10, decided in step 5.3). NOT VALID: rows written
-- before this step (e.g. on the cloud database) keep their keys; every new or changed row is held
-- to the list.
-- ---------------------------------------------------------------------------
alter table public.tournament_awards
  add constraint tournament_awards_award_list
  check (award in ('best_player', 'golden_boot', 'best_goalkeeper', 'best_defender')) not valid;

-- ---------------------------------------------------------------------------
-- A completed tournament is final: none of its matches goes back to live (reopen_match refuses).
-- ---------------------------------------------------------------------------
create function private.check_completed_tournament_match()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'finished' and new.status <> 'finished' and exists (
    select 1 from public.tournaments t where t.id = new.tournament_id and t.status = 'completed'
  ) then
    raise exception 'This tournament is completed, so its matches can''t be reopened.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger matches_check_completed_tournament
  before update of status on public.matches
  for each row execute function private.check_completed_tournament_match();

-- ---------------------------------------------------------------------------
-- Audit: tournament.complete (schema.md 4.6)
-- ---------------------------------------------------------------------------
create function private.audit_tournament_complete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    perform private.write_audit('tournament.complete', 'tournaments', new.id::text,
      jsonb_build_object('status', old.status),
      jsonb_build_object('status', new.status,
        'unplayed', (select count(*) from public.matches m
                     where m.tournament_id = new.id and m.status = 'scheduled')));
  end if;
  return new;
end;
$$;

create trigger tournaments_audit_complete
  after update of status on public.tournaments
  for each row execute function private.audit_tournament_complete();

revoke all on function private.check_completed_tournament_match() from public;
revoke all on function private.audit_tournament_complete() from public;
