# CLAUDE.md — Legacy

## Project
Mobile-first web app for one school's alumni football tournaments (Blue Bird High School Alumni
Association, Sylhet): one organisation, many tournaments, global admins, football only (futsal =
football). Every account creates a permanent football ID and a shareable card; teams are permanent
with changing squads; admins build tournaments and enter matches live from a phone. Stats,
standings, leaderboards and ratings are always derived from match events, never typed.
Public pages need no login.
App name: **Legacy** (wordmark LEGACY). Internal identifiers stay `bbhsaaft` (package name, Supabase
project id, folders, branches).
Stack: Next.js (App Router, TS, `proxy.ts`) + Tailwind 4 + shadcn/ui + Motion on Vercel; Supabase
(Postgres, Auth Google/Facebook, Storage, Realtime); all permissions enforced by RLS and
security-definer functions. Node 24, pnpm.
Hosting: free plans only (Supabase Free, Vercel Hobby, Sentry Developer). Don't add anything that
needs a paid plan.

## Specs (read the cited sections before every step; never build from memory)
- `plan.md` — phases, steps, gates, definition of done
- `docs/prd.md` — requirements, business rules, decided + open questions (section 10)
- `docs/appflow.md` — flows and routes
- `docs/schema.md` — database, functions, RLS, storage
- `docs/design.md` — UI, tokens, card behaviour
- `docs/card-mock.html` — the card reference (exact CSS to port)
- `docs/teckstack.md` — tools, architecture, free-plan limits
- `assets/brand/` — brand files (crest PNG; more to come)

### Which doc wins when they disagree
1. `prd.md` for behaviour, rules and permissions
2. `schema.md` for table, column, enum, function and bucket names, and RLS
3. `appflow.md` for routes and flows
4. Card: `card-mock.html` wins for CSS; `design.md` wins for behaviour. Other UI: `design.md`
5. `teckstack.md` for tools only
6. `plan.md` for scope and order
Any disagreement you notice: stop and report it. Don't pick one silently.

## How every step is run
1. One step = one focused session (or a few), on its own branch.
2. Start by naming the exact spec sections being implemented.
3. Database first: migration → RLS → functions → pgTAP tests → generate types → then UI.
4. Every step ends with its checks (tests + a manual check at phone width) before merging.
5. Spec changes go into the docs first, then into code.

## Definition of done (every step)
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` pass; pgTAP passes for any DB change
- [ ] E2E: the step's new or changed specs pass, plus any it clearly affects. The full
  `pnpm test:e2e` suite runs once per phase, before the phase is merged into `main` or its gate
  is run (CI also runs it on every push)
- [ ] Supabase types regenerated after migrations
- [ ] RLS: a test proves the wrong user **can't** do it, not just that the right user can
- [ ] Works at 360 px wide, in dark and light
- [ ] No console errors; loading, empty and error states exist
- [ ] Any new component added to `/dev/design`
- [ ] Docs updated if behaviour changed

## Branches
`phase-<n>/<step>-<short-slug>`, e.g. `phase-1/1.3-identity-schema`. Never work on `main`.

## Commands
- Install: `pnpm install` (Node 24, see `.nvmrc`)
- Dev server: `pnpm dev` (http://localhost:3000)
- Production build: `pnpm build`, then `pnpm start`
- Typecheck: `pnpm typecheck` (generates Next route types, then `tsc --noEmit`)
- Lint: `pnpm lint` (ESLint 10 CLI, flat config in `eslint.config.mjs`)
- Format: `pnpm format` (write) · `pnpm format:check` (CI)
- Unit tests: `pnpm test` (Vitest, `src/**/*.test.ts`) · `pnpm test:watch`
- E2E: `pnpm test:e2e` (Playwright, `e2e/`, 360 px viewport; first time: `pnpm exec playwright install chromium`)
- Card images locally (story / link preview, step 4.5): once, `pnpm exec playwright-core install chromium`
  (the renderer's own pinned Chromium; separate from the e2e one)
- Visual card test: `pnpm test:visual` (runs `e2e/visual/` inside the official Playwright Docker image;
  needs Docker Desktop; `pnpm test:visual --update-snapshots` remakes the baseline from `docs/card-mock.html`)
- Lighthouse (public pages, mobile, 90+ in every category): `pnpm build && pnpm start`, then `pnpm lighthouse`
  in another terminal (needs local Supabase with the seed; `LIGHTHOUSE_BASE_URL` for another address;
  HTML reports in `test-results/lighthouse/`). The axe accessibility check runs inside `pnpm test:e2e`
- Local Supabase (needs Docker Desktop running): `pnpm db:start` · `pnpm db:stop` · `pnpm db:reset` (re-applies
  migrations and loads `supabase/seed.sql`, local-only sample data; it also wipes local accounts, so sign in again)
- DB tests (pgTAP): `pnpm db:test` (`supabase/tests/database/*.test.sql`)
- New migration: `pnpm supabase migration new <name>` (writes to `supabase/migrations/`)
- Regenerate types: `pnpm db:types` (writes `src/types/database.ts`; run after every migration)
- Supabase CLI: run as `pnpm supabase …` (installed as a dev dependency; config in `supabase/config.jsonc`)
- Local sign-in: `pnpm db:start`, then `pnpm dev`, open http://localhost:3000/login (localhost, not
  127.0.0.1) and use Google or Facebook. Needs `supabase/.env` with the Google and Facebook client
  ids/secrets (`.env.example` lists the names) and the redirect URI
  `http://127.0.0.1:54321/auth/v1/callback` on both the Google client and the Facebook app (if
  Facebook refuses it, test Facebook on the deployed site). `.env.local` points the app at local
  Supabase, so development never touches the cloud project.
- Backups (step 5.7): `pnpm db:backup` dumps the linked cloud project into `backups/` (git-ignored: personal
  data); `pnpm db:backup --local` dumps local Supabase; `pnpm db:restore-local backups/<folder> --yes` loads a
  dump into local Supabase (wipes it first). Runbook: `docs/operations.md`.
- Make yourself admin (local or cloud): sign in once, then run `supabase/snippets/make-admin.sql`
  with your email in the Supabase SQL editor (local Studio: http://127.0.0.1:54323).
- Going live: the checklist in `docs/teckstack.md` 11 ("Go-live checklist").

## Hard rules
- **Work locally only.** Never push, open PRs, use the `gh` CLI, or touch GitHub in any way.
  The user does all remote git work.
- **Commit only when the user asks.** No Claude/AI co-author or attribution lines in commits
  or PR text.
- **Ask before changing files.** Start each step with a plan that lists the files
  you'll create, edit or delete. Once I approve it, you may change exactly those
  files without asking again. Ask before touching anything not on the list, and
  always ask before deleting anything.
- **If the code needs something the spec doesn't say, stop and ask.** Spec changes go into the
  docs first, then into code.
- **Stay inside the current step's scope.** Note anything out of scope; don't build it.
- Never put secrets in the repo; `.env.example` holds variable names only. Never expose the
  Supabase secret key to the browser or through `NEXT_PUBLIC_*`. Don't use the legacy
  `anon` / `service_role` keys.
- Users never update rows directly: writes go through functions (`schema.md` principle 6).
- Before using a Next.js API, check the docs for the installed version in
  `node_modules/next/dist/docs/` (Next 16.4 differs from older guides).
- Phone numbers never appear in public pages, URLs or API responses.
