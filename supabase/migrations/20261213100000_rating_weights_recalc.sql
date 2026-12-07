-- Step 4.6: saving new rating weights recalculates every rating (schema.md 4.6, decided
-- 2026-12-07). Admins update rating_config.weights directly (schema.md 7); this trigger then
--   1. reruns recalc_ratings for everyone who has a football_ratings row,
--   2. bumps card_version only for players whose rating changed (their cached card images render
--      again; teckstack.md 7),
--   3. writes the audit entry rating_config.update with the old and new weights.

create function private.rating_weights_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before jsonb;
  v_ids uuid[];
begin
  select coalesce(jsonb_object_agg(fr.person_id, fr.rating), '{}'::jsonb), array_agg(fr.person_id)
  into v_before, v_ids
  from public.football_ratings fr;

  perform private.recalc_ratings(v_ids);

  update public.football_profiles fp
  set card_version = fp.card_version + 1
  from public.football_ratings fr
  where fr.person_id = fp.person_id
    and fr.rating is distinct from (v_before ->> fr.person_id::text)::smallint;

  perform private.write_audit('rating_config.update', 'rating_config', new.sport::text, old.weights, new.weights);
  return null;
end;
$$;

create trigger rating_config_recalc
  after update of weights on public.rating_config
  for each row
  when (old.weights is distinct from new.weights)
  execute function private.rating_weights_changed();

revoke all on function private.rating_weights_changed() from public;
