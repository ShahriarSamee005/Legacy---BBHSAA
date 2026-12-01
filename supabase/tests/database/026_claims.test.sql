-- Claims (schema.md 4.1 claims, 6, 7; prd.md A4, A8, 10; appflow.md 2–3): submit_claim,
-- cancel_my_claim, review_claim, reviewable_claims and the claims read rule.
begin;
select plan(59);

-- ---------------------------------------------------------------- setup (as postgres)
-- O: owner of T1 · C: captain of T1 · K: owner of T2 · X: admin with a person
-- Z: admin with no person · N1–N4: accounts with no person · B: blocked, no person
-- H: account whose only person was deleted
-- U1: unclaimed in T1 · U2: unclaimed in T2 · W: unclaimed owner, no football profile
-- V, F: unclaimed free agents · D: deleted unclaimed
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values
  ('a6000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o6@example.com', '{"full_name": "Owner O"}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-0000000000c0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c6@example.com', '{"full_name": "Captain C"}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k6@example.com', '{"full_name": "Owner K"}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x6@example.com', '{"full_name": "Admin X"}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'z6@example.com', '{"full_name": "Admin Z"}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n1@example.com', '{"full_name": "Newcomer One"}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n2@example.com', '{"full_name": "Newcomer Two"}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n3@example.com', '{"full_name": "Newcomer Three"}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-000000000014', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n4@example.com', '{"full_name": "Newcomer Four"}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-0000000000f0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b6@example.com', '{}', '{}', now(), now()),
  ('a6000000-0000-0000-0000-000000000013', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h6@example.com', '{}', '{}', now(), now());
update public.accounts set is_admin = true
  where id in ('a6000000-0000-0000-0000-0000000000e0', 'a6000000-0000-0000-0000-0000000000e1');
update public.accounts set status = 'blocked', blocked_reason = 'test'
  where id = 'a6000000-0000-0000-0000-0000000000f0';

insert into public.people (id, account_id, full_name, batch_year, deleted_at) values
  ('b6000000-0000-0000-0000-0000000000a0', 'a6000000-0000-0000-0000-0000000000a0', 'Owner O', 2005, null),
  ('b6000000-0000-0000-0000-0000000000c0', 'a6000000-0000-0000-0000-0000000000c0', 'Captain C', 2010, null),
  ('b6000000-0000-0000-0000-000000000020', 'a6000000-0000-0000-0000-000000000020', 'Owner K', 2001, null),
  ('b6000000-0000-0000-0000-0000000000e0', 'a6000000-0000-0000-0000-0000000000e0', 'Admin X', 2000, null),
  ('b6000000-0000-0000-0000-000000000013', 'a6000000-0000-0000-0000-000000000013', 'Deleted H', 2009, now()),
  ('b6000000-0000-0000-0000-0000000000aa', null, 'Unclaimed One', 2014, null),
  ('b6000000-0000-0000-0000-0000000000bb', null, 'Unclaimed Two', 2015, null),
  ('b6000000-0000-0000-0000-0000000000cc', null, 'Unclaimed Owner W', 1998, null),
  ('b6000000-0000-0000-0000-0000000000dd', null, 'Free Agent V', 2016, null),
  ('b6000000-0000-0000-0000-0000000000ee', null, 'Free Agent F', 2017, null),
  ('b6000000-0000-0000-0000-0000000000de', null, 'Deleted D', 2017, now());
insert into public.football_profiles (person_id, position)
  select id, 'MID' from public.people
  where id::text like 'b6000000-%' and id <> 'b6000000-0000-0000-0000-0000000000cc';

insert into public.teams (id, name, short_name, status, owner_person_id, requested_by) values
  ('c6000000-0000-0000-0000-000000000001', 'Claim FC', 'CLFC', 'active', 'b6000000-0000-0000-0000-0000000000a0', 'a6000000-0000-0000-0000-0000000000a0'),
  ('c6000000-0000-0000-0000-000000000002', 'Other FC', 'OTFC', 'active', 'b6000000-0000-0000-0000-000000000020', null);
insert into public.team_members (team_id, person_id, jersey_number) values
  ('c6000000-0000-0000-0000-000000000001', 'b6000000-0000-0000-0000-0000000000c0', 10),
  ('c6000000-0000-0000-0000-000000000001', 'b6000000-0000-0000-0000-0000000000aa', 7),
  ('c6000000-0000-0000-0000-000000000002', 'b6000000-0000-0000-0000-0000000000bb', 9);
update public.teams set captain_person_id = 'b6000000-0000-0000-0000-0000000000c0'
  where id = 'c6000000-0000-0000-0000-000000000001';
delete from public.audit_log;

-- claim ids, filled in as postgres so wrong-user tests can name a claim they can't read
create temp table ids (name text primary key, id uuid);
grant select on ids to authenticated;

-- ================================================================ submit_claim
set local role anon;
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000aa', null, null) $$,
  '42501', null, 'visitors can''t submit a claim');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000f0", "role": "authenticated"}', true);
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000aa', null, null) $$,
  '42501', null, 'a blocked account can''t claim');
