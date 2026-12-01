-- Step 2.6: claims (prd.md A4, appflow.md 2–3, schema.md 4.1 claims, 6, 7).
-- claims.position (for profiles with no football profile yet), submit_claim, cancel_my_claim,
-- review_claim, reviewable_claims (read-only queue for reviewers, who can't read accounts), and
-- the claims read rule widened to the managers of the person's current team.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

-- Set only when the claimed person has no football profile; approval creates it with this.
alter table public.claims add column position public.football_position;

-- ---------------------------------------------------------------------------
-- RLS: claimant, admin, or a manager of the person's current team (schema.md 7)
-- ---------------------------------------------------------------------------
drop policy "claims: claimant or admin can read" on public.claims;

create policy "claims: claimant, admin or the person's team managers can read"
  on public.claims for select to authenticated
  using (
    account_id = (select auth.uid())
    or public.is_admin()
    or public.can_manage_team(public.current_football_team(person_id))
  );

-- ---------------------------------------------------------------------------
-- submit_claim: an active account with no person asks to be linked to an unclaimed profile.
-- ---------------------------------------------------------------------------
create function public.submit_claim(
  p_person_id uuid,
  p_message text,
  p_position public.football_position
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_person public.people;
  v_message text := nullif(btrim(p_message), '');
  v_has_profile boolean;
  v_claim uuid;
begin
  perform private.require_active();

  -- any person linked to this account (even a deleted one) means no claim, ever (prd.md A8)
  if exists (select 1 from public.people p where p.account_id = v_uid) then
    raise exception 'You already have a football ID.' using errcode = '23505';
  end if;
  if exists (select 1 from public.claims c where c.account_id = v_uid and c.status = 'pending') then
    raise exception 'You already have a pending claim. Withdraw it first to claim another profile.'
      using errcode = '23505';
  end if;

  select * into v_person from public.people p where p.id = p_person_id and p.deleted_at is null;
  if v_person.id is null then
    raise exception 'That profile doesn''t exist.' using errcode = 'P0002';
  end if;
  if v_person.account_id is not null then
    raise exception 'This profile is already claimed.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.claims c where c.person_id = p_person_id and c.status = 'pending'
  ) then
    raise exception 'Someone else has already claimed this profile and is waiting for review.'
      using errcode = '23505';
  end if;

  if v_message is not null and char_length(v_message) > 500 then
    raise exception 'The message can be up to 500 characters.' using errcode = '22023';
  end if;

  v_has_profile := exists (
    select 1 from public.football_profiles fp where fp.person_id = p_person_id
  );
  if v_has_profile and p_position is not null then
    raise exception 'This profile already has a position.' using errcode = '22023';
  end if;
  if not v_has_profile and p_position is null then
    raise exception 'Position is required for this profile.' using errcode = '22023';
  end if;

  perform set_config('app.audit_reason', '', true);
  insert into public.claims (person_id, account_id, message, position)
  values (p_person_id, v_uid, v_message, p_position)
  returning id into v_claim;

  return v_claim;
end;
$$;

-- ---------------------------------------------------------------------------
-- cancel_my_claim: the claimant withdraws his own pending claim.
-- ---------------------------------------------------------------------------
create function public.cancel_my_claim()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_active();
  perform set_config('app.audit_reason', '', true);

  update public.claims
  set status = 'cancelled'
  where account_id = (select auth.uid()) and status = 'pending';

  if not found then
    raise exception 'You have no pending claim.' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- review_claim: admin, or owner/captain of the person's current team.
-- ---------------------------------------------------------------------------
create function public.review_claim(p_claim_id uuid, p_approve boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_claim public.claims;
  v_person public.people;
  v_approve boolean := coalesce(p_approve, false);
  v_reason text := nullif(btrim(p_reason), '');
begin
  perform private.require_active();

  select * into v_claim from public.claims c where c.id = p_claim_id for update;
  if v_claim.id is null then
    raise exception 'That claim doesn''t exist.' using errcode = 'P0002';
  end if;

  select * into v_person from public.people p where p.id = v_claim.person_id for update;

  if not (
    public.is_admin()
    or public.can_manage_team(public.current_football_team(v_claim.person_id))
  ) then
    raise exception 'Only an admin or this player''s team captain or owner can review this claim.'
      using errcode = '42501';
  end if;
  if v_claim.account_id = v_uid then
    raise exception 'You can''t review your own claim.' using errcode = '42501';
  end if;
  if v_claim.status <> 'pending' then
    raise exception 'This claim has already been reviewed or withdrawn.' using errcode = '22023';
  end if;

  if not v_approve then
    if v_reason is null or char_length(v_reason) not between 3 and 500 then
      raise exception 'A reason of 3–500 characters is needed to reject a claim.'
        using errcode = '22023';
    end if;
    perform set_config('app.audit_reason', v_reason, true);
    update public.claims
    set status = 'rejected', reviewed_by = v_uid, reviewed_at = now(), reject_reason = v_reason
    where id = p_claim_id;
    return;
  end if;

  -- approve: the profile must still be free, the claimant still eligible
  if v_person.deleted_at is not null then
    raise exception 'This profile has been deleted.' using errcode = '22023';
  end if;
  if v_person.account_id is not null then
    raise exception 'This profile is already claimed.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.accounts a where a.id = v_claim.account_id and a.status = 'active'
  ) then
    raise exception 'The claiming account is blocked.' using errcode = '22023';
  end if;
  if exists (select 1 from public.people p where p.account_id = v_claim.account_id) then
    raise exception 'The claiming account already has a football ID.' using errcode = '23505';
  end if;

  perform set_config('app.audit_reason', '', true);

  update public.people set account_id = v_claim.account_id where id = v_claim.person_id;

  if v_claim.position is not null then
    insert into public.football_profiles (person_id, position)
    values (v_claim.person_id, v_claim.position)
    on conflict (person_id) do nothing;
  end if;
  insert into public.people_private (person_id) values (v_claim.person_id)
  on conflict (person_id) do nothing;

  update public.claims
  set status = 'approved', reviewed_by = v_uid, reviewed_at = now(), reject_reason = null
  where id = p_claim_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- reviewable_claims: the pending claims the caller may review. Team given → claims on people
-- currently on that team (its managers or an admin); null → every pending claim (admins only).
-- The claimant's login email only for admins.
-- ---------------------------------------------------------------------------
create function public.reviewable_claims(p_team_id uuid)
returns table (
  claim_id uuid,
  message text,
  claim_position public.football_position,
  created_at timestamptz,
  person_id uuid,
  person_name text,
  person_batch_year smallint,
  person_photo_path text,
  person_position public.football_position,
  person_team_id uuid,
  claimant_name text,
  claimant_email text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin boolean := public.is_admin();
begin
  if not public.is_active() then
    return;
  end if;
  if p_team_id is null and not v_admin then
    return;
  end if;
  if p_team_id is not null and not public.can_manage_team(p_team_id) then
    return;
  end if;

  return query
    select c.id, c.message, c.position, c.created_at,
           p.id, p.full_name, p.batch_year, p.photo_path, fp.position,
           public.current_football_team(p.id),
           a.display_name,
           case when v_admin then a.email end
    from public.claims c
    join public.people p on p.id = c.person_id and p.deleted_at is null
    left join public.football_profiles fp on fp.person_id = p.id
    left join public.accounts a on a.id = c.account_id
    where c.status = 'pending'
      and c.account_id <> (select auth.uid())
      and (p_team_id is null or public.current_football_team(p.id) = p_team_id)
    order by c.created_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke all on function public.submit_claim(uuid, text, public.football_position) from public, anon;
revoke all on function public.cancel_my_claim() from public, anon;
revoke all on function public.review_claim(uuid, boolean, text) from public, anon;
revoke all on function public.reviewable_claims(uuid) from public, anon;

grant execute on function public.submit_claim(uuid, text, public.football_position) to authenticated;
grant execute on function public.cancel_my_claim() to authenticated;
grant execute on function public.review_claim(uuid, boolean, text) to authenticated;
grant execute on function public.reviewable_claims(uuid) to authenticated;
