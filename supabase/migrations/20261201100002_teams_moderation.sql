-- Step 2.1: the team-aware versions of admin_delete_profile and set_card_photo (schema.md 6).
-- admin_delete_profile now ends the person's memberships, cancels his pending invites and hands
-- the teams he owned to the acting admin's own person (the captain link is cleared by the
-- team_members trigger). admin_unlink_and_block is unchanged: the profile keeps its teams.
-- set_card_photo now also accepts the owner or captain of the team an unclaimed player is in.

create or replace function public.admin_delete_profile(p_person_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := private.moderation_reason(p_reason);
  v_account uuid := private.moderation_target(p_person_id);
  v_admin_person uuid := public.my_person_id();
begin
  if v_admin_person is null and exists (
    select 1 from public.teams t where t.owner_person_id = p_person_id
  ) then
    raise exception 'This person owns a team. Create your own football ID first so the team can be handed to you.'
      using errcode = '22023';
  end if;

  perform private.clear_photo(p_person_id);

  update public.team_members
  set left_at = now(), end_reason = 'removed'
  where person_id = p_person_id and left_at is null;

  update public.invites
  set status = 'cancelled', responded_at = now()
  where person_id = p_person_id and status = 'pending';

  update public.teams
  set owner_person_id = v_admin_person
  where owner_person_id = p_person_id;

  update public.people
  set deleted_at = now(), deleted_by = (select auth.uid()), delete_reason = v_reason
  where id = p_person_id;

  if v_account is not null then
    perform private.block_account(v_account, p_person_id, v_reason);
  end if;
end;
$$;

create or replace function public.set_card_photo(
  p_person_id uuid,
  p_photo_path text,
  p_cutout_path text,
  p_mode public.card_photo_mode,
  p_crop jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account uuid;
  v_deleted timestamptz;
  v_uuid text;
  v_uuid_re constant text := '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';
  v_x numeric;
  v_y numeric;
  v_zoom numeric;
begin
  if not public.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;

  select p.account_id, p.deleted_at into v_account, v_deleted
  from public.people p
  join public.football_profiles fp on fp.person_id = p.id
  where p.id = p_person_id;

  if not found or v_deleted is not null then
    raise exception 'Player not found.' using errcode = 'P0002';
  end if;

  -- the person themself; or, for an unclaimed person, an admin or a manager of a team he is a
  -- current member of (step 2.1)
  -- (coalesce: a caller with no person of their own gives null, which must count as "no")
  if not coalesce(
    p_person_id = public.my_person_id()
    or (
      v_account is null
      and (
        public.is_admin()
        or exists (
          select 1 from public.team_members tm
          where tm.person_id = p_person_id and tm.left_at is null
            and public.can_manage_team(tm.team_id)
        )
      )
    ),
    false
  ) then
    raise exception 'You can''t change this player''s photo.' using errcode = '42501';
  end if;

  -- paths: {person_id}/{uuid}.webp and {person_id}/{same uuid}-cutout.png (schema.md 8)
  v_uuid := substring(p_photo_path from '^' || p_person_id::text || '/' || v_uuid_re || '\.webp$');
  if v_uuid is null then
    raise exception 'Photo path is not valid.' using errcode = '22023';
  end if;
  if p_cutout_path is not null
    and p_cutout_path <> p_person_id::text || '/' || v_uuid || '-cutout.png' then
    raise exception 'Cut-out path is not valid.' using errcode = '22023';
  end if;

  if p_mode is null then
    raise exception 'Photo mode is required.' using errcode = '22023';
  end if;
  if p_mode = 'cutout' and p_cutout_path is null then
    raise exception 'A cut-out is needed unless the original background is kept.'
      using errcode = '22023';
  end if;

  -- crop: null, or exactly { x, y, zoom } with x, y in 0–1 and zoom in 1–3 (design.md 8.5)
  if p_crop is not null then
    if jsonb_typeof(p_crop) <> 'object'
      or (select array_agg(k order by k) from jsonb_object_keys(p_crop) k) <> array['x', 'y', 'zoom']
      or jsonb_typeof(p_crop -> 'x') <> 'number'
      or jsonb_typeof(p_crop -> 'y') <> 'number'
      or jsonb_typeof(p_crop -> 'zoom') <> 'number' then
      raise exception 'Crop must be { x, y, zoom }.' using errcode = '22023';
    end if;
    v_x := (p_crop ->> 'x')::numeric;
    v_y := (p_crop ->> 'y')::numeric;
    v_zoom := (p_crop ->> 'zoom')::numeric;
    if v_x not between 0 and 1 or v_y not between 0 and 1 or v_zoom not between 1 and 3 then
      raise exception 'Crop is out of range.' using errcode = '22023';
    end if;
  end if;

  -- the files must be in the bucket
  if not exists (
    select 1 from storage.objects o where o.bucket_id = 'avatars' and o.name = p_photo_path
  ) then
    raise exception 'Photo file not found.' using errcode = 'P0002';
  end if;
  if p_cutout_path is not null and not exists (
    select 1 from storage.objects o where o.bucket_id = 'avatars' and o.name = p_cutout_path
  ) then
    raise exception 'Cut-out file not found.' using errcode = 'P0002';
  end if;

  update public.people
  set photo_path = p_photo_path
  where id = p_person_id;

  update public.football_profiles
  set card_cutout_path = p_cutout_path,
      card_photo_mode = p_mode,
      card_crop = p_crop
  where person_id = p_person_id;
end;
$$;