select throws_ok($$ select public.cancel_my_claim() $$,
  '42501', null, 'a blocked account can''t withdraw');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000aa', null, null) $$,
  '23505', null, 'an account with a football ID can''t claim');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000013", "role": "authenticated"}', true);
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000aa', null, null) $$,
  '23505', null, 'an account whose profile was deleted can''t claim');
reset role;

-- N1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000010", "role": "authenticated"}', true);
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000de', null, null) $$,
  'P0002', null, 'a deleted profile can''t be claimed');
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000a0', null, null) $$,
  '22023', null, 'a claimed profile can''t be claimed');
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000cc', null, null) $$,
  '22023', null, 'a profile with no football profile needs a position');
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000aa', null, 'DEF') $$,
  '22023', null, 'a profile that has a position takes no position');
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000aa', repeat('x', 501), null) $$,
  '22023', null, 'the message can be up to 500 characters');
select isnt(public.submit_claim('b6000000-0000-0000-0000-0000000000aa', '  I''m U1 from 2014  ', null),
  null, 'N1 claims U1 (on T1)');
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000dd', null, null) $$,
  '23505', null, 'one pending claim per account');
reset role;
select is((select message from public.claims where account_id = 'a6000000-0000-0000-0000-000000000010'),
  'I''m U1 from 2014', 'the message is trimmed');
insert into ids select 'n1', id from public.claims where account_id = 'a6000000-0000-0000-0000-000000000010';

-- N2
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000011", "role": "authenticated"}', true);
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000aa', null, null) $$,
  '23505', null, 'one pending claim per profile');
select isnt(public.submit_claim('b6000000-0000-0000-0000-0000000000cc', null, 'DEF'),
  null, 'N2 claims owner W with a position');
reset role;
insert into ids select 'n2', id from public.claims where account_id = 'a6000000-0000-0000-0000-000000000011';

-- N3 claims U2 (on T2), Z (admin, no person) claims V, N4 claims F
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000012", "role": "authenticated"}', true);
select isnt(public.submit_claim('b6000000-0000-0000-0000-0000000000bb', null, null), null, 'N3 claims U2');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000e1", "role": "authenticated"}', true);
select isnt(public.submit_claim('b6000000-0000-0000-0000-0000000000dd', null, null), null, 'admin Z claims V');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000014", "role": "authenticated"}', true);
select isnt(public.submit_claim('b6000000-0000-0000-0000-0000000000ee', null, null), null, 'N4 claims F');
reset role;
insert into ids select 'n3', id from public.claims where account_id = 'a6000000-0000-0000-0000-000000000012';
insert into ids select 'z', id from public.claims where account_id = 'a6000000-0000-0000-0000-0000000000e1';
insert into ids select 'n4', id from public.claims where account_id = 'a6000000-0000-0000-0000-000000000014';

