-- Step 4.1: stats engine, part 1: the derived views (schema.md 5; prd.md 5.2 P2–P5, 5.4 R6 and R8,
-- 6.2, 6.3). Every number is calculated from lineups, events, full-time entries and awards; only
-- finished matches count. The views are security_invoker, so the reader's RLS applies (drafts and
-- deleted people never show). Ratings are part 2 (20261211100001_ratings.sql).

-- ---------------------------------------------------------------------------
-- v_match_conceded: per (finished match, team), goals for and against in normal time.
-- A goal counts for the scorer's team; an own goal counts for the other team (schema.md 4.4).
-- Shootout goals are never events, so they never count here (prd.md 6.2 rule 4).
-- ---------------------------------------------------------------------------
create view public.v_match_conceded
with (security_invoker = true) as
select
  m.id as match_id,
  m.tournament_id,
  s.team_id,
  s.opponent_team_id,
  (select count(*)::integer
     from public.match_events e
     where e.match_id = m.id
       and ((e.type = 'goal' and e.team_id = s.team_id)
         or (e.type = 'own_goal' and e.team_id = s.opponent_team_id))) as goals_for,
  (select count(*)::integer
     from public.match_events e
     where e.match_id = m.id
       and ((e.type = 'goal' and e.team_id = s.opponent_team_id)
         or (e.type = 'own_goal' and e.team_id = s.team_id))) as conceded
from public.matches m
cross join lateral (
  values (m.home_team_id, m.away_team_id), (m.away_team_id, m.home_team_id)
) as s (team_id, opponent_team_id)
where m.status = 'finished';

-- ---------------------------------------------------------------------------
-- v_player_match_stats: one row per player per finished match where he appeared.
-- Clean sheet (prd.md 6.3): the admin's override, else starter + GK/DEF for that match + 0 conceded.
-- won: normal-time win, or the shootout winner of a level knockout match (winner_team_id).
-- ---------------------------------------------------------------------------
create view public.v_player_match_stats
with (security_invoker = true) as
select
  l.match_id,
  l.person_id,
  l.team_id,
  m.tournament_id,
  l.position,
  l.is_starter,
  ev.goals,
  ev.assists,
  ev.own_goals,
  ev.yellows,
  ev.reds,
  coalesce(ps.saves, 0)::integer as saves,
  coalesce(ps.clean_sheet_override, l.is_starter and l.position in ('GK', 'DEF') and c.conceded = 0) as clean_sheet,
  exists (select 1 from public.match_awards a
          where a.match_id = l.match_id and a.person_id = l.person_id and a.type = 'motm') as motm,
  exists (select 1 from public.match_awards a
          where a.match_id = l.match_id and a.person_id = l.person_id and a.type = 'best_defender') as best_defender,
  case
    when c.goals_for > c.conceded then 'W'
    when c.goals_for = c.conceded then 'D'
    else 'L'
  end as result,
  coalesce(m.winner_team_id = l.team_id, false) as won,
  c.opponent_team_id,
  c.goals_for,
  c.conceded as goals_against,
  m.finished_at
from public.match_lineups l
join public.matches m on m.id = l.match_id and m.status = 'finished'
join public.people p on p.id = l.person_id and p.deleted_at is null
join public.v_match_conceded c on c.match_id = l.match_id and c.team_id = l.team_id
left join public.match_player_stats ps on ps.match_id = l.match_id and ps.person_id = l.person_id
cross join lateral (
  select
    count(*) filter (where e.type = 'goal' and e.person_id = l.person_id)::integer as goals,
    count(*) filter (where e.type = 'goal' and e.assist_person_id = l.person_id)::integer as assists,
    count(*) filter (where e.type = 'own_goal' and e.person_id = l.person_id)::integer as own_goals,
    count(*) filter (where e.type = 'yellow_card' and e.person_id = l.person_id)::integer as yellows,
    count(*) filter (where e.type = 'red_card' and e.person_id = l.person_id)::integer as reds
  from public.match_events e
  where e.match_id = l.match_id
    and (e.person_id = l.person_id or e.assist_person_id = l.person_id)
) as ev
where l.appeared;

