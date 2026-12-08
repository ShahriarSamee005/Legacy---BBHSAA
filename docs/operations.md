# Operations — Legacy

How production is run (step 5.7, `plan.md`). Production = **Vercel** (`legacy-bbhsaa.vercel.app`,
functions in Seoul) + **Supabase Cloud** (Free plan, Seoul). Everything here is done by the project
owner in dashboards or on his own machine; the code never touches production by itself.

## 1. Deploying a change

1. **Database first.** If the change adds files to `supabase/migrations/`, push them before the code
   that needs them is deployed. **Every command needs `--remote`**: this Supabase CLI targets the
   local database by default, so a plain `db push` changes nothing in production.
   ```
   pnpm supabase db push --remote --dry-run   # optional: lists what would be applied, applies nothing
   pnpm supabase db push --remote             # applies the missing migrations, never the seed
   ```
   `pnpm supabase migration list --remote` (optional, read-only) shows the cloud's migration history
   next to the repo's. All three may ask for the database password. The machine must be linked to
   the project, which is **once per machine** (`pnpm supabase link --project-ref <ref>`); this one
   already is (`supabase/.temp/project-ref`).
   Take a backup first (section 3) when a migration changes existing data.

   **Deployed the code first by mistake?** Pages that use the new tables or functions error until
   the database catches up; no data is touched (code can't change the schema). Run
   `pnpm supabase db push --remote` straight away and reload. The migrations are written to be safe
   under older code too (they add tables, functions and checks, and keep function signatures).
2. **Then the code**: merge into `main`; Vercel deploys it. Check `x-vercel-id` ends in `::icn1`
   (`teckstack.md` 11 "Function region").

## 2. One-time launch setup (step 5.7)

Do these once, in this order. They complete the go-live checklist in `teckstack.md` 11.

1. **Migrations**: push everything up to `20261218100000_rate_limits.sql` (section 1). Phase 5
   added `20261214…` (reports), `20261215…` (merge and edit), `20261216…` (completion),
   `20261217…` (admins and log) and `20261218…` (rate limits); Phase 4's must be there too.
2. **Sentry** (Developer plan, free): sign up at sentry.io; create an organisation (any name; its
   slug is `SENTRY_ORG`; data storage EU or US, either works) and a project, platform **Next.js**
   (its slug is `SENTRY_PROJECT`). **Skip the install wizard** (`npx @sentry/wizard`, or a prompt
   asking an AI to follow Sentry's setup instructions): the setup is already in the code, and the
   wizard would overwrite it. Copy the DSN (project → Settings → Client Keys (DSN)) and create an
   **Organization Token** (org Settings → Developer Settings → Organization Tokens) for the
   source-map upload; it's shown only once.
3. **Vercel → the project → Settings → Environment Variables**:
   | Name | Value | Environments |
   |---|---|---|
   | `NEXT_PUBLIC_SENTRY_DSN` | the DSN | Production, Preview |
   | `SENTRY_AUTH_TOKEN` | the token | Production, Preview |
   | `SENTRY_ORG`, `SENTRY_PROJECT` | your Sentry org and project slugs | Production, Preview |
   | `CRON_SECRET` | a long random string, e.g. `node -e "console.log(crypto.randomUUID()+crypto.randomUUID())"` | Production |
   | `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → a **secret** key (`sb_secret_…`); server only, never `NEXT_PUBLIC_` | Production, Preview |

   Without `SUPABASE_SECRET_KEY` the story and link-preview card images (step 4.5) answer 500 and
   **Share to story** says "Couldn't make the card" (found on the live site 2026-12-08).
   Redeploy afterwards (env changes apply to new deployments).
4. **Vercel → Analytics → Enable**, and **Speed Insights → Enable** (both free on Hobby, both
   cookieless; the privacy page names them).
5. **Facebook app → Live** (`teckstack.md` 11, checklist item 5): until then only people with a
   role on the app can sign in with Facebook.
6. **Check it works**:
   - Keep-alive: `curl -i -H "Authorization: Bearer <CRON_SECRET>" https://legacy-bbhsaa.vercel.app/api/keep-alive`
     → `200 {"ok":true,…}`; without the header → `401`. Vercel → Settings → Cron Jobs lists
     `/api/keep-alive` daily at 21:00 UTC (03:00 in Dhaka).
   - Sentry: on the live site open the browser console and run
     `setTimeout(() => { throw new Error("Sentry test") })`; the error appears in Sentry within a
     minute (sent through `/monitoring`, so ad blockers don't stop it).
   - Headers: DevTools → Network → any page has `Content-Security-Policy-Report-Only`,
     `X-Frame-Options: DENY` and the others from `docs/security-review.md` #14.
   - `/privacy` and `/data-deletion` open without signing in.
7. **First backup**, and a test restore on your machine (section 3). Gate 5 asks for both.

## 3. Backups (Supabase Free has none)

**When:** weekly while tournaments run, the day before each tournament, and before pushing a
migration that changes existing data.

**How** (on your PC, with Docker Desktop running: the Supabase CLI runs `pg_dump` in a container):
```
pnpm supabase link --project-ref <ref>   # once per machine (already done on this one)
pnpm db:backup                           # writes backups/<date>_<time>/ (UTC time)
```
The folder has `roles.sql`, `schema.sql` and `data.sql`. **It contains players' emails and phone
numbers**: `backups/` is git-ignored; copy each backup to somewhere private (an external drive, a
private cloud folder), keep the last eight or so, and delete older ones. Photos, logos and other
Storage files are **not** in the dump (the database only holds their paths); download a bucket from
the Supabase dashboard if you need a copy of the files too.

**Test a restore** (needs `pnpm db:start`):
```
pnpm db:restore-local backups/<folder> --yes
```
It wipes local Supabase (sample data and local logins), re-applies the migrations without the seed,
and loads the backup's data (public tables, logins, storage records). It prints the counts of
accounts, people, teams, matches and events: compare them with the cloud project's Table editor.
Local sign-ins afterwards use the restored accounts (sign in again; sessions aren't restored).
Tried on 2026-12-08 with a dump of local Supabase: every count came back the same.

**Full restore into a new cloud project** (if the project were lost): create a project, then follow
Supabase's "Restore a backup" guide with the three files (`roles.sql`, `schema.sql`, then `data.sql`
with `session_replication_role = replica`), set the env vars and redirect URLs again (`teckstack.md`
11), and redeploy.

**Later:** a scheduled GitHub Action could take the weekly dump automatically (kept as a private
build artifact for up to 90 days). It's not used yet because the dump would then sit in GitHub with
personal data in it, and the workflow would need the database password as a repository secret
(`plan.md` "Later").

## 4. Keeping the database awake

Supabase Free pauses a project after 7 days without activity. The Vercel cron calls
`/api/keep-alive` once a day, which runs one tiny read. Check it now and then: Vercel → Settings →
Cron Jobs → `/api/keep-alive` → logs (a `500` means the read failed; a `401` means `CRON_SECRET` in
Vercel doesn't match). If the project paused anyway: Supabase dashboard → the project → **Restore**,
wait until it's up, then open the site.

## 5. Errors and monitoring

- **Sentry** collects server and browser errors (no personal data: no emails, phones, cookies,
  request bodies or query strings). The Developer plan allows 5 000 events a month and one user.
  Turn on email alerts for new issues (Sentry → Alerts).
- **Vercel Analytics / Speed Insights**: page views and real-user load times.
- **Content-Security-Policy** is **report-only** for now: the browser reports to Sentry what the
  policy would have blocked, and blocks nothing. During the dry run (step 5.8), look in Sentry for
  CSP reports. If there are none, or only from browser extensions, switch it on: in `next.config.ts`
  rename the header `Content-Security-Policy-Report-Only` to `Content-Security-Policy` (keeping
  `frame-ancestors 'none'`, which is already enforced).

## 6. If you add a domain later

The app runs on `legacy-bbhsaa.vercel.app` (decided 2026-12-08: free). A domain needs no code
change: add it in Vercel → Domains; set `NEXT_PUBLIC_APP_URL` to it (Production); Supabase →
Authentication → URL configuration: Site URL and redirect `https://<domain>/auth/callback`; Google
OAuth client: the new JavaScript origin; Facebook app: App domain, Privacy Policy and data deletion
URLs. Then redeploy and sign in once with each provider.