-- ================================================================ claims read rule
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000010", "role": "authenticated"}', true);
select is((select count(*)::int from public.claims), 1, 'a claimant sees only his own claim');
select throws_ok($$ update public.claims set status = 'approved' $$,
  '42501', null, 'a claimant can''t approve his claim directly');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select is((select array_agg(id) from public.claims where person_id::text like 'b6000000-%'), array[(select id from ids where name = 'n1')],
  'T1''s captain sees only claims on his current players');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select is((select count(*)::int from public.claims where person_id::text like 'b6000000-%'), 1, 'T1''s owner sees the claim on his player');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000020", "role": "authenticated"}', true);
select is((select array_agg(id) from public.claims where person_id::text like 'b6000000-%'), array[(select id from ids where name = 'n3')],
  'T2''s owner can''t see T1''s claims');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select is((select count(*)::int from public.claims where person_id::text like 'b6000000-%'), 5, 'an admin sees every claim');
reset role;

-- ================================================================ reviewable_claims
set local role anon;
select throws_ok($$ select * from public.reviewable_claims(null) $$,
  '42501', null, 'visitors can''t read the review queue');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select results_eq(
  $$ select claim_id, person_name, claimant_name, claimant_email, message
     from public.reviewable_claims('c6000000-0000-0000-0000-000000000001') $$,
  $$ select (select id from ids where name = 'n1'), 'Unclaimed One'::text, 'Newcomer One'::text,
            null::text, 'I''m U1 from 2014'::text $$,
  'T1''s captain gets the claim with the claimant''s name but no email');
select is((select count(*)::int from public.reviewable_claims('c6000000-0000-0000-0000-000000000002')),
  0, 'T1''s captain gets nothing for another team');
select is((select count(*)::int from public.reviewable_claims(null)),
  0, 'a captain gets nothing from the admin queue');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000010", "role": "authenticated"}', true);
select is((select count(*)::int from public.reviewable_claims(null)),
  0, 'a claimant gets nothing from the admin queue');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select is((select count(*)::int from public.reviewable_claims(null) where person_id::text like 'b6000000-%'), 5, 'admin X gets every pending claim');
select is((select claimant_email from public.reviewable_claims(null) where claim_id = (select id from ids where name = 'n1')),
  'n1@example.com', 'an admin also gets the claimant''s email');
select is((select claim_position::text from public.reviewable_claims(null) where claim_id = (select id from ids where name = 'n2')),
  'DEF', 'the queue carries the claimed position');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000e1", "role": "authenticated"}', true);
select is((select count(*)::int from public.reviewable_claims(null) where person_id::text like 'b6000000-%'), 4, 'admin Z doesn''t get his own claim');
reset role;

-- ================================================================ review_claim: who
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000020", "role": "authenticated"}', true);
select throws_ok($$ select public.review_claim((select id from ids where name = 'n1'), true, null) $$,
  '42501', null, 'another team''s owner can''t review');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000011", "role": "authenticated"}', true);
select throws_ok($$ select public.review_claim((select id from ids where name = 'n1'), true, null) $$,
  '42501', null, 'a stranger can''t review');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.review_claim((select id from ids where name = 'n3'), true, null) $$,
  '42501', null, 'a captain can''t review another team''s claim');
select throws_ok($$ select public.review_claim((select id from ids where name = 'n2'), true, null) $$,
  '42501', null, 'a captain can''t review a claim on a free agent');
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000e1", "role": "authenticated"}', true);
select throws_ok($$ select public.review_claim((select id from ids where name = 'z'), true, null) $$,
  '42501', null, 'an admin can''t review his own claim');
reset role;

-- ================================================================ review_claim: reject, retry, approve
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000c0", "role": "authenticated"}', true);
select throws_ok($$ select public.review_claim((select id from ids where name = 'n1'), false, ' x ') $$,
  '22023', null, 'a reject needs a reason of 3+ characters');
select lives_ok($$ select public.review_claim((select id from ids where name = 'n1'), false, 'Not our player') $$,
  'the captain rejects with a reason');
select throws_ok($$ select public.review_claim((select id from ids where name = 'n1'), true, null) $$,
  '22023', null, 'a reviewed claim can''t be reviewed again');
