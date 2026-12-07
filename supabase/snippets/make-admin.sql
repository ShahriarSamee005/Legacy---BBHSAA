-- Make an account an admin (plan.md 0.7 / 1.8: the first admins are seeded by hand).
-- After the first admin exists, grant and remove admin in the app instead: /admin/admins (step 5.4,
-- admin_set_admin, with a reason in the audit log). This snippet is for the very first one.
--
-- 1. The person signs in to the app once (so their accounts row exists).
-- 2. Replace the email below with theirs. Don't commit real emails.
-- 3. Run it:
--    - local:  Supabase Studio http://127.0.0.1:54323 → SQL editor (after `pnpm db:start`).
--              `pnpm db:reset` wipes local accounts, so run it again after a reset.
--    - cloud:  Supabase dashboard → your project → SQL editor.
-- 4. Reload the app: "Admin" appears in the account menu and on /me.
--
-- It runs as the database owner, which is allowed to change accounts directly (the app itself
-- only changes accounts through functions, schema.md principle 6).

update public.accounts
set is_admin = true
where lower(email) = lower('first.admin@example.com')
returning id, email, is_admin;

-- Check who is an admin:
-- select email, display_name, status from public.accounts where is_admin order by email;