-- ---------------------------------------------------------------------------
-- Career and per-tournament totals (prd.md P2, P3; the card's 6 stats, P5).
-- ---------------------------------------------------------------------------
create view public.v_player_career_stats
with (security_invoker = true) as
select
  s.person_id,
  count(*)::integer as appearances,
  count(*) filter (where s.is_starter)::integer as starts,
  sum(s.goals)::integer as goals,
  sum(s.assists)::integer as assists,
  sum(s.goals + s.assists)::integer as goals_plus_assists,
  count(*) filter (where s.clean_sheet)::integer as clean_sheets,
  sum(s.saves)::integer as saves,
  count(*) filter (where s.motm)::integer as motm,
  count(*) filter (where s.best_defender)::integer as best_defender,
  count(*) filter (where s.won)::integer as wins,
  sum(s.yellows)::integer as yellows,
  sum(s.reds)::integer as reds
from public.v_player_match_stats s
group by s.person_id;

-- team_id: the player's team in his latest finished match of that tournament.
create view public.v_player_tournament_stats
with (security_invoker = true) as
select
  s.person_id,
  s.tournament_id,
  (array_agg(s.team_id order by s.finished_at desc, s.match_id))[1] as team_id,
  count(*)::integer as appearances,
  count(*) filter (where s.is_starter)::integer as starts,
  sum(s.goals)::integer as goals,
  sum(s.assists)::integer as assists,
  sum(s.goals + s.assists)::integer as goals_plus_assists,
  count(*) filter (where s.clean_sheet)::integer as clean_sheets,
  sum(s.saves)::integer as saves,
  count(*) filter (where s.motm)::integer as motm,
  count(*) filter (where s.best_defender)::integer as best_defender,
  count(*) filter (where s.won)::integer as wins,
  sum(s.yellows)::integer as yellows,
  sum(s.reds)::integer as reds
from public.v_player_match_stats s
group by s.person_id, s.tournament_id;

-- ---------------------------------------------------------------------------
-- v_player_teams (prd.md P1): current football team and previous ones, most recently left first,
-- never repeating the current team. Teams hidden by RLS drop out (step 2.7 decision).
-- ---------------------------------------------------------------------------
create view public.v_player_teams
with (security_invoker = true) as
select
  p.id as person_id,
  cur.team_id as current_team_id,
  coalesce(prev.team_ids, '{}'::uuid[]) as previous_team_ids
from public.people p
left join lateral (
  select tm.team_id
  from public.team_members tm
  join public.teams t on t.id = tm.team_id
  where tm.person_id = p.id and tm.sport = 'football' and tm.left_at is null
  limit 1
) as cur on true
left join lateral (
  select array_agg(x.team_id order by x.last_left desc, x.team_id) as team_ids
  from (
    select tm.team_id, max(tm.left_at) as last_left
    from public.team_members tm
    join public.teams t on t.id = tm.team_id
    where tm.person_id = p.id and tm.sport = 'football' and tm.left_at is not null
      and tm.team_id is distinct from cur.team_id
    group by tm.team_id
  ) as x
) as prev on true
where p.deleted_at is null;

-- ---------------------------------------------------------------------------
-- group_standings(group_id): the ranked table of one league group (prd.md R6, decided 2026-12-07).
-- Rules come from the tournament's tiebreakers, in order; each appends a value to the team's sort
-- key (higher is better):
--   points, goal_diff, goals_for   the team's own value;
--   head_to_head                   points earned in the group's finished matches against the teams
--                                  that are level with it on every rule so far (0 when alone).
-- Unknown keys are ignored. Teams with equal keys share the rank; sort_order lists them by name.
-- security invoker: the reader's RLS applies (a draft's group returns nothing to visitors).
-- ---------------------------------------------------------------------------
create function public.group_standings(p_group_id uuid)
returns table (
  team_id uuid,
  played integer,
  won integer,
  drawn integer,
  lost integer,
  goals_for integer,
  goals_against integer,
  goal_diff integer,
  points integer,
  rank integer,
  sort_order integer
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_t public.tournaments;
  v_rows jsonb;
  v_rule text;
begin
  select t.* into v_t
  from public.groups g
  join public.stages s on s.id = g.stage_id
  join public.tournaments t on t.id = s.tournament_id
  where g.id = p_group_id;
  if not found then
    return;
  end if;

  -- One object per team in the group (teams with no match included), with an empty sort key.
  with gm as (
    select m.home_team_id, m.away_team_id, m.home_score, m.away_score
    from public.matches m
    where m.group_id = p_group_id and m.status = 'finished'
  ), side as (
    select gm.home_team_id as tid, gm.home_score as gf, gm.away_score as ga from gm
    union all
    select gm.away_team_id, gm.away_score, gm.home_score from gm
  ), tbl as (
    select
      gt.team_id as tid,
      tm.name,
      count(sd.tid)::integer as p,
      count(*) filter (where sd.gf > sd.ga)::integer as w,
      count(*) filter (where sd.gf = sd.ga)::integer as d,
      count(*) filter (where sd.gf < sd.ga)::integer as l,
      coalesce(sum(sd.gf), 0)::integer as gf,
      coalesce(sum(sd.ga), 0)::integer as ga
    from public.group_teams gt
    left join public.teams tm on tm.id = gt.team_id
    left join side sd on sd.tid = gt.team_id
    where gt.group_id = p_group_id
    group by gt.team_id, tm.name
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'team_id', tbl.tid, 'name', tbl.name,
      'played', tbl.p, 'won', tbl.w, 'drawn', tbl.d, 'lost', tbl.l,
      'goals_for', tbl.gf, 'goals_against', tbl.ga, 'goal_diff', tbl.gf - tbl.ga,
      'points', tbl.w * v_t.points_win + tbl.d * v_t.points_draw + tbl.l * v_t.points_loss,
      'key', '[]'::jsonb)), '[]'::jsonb)
  into v_rows
  from tbl;

  if jsonb_array_length(v_rows) = 0 then
    return;
  end if;

  for v_rule in select jsonb_array_elements_text(v_t.tiebreakers) loop
    if v_rule in ('points', 'goal_diff', 'goals_for') then
      select jsonb_agg(r || jsonb_build_object('key', (r -> 'key') || jsonb_build_array(r -> v_rule)))
      into v_rows
      from jsonb_array_elements(v_rows) as r;
    elsif v_rule = 'head_to_head' then
      select jsonb_agg(r || jsonb_build_object('key', (r -> 'key') || jsonb_build_array(coalesce(h.pts, 0))))
      into v_rows
      from jsonb_array_elements(v_rows) as r
      left join lateral (
        select sum(case
                     when x.gf > x.ga then v_t.points_win
                     when x.gf = x.ga then v_t.points_draw
                     else v_t.points_loss
                   end)::integer as pts
        from (
          select m.home_score as gf, m.away_score as ga, m.away_team_id as opp
          from public.matches m
          where m.group_id = p_group_id and m.status = 'finished' and m.home_team_id = (r ->> 'team_id')::uuid
          union all
          select m.away_score, m.home_score, m.home_team_id
          from public.matches m
          where m.group_id = p_group_id and m.status = 'finished' and m.away_team_id = (r ->> 'team_id')::uuid
        ) as x
        where exists (
          select 1 from jsonb_array_elements(v_rows) as o
          where (o ->> 'team_id')::uuid = x.opp and (o -> 'key') = (r -> 'key')
        )
      ) as h on true;
    end if;
  end loop;

  -- jsonb arrays of equal length compare element by element, numbers numerically.
  return query
  select
    (r ->> 'team_id')::uuid,
    (r ->> 'played')::integer,
    (r ->> 'won')::integer,
    (r ->> 'drawn')::integer,
    (r ->> 'lost')::integer,
    (r ->> 'goals_for')::integer,
    (r ->> 'goals_against')::integer,
    (r ->> 'goal_diff')::integer,
    (r ->> 'points')::integer,
    (rank() over (order by r -> 'key' desc))::integer,
    (row_number() over (order by r -> 'key' desc, lower(r ->> 'name') nulls last, r ->> 'team_id'))::integer
  from jsonb_array_elements(v_rows) as r
  order by 11;