reset role;
select results_eq(
  $$ select status::text, reject_reason, reviewed_by from public.claims where id = (select id from ids where name = 'n1') $$,
  $$ values ('rejected'::text, 'Not our player'::text, 'a6000000-0000-0000-0000-0000000000c0'::uuid) $$,
  'the reject is stored with reason and reviewer');
select is((select reason from public.audit_log where action = 'claim.rejected'), 'Not our player',
  'the reject reason is in the audit log');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000010", "role": "authenticated"}', true);
select isnt(public.submit_claim('b6000000-0000-0000-0000-0000000000aa', null, null), null,
  'after a reject he can claim again');
reset role;
insert into ids select 'n1b', id from public.claims
  where account_id = 'a6000000-0000-0000-0000-000000000010' and status = 'pending';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000a0", "role": "authenticated"}', true);
select lives_ok($$ select public.review_claim((select id from ids where name = 'n1b'), true, null) $$,
  'T1''s owner approves');
reset role;
select is((select account_id from public.people where id = 'b6000000-0000-0000-0000-0000000000aa'),
  'a6000000-0000-0000-0000-000000000010'::uuid, 'approval links the profile to the claimant');
select is((select status::text from public.claims where id = (select id from ids where name = 'n1b')),
  'approved', 'the claim is approved');
select ok(exists (select 1 from public.audit_log where action = 'claim.approved'),
  'the approval is in the audit log');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000010", "role": "authenticated"}', true);
select is(public.my_person_id(), 'b6000000-0000-0000-0000-0000000000aa'::uuid, 'the claimant now owns the profile');
select throws_ok($$ select public.submit_claim('b6000000-0000-0000-0000-0000000000dd', null, null) $$,
  '23505', null, 'once linked he can''t claim another profile');
-- admin X approves N2's claim on owner W (no football profile yet)
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select lives_ok($$ select public.review_claim((select id from ids where name = 'n2'), true, null) $$,
  'an admin approves a claim on a free agent');
reset role;
select is((select position::text from public.football_profiles where person_id = 'b6000000-0000-0000-0000-0000000000cc'),
  'DEF', 'approval creates the football profile with the claimed position');

-- ================================================================ review_claim: refusals at approval
-- N3 gets blocked while his claim waits
update public.accounts set status = 'blocked', blocked_reason = 'test'
  where id = 'a6000000-0000-0000-0000-000000000012';
-- Z gets a (deleted) person while his claim waits
insert into public.people (account_id, full_name, deleted_at)
  values ('a6000000-0000-0000-0000-0000000000e1', 'Old Z', now());
-- F is deleted while N4's claim waits
update public.people set deleted_at = now() where id = 'b6000000-0000-0000-0000-0000000000ee';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-0000000000e0", "role": "authenticated"}', true);
select throws_ok($$ select public.review_claim((select id from ids where name = 'n3'), true, null) $$,
  '22023', null, 'approval is refused when the claimant is blocked');
select throws_ok($$ select public.review_claim((select id from ids where name = 'z'), true, null) $$,
  '23505', null, 'approval is refused when the claimant already has a person');
select throws_ok($$ select public.review_claim((select id from ids where name = 'n4'), true, null) $$,
  '22023', null, 'approval is refused when the profile was deleted');
select ok(not exists (select 1 from public.reviewable_claims(null) where claim_id = (select id from ids where name = 'n4')),
  'claims on deleted profiles drop out of the queue');
reset role;

-- ================================================================ cancel_my_claim
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a6000000-0000-0000-0000-000000000014", "role": "authenticated"}', true);
select lives_ok($$ select public.cancel_my_claim() $$, 'the claimant withdraws his claim');
select is((select status::text from public.claims where id = (select id from ids where name = 'n4')),
  'cancelled', 'the withdrawn claim is cancelled');
select throws_ok($$ select public.cancel_my_claim() $$,
  'P0002', null, 'there''s nothing left to withdraw');
reset role;

select * from finish();
rollback;
