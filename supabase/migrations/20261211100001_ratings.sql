-- Step 4.1: stats engine, part 2: ratings (prd.md 6.4; schema.md 4.6, 6). rating_config holds the
-- tunable weights, football_ratings caches each player's rating, private.recalc_ratings rebuilds it
-- from v_player_match_stats, and a trigger on the match status recalculates and bumps card_version
-- for everyone on the sheets whenever a match is finished or reopened.

-- ---------------------------------------------------------------------------
-- rating_config
-- ---------------------------------------------------------------------------
create table public.rating_config (
  sport public.sport primary key,
  weights jsonb not null,
  updated_by uuid references public.accounts (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Refuses weights that would break the calculation, and stamps who changed them.
create function private.check_rating_config()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  w jsonb := new.weights;
  v_ok boolean;
begin
  v_ok := jsonb_typeof(w) = 'object'
    and jsonb_typeof(w -> 'goal') = 'object'
    and (select bool_and(jsonb_typeof(w -> k) is not distinct from 'number')
         from unnest(array['start', 'sub', 'assist', 'clean_sheet', 'saves_per_point', 'motm',
                           'best_defender', 'yellow', 'red', 'own_goal', 'base', 'scale',
                           'confidence_k', 'min_apps', 'floor', 'cap']) as k)
    and (select bool_and(jsonb_typeof(w -> 'goal' -> k) is not distinct from 'number')
         from unnest(array['GK', 'DEF', 'MID', 'FWD']) as k);
  if v_ok then
    v_ok := (w ->> 'saves_per_point')::numeric >= 1
      and (w ->> 'saves_per_point')::numeric = trunc((w ->> 'saves_per_point')::numeric)
      and (w ->> 'min_apps')::numeric >= 1
      and (w ->> 'min_apps')::numeric = trunc((w ->> 'min_apps')::numeric)
      and (w ->> 'confidence_k')::numeric >= 0
      and (w ->> 'floor')::numeric <= (w ->> 'cap')::numeric;
  end if;
  if not coalesce(v_ok, false) then
    raise exception 'The rating weights are incomplete or invalid.' using errcode = '23514';
  end if;
  new.updated_by := (select auth.uid());
  new.updated_at := now();
  return new;
end;
$$;

create trigger rating_config_check
  before insert or update on public.rating_config
  for each row execute function private.check_rating_config();

-- The starting formula (prd.md 6.4); tune it after the first tournament.
insert into public.rating_config (sport, weights) values ('football', '{
  "start": 2, "sub": 1,
  "goal": { "GK": 6, "DEF": 6, "MID": 5, "FWD": 4 },
  "assist": 3, "clean_sheet": 4, "saves_per_point": 2,
  "motm": 3, "best_defender": 3,
  "yellow": -1, "red": -3, "own_goal": -2,
  "base": 50, "scale": 4, "confidence_k": 5,
  "min_apps": 3, "floor": 40, "cap": 99
}');

-- ---------------------------------------------------------------------------
-- football_ratings: the cached result. No row = no finished appearance ("NEW").
-- ---------------------------------------------------------------------------
create table public.football_ratings (
  person_id uuid primary key references public.people (id) on delete cascade,
  appearances integer not null check (appearances >= 1),
  total_points numeric not null,
  rating smallint,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- recalc_ratings(person_ids): rebuilds those players' rows from v_player_match_stats.
-- Per match: start or sub, goals by the match position, assists, clean sheet, saves per match
-- rounded down, awards, cards, own goals. Then
--   rating = clamp(round(base + scale × avg × confidence), floor, cap), null under min_apps
-- with avg × confidence = (total / apps) × (apps / (apps + k)) = total / (apps + k).
-- round() on numeric takes halves away from zero (the app's copy does the same).
-- ---------------------------------------------------------------------------
create function private.recalc_ratings(p_person_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  w jsonb;
begin
  if p_person_ids is null or cardinality(p_person_ids) = 0 then
    return;
  end if;
  select rc.weights into w from public.rating_config rc where rc.sport = 'football';
  if w is null then
    raise exception 'The football rating weights are missing.' using errcode = 'P0002';
  end if;

  with pts as (
    select
      s.person_id,
      count(*)::integer as apps,
      sum(
        case when s.is_starter then (w ->> 'start')::numeric else (w ->> 'sub')::numeric end
        + s.goals * (w -> 'goal' ->> s.position::text)::numeric
        + s.assists * (w ->> 'assist')::numeric
        + case when s.clean_sheet then (w ->> 'clean_sheet')::numeric else 0 end
        + floor(s.saves / (w ->> 'saves_per_point')::numeric)
        + case when s.motm then (w ->> 'motm')::numeric else 0 end
        + case when s.best_defender then (w ->> 'best_defender')::numeric else 0 end
        + s.yellows * (w ->> 'yellow')::numeric
        + s.reds * (w ->> 'red')::numeric
        + s.own_goals * (w ->> 'own_goal')::numeric
      ) as total
    from public.v_player_match_stats s
    where s.person_id = any (p_person_ids)
    group by s.person_id
  )
  insert into public.football_ratings as fr (person_id, appearances, total_points, rating, updated_at)
  select
    pts.person_id,
    pts.apps,
    pts.total,
    case
      when pts.apps < (w ->> 'min_apps')::numeric then null
      else greatest((w ->> 'floor')::numeric, least((w ->> 'cap')::numeric,
             round((w ->> 'base')::numeric
                   + (w ->> 'scale')::numeric * pts.total / (pts.apps + (w ->> 'confidence_k')::numeric))))::smallint
    end,
    now()
  from pts
  on conflict (person_id) do update
  set appearances = excluded.appearances,
      total_points = excluded.total_points,
      rating = excluded.rating,
      updated_at = excluded.updated_at;

  delete from public.football_ratings fr
  where fr.person_id = any (p_person_ids)
    and not exists (select 1 from public.v_player_match_stats s where s.person_id = fr.person_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- A match became finished, or stopped being finished (finish_match, reopen_match): recalculate
-- everyone on its sheets and bump their card_version (schema.md 4.1 "card_version bumps").
-- ---------------------------------------------------------------------------
create function private.matches_result_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  select array_agg(l.person_id) into v_ids from public.match_lineups l where l.match_id = new.id;
  perform private.recalc_ratings(v_ids);
  update public.football_profiles fp
  set card_version = fp.card_version + 1
  where fp.person_id = any (v_ids);
  return null;
end;
$$;

create trigger matches_result_changed
  after update of status on public.matches
  for each row
  when ((old.status = 'finished') <> (new.status = 'finished'))
  execute function private.matches_result_changed();

-- Ratings for matches finished before this migration.
select private.recalc_ratings(array(
  select distinct l.person_id
  from public.match_lineups l
  join public.matches m on m.id = l.match_id
  where m.status = 'finished'
));

-- ---------------------------------------------------------------------------
-- RLS and permissions
-- ---------------------------------------------------------------------------
alter table public.rating_config enable row level security;
alter table public.football_ratings enable row level security;

create policy "rating_config: anyone can read"
  on public.rating_config for select to anon, authenticated
  using (true);

create policy "rating_config: admin updates"
  on public.rating_config for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "football_ratings: anyone can read, except deleted people's"
  on public.football_ratings for select to anon, authenticated
  using (exists (select 1 from public.people p where p.id = person_id));

revoke all on public.rating_config, public.football_ratings from anon, authenticated;
grant select on public.rating_config, public.football_ratings to anon, authenticated;
grant update (weights) on public.rating_config to authenticated;

revoke all on function private.check_rating_config() from public;
revoke all on function private.recalc_ratings(uuid[]) from public;
revoke all on function private.matches_result_changed() from public;