end;
$$;

-- v_standings: every group of every league stage, ranked in the database (the app never re-sorts).
create view public.v_standings
with (security_invoker = true) as
select
  st.tournament_id,
  g.stage_id,
  g.id as group_id,
  gs.team_id,
  gs.played,
  gs.won,
  gs.drawn,
  gs.lost,
  gs.goals_for,
  gs.goals_against,
  gs.goal_diff,
  gs.points,
  gs.rank,
  gs.sort_order
from public.groups g
join public.stages st on st.id = g.stage_id and st.type = 'league'
cross join lateral public.group_standings(g.id) as gs;

-- ---------------------------------------------------------------------------
-- v_leaderboards (prd.md R8): one row per (tournament, category, player) with a value above 0.
-- Equal values share the rank; sort_order breaks ties by name. The app takes sort_order <= 10.
-- ---------------------------------------------------------------------------
create view public.v_leaderboards
with (security_invoker = true) as
select
  ts.tournament_id,
  c.category,
  ts.person_id,
  ts.team_id,
  c.value,
  (rank() over (partition by ts.tournament_id, c.category order by c.value desc))::integer as rank,
  (row_number() over (partition by ts.tournament_id, c.category
                      order by c.value desc, lower(p.full_name), ts.person_id))::integer as sort_order
from public.v_player_tournament_stats ts
join public.people p on p.id = ts.person_id
cross join lateral (
  values
    ('goals', ts.goals),
    ('assists', ts.assists),
    ('saves', ts.saves),
    ('clean_sheets', ts.clean_sheets),
    ('motm', ts.motm),
    ('best_defender', ts.best_defender)
) as c (category, value)
where c.value > 0;

-- ---------------------------------------------------------------------------
-- Permissions: read-only for everyone.
-- ---------------------------------------------------------------------------
revoke all on public.v_match_conceded, public.v_player_match_stats, public.v_player_career_stats,
  public.v_player_tournament_stats, public.v_player_teams, public.v_standings, public.v_leaderboards
  from anon, authenticated;
grant select on public.v_match_conceded, public.v_player_match_stats, public.v_player_career_stats,
  public.v_player_tournament_stats, public.v_player_teams, public.v_standings, public.v_leaderboards
  to anon, authenticated;

revoke all on function public.group_standings(uuid) from public;
grant execute on function public.group_standings(uuid) to anon, authenticated;
