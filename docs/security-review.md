# Security review — Legacy

Step 5.6 (`plan.md`), run 2026-12-08 against the local database (all migrations through
`20261218100000_rate_limits.sql`) and a production build. **Re-run it against production at Gate 5**
(`plan.md` Gate 5: "All Gate 1–4 checks re-run on production"), using the SQL at the end in the
Supabase SQL editor.

Most of these checks also run on every `pnpm db:test` as
`supabase/tests/database/064_security_invariants.test.sql`, so a later migration that opens a hole
fails the tests. When a change is meant (a new table admins write directly, a new public helper),
update `schema.md` 7 / 8 and that test together.

## Checklist

| # | Check | How | Result (2026-12-08, local) |
|---|---|---|---|
| 1 | Row-level security on every table | `pg_class.relrowsecurity` for `public` tables · pgTAP `064` | ✅ every table |
| 2 | Visitors (`anon`) write nothing | table grants · pgTAP `064` | ✅ no insert / update / delete grants |
| 3 | Signed-in users write directly only where `schema.md` 7 says | table and column grants · pgTAP `064` | ✅ `tournaments`, `tournament_teams`, `stages`, `groups`, `group_teams`, `tournament_awards` (admin RLS) and `rating_config.weights`; everything else through functions |
| 4 | Every `security definer` function pins `search_path` | `pg_proc.proconfig` · pgTAP `064` | ✅ |
| 5 | Visitors can run only read-only helpers; `private` is closed to them | `has_function_privilege` · pgTAP `064` | ✅ 13 helpers (`is_admin`, `match_visible`, `group_standings`, …); no `private` function. The `private` storage helpers are executable by signed-in users (storage policies need them) but the Data API exposes only `public` |
| 6 | The wrong user can't call each function | pgTAP `011`–`063` (1 100+ assertions: player vs admin, blocked admin, other team's captain, deleted person) | ✅ |
| 7 | Views apply the reader's RLS | `security_invoker` · pgTAP `064` | ✅ all 7 stats views |
| 8 | Private data is private | RLS on `accounts` (self, admin), `people_private` (self, admin), `blocked_emails`, `audit_log` (admin), `profile_reports` (reporter, admin); `operation_keys` has no policy at all · pgTAP `011`, `057`, `063` | ✅ |
| 9 | Storage buckets | `storage.buckets` · pgTAP `064` | ✅ six buckets, all 10 MB with an image type list; only `team-sheets` is private |
| 10 | Storage write rules | policies on `storage.objects` · pgTAP `013`, `024`, `040`, `055`, `065` | ✅ own folder / team managers / admins as `schema.md` 8; `generated-cards` server-only |
| 11 | The secret key stays on the server | `lib/supabase/admin.ts` (`server-only`, `SUPABASE_SECRET_KEY`, no `NEXT_PUBLIC_`), its only user is the card renderer; `grep -r sb_secret .next/static` | ✅ the client bundle holds only supabase-js's key-prefix check, never a key |
| 12 | Phone numbers never leave self / admin | `people_private` is read only by `/me` (own, RLS) and the admin edit / merge screens; public queries, the card render page and `/api/card/*` never select it · pgTAP `011` | ✅ |
| 13 | Abuse limits | `report_profile`: 10 per account per 24 h (`54000`); storage insert policies: 10 files per hour per folder of `avatars`, `team-logos`, `team-jerseys`; admins exempt · pgTAP `065` | ✅ added in this step |
| 14 | HTTP headers | `curl -I` on any page | ✅ `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, no `X-Powered-By` |
| 15 | Blocked accounts can't write | `is_active()` in every write function and policy; `proxy.ts` signs them out within 60 s · pgTAP `011`, `016`, `062` | ✅ |

## Not done here (on purpose)

- **Full Content-Security-Policy** (script and connect sources): step 5.7, together with Sentry and
  the production domain.
- **Card image renders** (`/api/card/{id}/story.png`, `og.png`) are public and run Chromium on the
  first request per `card_version`; later requests are cached files. Abuse is bounded by the
  number of people and their card versions. Revisit if Vercel usage shows otherwise.
- **Supabase Auth's own limits** (sign-in attempts, OTP) are Supabase's defaults.

## SQL to re-run on production

```sql
-- 1. tables without RLS (expect none)
select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

-- 2–3. write grants for app roles (expect only the admin tournament tables, authenticated)
select grantee, table_name, string_agg(privilege_type, ',' order by privilege_type)
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
  and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
group by 1, 2 order by 2, 1;

-- 4. definer functions without a pinned search_path (expect none)
select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'private') and p.prosecdef
  and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%');

-- 5. functions visitors can run (expect the 13 read-only helpers)
select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE') order by 1;

-- 9. buckets
select id, public, file_size_limit, allowed_mime_types from storage.buckets order by id;
```
