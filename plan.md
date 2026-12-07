# Build Plan — Legacy

> How we build it: phase by phase, step by step, with a **gate** (a checklist that must pass) at the end of every phase.
> Specs (all in `docs/`): `prd.md` (what) · `appflow.md` (flows + routes) · `schema.md` (database) · `design.md` (UI + locked card) · `teckstack.md` (tools).
> Card reference: **`docs/card-mock.html`** (the mock wins for card CSS; `design.md` wins for card behaviour). More card references may be added later.
> Brand assets: `assets/brand/` (crest PNG for now; SVGs, bird mark and football icons to be provided).
> Hosting: **free plans only** (Supabase Free, Vercel Hobby, Sentry Developer). See `teckstack.md` 11.
> Priority: **polished over fast**. No phase starts until the previous gate passes.

---

## Overview

| Phase | Goal | Size | Ends when |
|---|---|---|---|
| **0. Setup** | Accounts, keys and open decisions sorted before any code | S | Every service is created and every open question is answered |
| **1. Foundation + identity** | A player can sign in, create his football ID, add a card photo, and see his card | L | Sign-up works on real phones, blocked emails stay out, RLS tests pass |
| **2. Teams + squads** | Owners register teams, captains manage squads, players accept invites and claim profiles | L | The full register → approve → captain → invite → claim scenario passes |
| **3. Tournaments + match day** | Admins build tournaments and run matches from a phone | XL | A simulated mini tournament is entered and checked by hand |
| **4. Stats + cards + sharing** | Everything calculated, standings and leaderboards live, cards shareable | L | Numbers match hand calculations; card matches the reference; sharing works on Android and iPhone |
| **5. Polish + launch** | Safety, admin tools, quality and a real dry run | M | Admins run a real friendly match without help; launch checklist done |
| Later | AI team-sheet scan, past data, cricket, notifications | — | — |

Sizes: S ≈ a few sessions · M ≈ 1 week · L ≈ 2 weeks · XL ≈ 3 weeks (part-time, rough).

```mermaid
flowchart LR
    P0[0 Setup] --> P1[1 Foundation + identity]
    P1 --> P2[2 Teams + squads]
    P2 --> P3[3 Tournaments + match day]
    P3 --> P4[4 Stats + cards + sharing]
    P4 --> P5[5 Polish + launch]
    P5 --> L[Later]
```

---

## How every step is run

1. **One step = one focused Claude Code session** (or a few), on its own branch: `phase-1/1.3-identity-schema`.
2. The prompt points at the exact spec sections (e.g. "`schema.md` 4.1, `prd.md` 6.5"). No building from memory.
3. **Database first**: migration → RLS → functions → pgTAP tests → generate types → then UI.
4. Every step ends with its **checks** (tests + a manual check on a phone-width screen) before merging.
5. **Spec changes go into the docs first**, then into code. If the code needs something the spec doesn't say, stop and update the spec.

### Definition of done (every step)
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` pass; pgTAP passes for any DB change
- [ ] Supabase types regenerated after migrations
- [ ] RLS: a test proves the wrong user **can't** do it, not just that the right user can
- [ ] Works at **360 px** wide, in **dark and light**
- [ ] No console errors; loading, empty and error states exist
- [ ] Any new component added to `/dev/design`
- [ ] Docs updated if behaviour changed

---

## Phase 0 — Setup (no app code)

**Goal:** remove every blocker before coding starts.

| # | Task | Notes |
|---|---|---|
| 0.1 | GitHub repo, branch protection on `main`, PR template with the definition of done | |
| 0.2 | Supabase: **dev = local Supabase CLI** (needs Docker Desktop); **one free cloud project for prod**. The second free project slot is optional, for staging | Prod region: **ap-northeast-2 (Seoul)**, Postgres 17 (local CLI matches: `major_version: 17`). Free plan: no backups, pauses after 7 days idle (see 5.7) |
| 0.3 | Vercel project (Hobby, non-commercial) linked to the repo; preview deployments on PRs | |
| 0.4 | **Google OAuth** client (consent screen, redirect URLs for local, preview, prod) | |
| 0.5 | **Facebook app** (Facebook Login, `email` permission) | Facebook needs a **privacy policy URL** and a **data deletion instructions URL** before going live: write two simple pages now |
| 0.6 | Sentry project (Developer, free); `.env.example` with variable names only (Supabase **publishable** / **secret** key names, `teckstack.md` 11) | |
| 0.7 | Answer the open questions (`prd.md` 10) | Decided: owner powers, position, first admins seeded by hand, pending claims, app name (**Legacy**; code renamed in `phase-1/1.2a-rename`). Still open: end-of-tournament awards list (TBD), SVG logos (later). First admins' emails needed by step 1.8 |
| 0.8 | Get assets into `assets/brand/` | Crest PNG done (extracted from the mock). Still needed: SVG crest, bird mark, football icons |

### Gate 0
- [ ] Prod Supabase project exists; keys stored outside the repo (`.env`, later Vercel env)
- [ ] Google sign-in configured (Google Cloud client + Supabase provider + Supabase redirect URLs)
- [ ] Privacy policy and data deletion pages drafted
- [ ] Open questions answered and written into `prd.md`

**Deferred items (Phase 1 may start without them; each must be done by its deadline):**

| Item | Deadline | Why |
|---|---|---|
| Facebook app + Supabase provider | before step **1.9** | 1.9 builds Facebook sign-in (1.4 is Google only) |
| Vercel project + env keys | in step **1.9** (before **Gate 1**) | real-phone testing and OAuth redirects need a deployed URL |
| Local Supabase CLI running | in step **1.1** | installed there as a project dev dependency |
| Sentry project | before step **5.7** | error monitoring is turned on at launch prep |
| End-of-tournament awards list | before step **5.3** | only the completion screen needs it |

---

## Phase 1 — Foundation + identity

**Goal:** a player signs in, creates his football ID, adds a card photo and sees his card (with placeholder stats). Admins can stop fake or abusive profiles.
**Specs:** `prd.md` 5.1, 5.2 (P1, P5, P8–P10), 6.5 · `appflow.md` 2, 2a, 13 · `schema.md` 4.1, 6, 7, 8 · `design.md` 2–9, 13 · `teckstack.md` 3, 7, 9.

| # | Step | What's built | Size |
|---|---|---|---|
| 1.1 | **Project scaffold** | Next.js (current major, pinned) + TS + Tailwind 4 + shadcn/ui; **Node 24** pinned (`.nvmrc` + `engines`; also set Node 24 in Vercel project settings), pnpm; folder structure from `teckstack.md` 3.6; tokens + fonts from `design.md` 13.1; `next-themes` (dark default); **ESLint 10 flat config** (`pnpm lint` runs ESLint directly, not `next lint`) + Prettier; Vitest, Playwright, pgTAP; Supabase CLI local; GitHub Actions CI | M |
| 1.2 | **App shell + design basics** | AppShell, TopNav, BottomNav, PageHeader, ThemeToggle, EmptyState, skeletons, brand components (crest, bird mark, wordmark, stripe pattern); `/dev/design` page | M |
| 1.3 | **Identity schema** | Migration: enums, `accounts` + sign-up trigger (no-email, blocklist and duplicate-email rules; never raises), `blocked_emails`, `people` (+ soft delete), `people_private` (phone), `football_profiles` (+ card photo fields), `claims` (table only), `audit_log`, `app_timezone()`; helpers `is_admin()`, `is_active()`, `my_person_id()`; RLS with **self-edits through functions only** (`update_my_profile`; no direct updates on `accounts`, `people`, `football_profiles`); `card_version` bump triggers for profile fields; `avatars` bucket + policies; pgTAP | M |
| 1.4 | **Sign-in (Google)** | Supabase Auth with **Google only** (Facebook arrives in 1.9), automatic identity linking, `@supabase/ssr` 0.12.x in **`proxy.ts`** (Next 16 replaced `middleware.ts`) with the account-status check, login page, auth callback that handles **any** provider error generically (incl. "no email"), `BlockedScreen` for every `blocked_reason` (`no_email`, `blocklisted`, `duplicate_email`, an admin's block) and for a missing account row (`schema.md` 4.1), all states on `/dev/design`. Built so Facebook is a config entry plus one button: **one list of sign-in providers**; **no Facebook button until 1.9**. **Local sign-in:** decide and document how to sign in against local Supabase, i.e. Google OAuth configured in `supabase/config.jsonc` with a redirect to `localhost` (a localhost redirect URI on the Google client), so seeded users from 1.5 can actually be used | M |
| 1.5 | **Football ID + profile** | Onboarding (create path only; the claim search arrives in 2.6): **every account creates a football ID** (owners too; position required; optional phone), `create_football_id`, `/me` edit (incl. phone) via `update_my_profile`, public `/players` list (everyone with a football ID) + `/players/[id]` profile (info only, no stats yet); **local-only `supabase/seed.sql`** with sample people and football profiles so `/players` has data in development (never run against prod) | M |
| 1.6 | **PlayerCard component** | Port `card-mock.html` into `PlayerCard` + `card.css` exactly (`design.md` 8; the mock wins on CSS); all states from 8.8; placeholder stats; on `/dev/design` in every position and state | M |
| 1.7 | **Card photo step** | `CardPhotoStep`: MediaPipe face detector + segmenter (lazy-loaded, self-hosted models), auto-fit to the head zone, `react-easy-crop` adjust, "Keep original background" toggle, warnings; upload original + cut-out (Sharp re-encode on the server); `set_card_photo` | L |
| 1.8 | **Admin basics** | First admin seeded by SQL; `/admin` shell; `/admin/people` with Remove photo, Delete profile + block email, Unlink + block email (`admin_*` functions, **Phase 1 version**: only the identity tables exist yet; they are extended in 2.1 for memberships and captain/owner links, 3.2 for the match-history check, 5.1 for resolving reports; see `schema.md` 6); `/admin/blocked` with Unblock; audit triggers | M |
| 1.9 | **Facebook sign-in + Vercel** | Facebook app (Facebook Login, `email` permission) and the Supabase Facebook provider; the **Facebook button** (one entry in the providers list); **Vercel project** (Legacy-based name) with env keys; OAuth redirect URLs for the deployed URL (Supabase URL configuration, Google and Facebook clients); public **`/privacy`** and **`/data-deletion`** pages from `docs/legal/` (Facebook needs both URLs to go Live) | M |

**Not in this phase:** teams, claims, stats, sharing, reports (5.1).

### Gate 1
Passed 2026-12-01: real-device checks on the live site (`legacy-bbhsaa.vercel.app`) by the project owner; automated checks as noted.

- [x] Sign up with **Google** and with **Facebook** on a real Android phone and a real iPhone (on the live site, 2026-12-01)
- [x] Same email via both providers → **one** `auth.users` row with two identities (check in Supabase); a second profile can't be created
- [x] If linking ever produces a second user with the same email, the trigger blocks it cleanly (no sign-up crash) (pgTAP `010_signup_trigger`, `016_admin_moderation`; live linking merged the accounts as intended)
- [x] A Facebook login with no email (phone-only account) ends on the "use Google" screen, whether Supabase rejects it at the callback or the trigger blocks it
- [x] Admin deletes a test profile → the profile disappears everywhere, its email **can't sign in again**; unblock → sign-in works again
- [x] Unlink + block on a profile keeps the profile (unclaimed) and blocks the email
- [x] Photo step: a normal selfie, a far-away full-body shot, a group photo, no face (a back view), a tiny photo, and a busy background. Each gives a usable card or a clear fallback
- [x] `PlayerCard` side by side with `card-mock.html`: same layout, sizes and colours (step 1.6: 0.2–0.3% pixel difference, all glyph edges; plus the agreed plate-line exception, `design.md` 8)
- [x] RLS tests: a user can't edit another person's profile or see another person's phone number; a blocked account can't write anything (pgTAP `011`–`016`)
- [x] Phone numbers never show up in public pages or API responses

---

## Phase 2 — Teams + squads

**Goal:** owners register teams; admins approve; captains run squads; players accept invites and claim profiles that captains made for them.
**Specs:** `prd.md` 4, 5.3, 6.1, A3, A4 · `appflow.md` 3–6, 10, 12 · `schema.md` 4.2, 6, 7, 8 · `design.md` 3.4, 10.2, 10.6, 11.3.

| # | Step | What's built | Size |
|---|---|---|---|
| 2.1 | **Teams schema** | `teams` (colour, logo, jersey; all optional), `team_members` (one-team-per-sport index, jersey uniqueness), `invites`; buckets `team-logos`, `team-jerseys`; helpers `is_team_owner()`, `is_team_captain()`, `can_manage_team()`; extend the `avatars` storage rules so team managers can add photos for unclaimed players on their team; all team functions from `schema.md` 6 (incl. `update_team`, `admin_create_person`, `set_player_position`); extend the `admin_*` functions for memberships and captain/owner links; `card_version` bump triggers for team and membership changes; RLS; pgTAP | L |
| 2.2 | **Register a team** | `/teams/register` (needs a football ID first): `ImageUpload` (logo, jersey; optional), `TeamColorPicker` with eyedropper + computed text colour (optional, default colour), live preview; pending state | M |
| 2.3 | **Admin approvals + create team** | `/admin` queue (pending teams), approve/reject with reason (`ApprovalItem`); `/admin/teams` (status filter) incl. create team for an owner (existing person via `PersonSearch`, or new unclaimed owner via `admin_create_person`) | M |
| 2.4 | **Team + owner pages** | `/teams`, `/teams/[id]` (header with colour accent and jersey, squad by position), `/owners/[id]`; `TeamBadge`, `TeamColorBar`, `PositionChip` | M |
| 2.5 | **Squad management** | `/teams/[id]/manage`: Team tab (owner/admin edit every team field, add logo/jersey/colour later), squad list, inline jersey numbers, make captain, change position, remove, **Add player not on app** (with duplicate check + optional card photo), **Invite player** (free agents only), cancel invites; `/me/invites`, `/me/teams`; player **Leave team** | L |
| 2.6 | **Claims** | Onboarding step 1 ("Has someone already added you?") + `PersonSearch` (built in 2.3 for the owner search); `submit_claim`, `review_claim` (refuses if the account already has a person); creating an ID while a claim is pending shows the confirm dialog (the database already cancels the claim since 1.5); claims tab on the manage page + admin queue; `/me/claims` (incl. cancelled) | M |
| 2.7 | **Profile updates** | Player profile shows current team + previous teams (from membership history); card shows the real team logo/name | S |
| 2.8 | **Phone fixes** | From the first phone test: Vercel functions in `icn1` next to Supabase (`vercel.json`); independent reads run together and per-request account reads are cached; instant filter feedback (active state on tap, list dims while loading) on `/players` and `/admin/teams`; `PageHeader` actions wrap so `/me` no longer scrolls sideways; e2e: no sideways scroll at 360 px on the main pages | S |
| 2.9 | **Sign-in fixes** | From the Gate 2 run: onboarding shows "Signed in as {email}" and **Sign out** on every screen (a phone user without a football ID had no way to sign out); Google sign-in always shows the account chooser (`prompt=select_account`) | S |

**Decided 2026-12-07 (step 2.9):** found in the Gate 2 run on the live site. Onboarding header rules in `appflow.md` 2 ("Who is signed in") and `design.md` 11.2; the per-provider sign-in parameter in `teckstack.md` 9. Facebook keeps its default (no forced password). Also from the phone pass: a team logo or jersey picked on Register or on the Team tab was **silently dropped** when the form was saved before tapping "Use this square"; saving now uses the open crop (`design.md` 10.6), and the Team tab's "Saved ✓" reads as a success message. The duplicate-check button showing only the first name ("None of these, add Gate") is intended; claimants who share a Google name stay indistinguishable to captains (emails are admin-only, step 2.6).

**Decided 2026-12-02 (step 2.8):** added after the first phone test. Region and fetching rules in `teckstack.md` 11 ("Function region"); filter feedback and header wrapping in `design.md` 11.5. The `/players` search uses `next/form` (client navigation, no full reload); the batch and team selects no longer submit the form. Branch cut from `phase-2/gate-2`, so it carries the `/admin` jersey-photo fix.

**Decided 2026-12-01 (step 2.7):** profile teams are read from `team_members` (no database change; the `v_player_teams` view still arrives in 4.1). **Current team**: linked badge + name; **previous teams**: linked badge chips, names only, most recently left first, never repeating the current team. Teams hidden from the public (archived) drop out, as RLS hides them (no archive function exists yet). The card on `/me` and the onboarding photo step shows the current team (name, short name, logo, colour) or the free-agent state; the card on the public profile still arrives in 4.4. `/players` gets the **team filter** (a select of active teams, current squad only, `?team=<id>`) and a team badge on each row.

**Decided 2026-12-01 (step 2.6):** the onboarding claim search lists **unclaimed** profiles only, by name with an optional **batch** filter. Claiming a profile with no football profile (an admin-made unclaimed owner) asks for a **position**, stored on the claim (`claims.position`); approval creates the football profile. The claimant can **withdraw** a pending claim (`cancel_my_claim`). Reviewers read their queue through `reviewable_claims(team_id)` (captains can't read `accounts`): login name + message for all, login email for admins only. Nobody reviews his own claim. A rejected claim shows above the search on `/onboarding`; the approved status on `/me/claims` is the "notification". Create form moves to `/onboarding?step=create`. Specs: `prd.md` 10, `appflow.md` 2–3, `schema.md` 4.1, 6, 7.

**Decided 2026-12-01 (step 2.5):** the **duplicate check** before adding an unclaimed player (`appflow.md` 6b) lists people in the **same batch** whose name shares a word of 3+ letters with the new name (case-insensitive; no batch given → name words only); no database change. `/teams/[id]/manage` opens for a **pending** team too (owner and admin), with only the **Team** tab usable; Squad and Invites say they're available after approval (invites and adding players need an active team). The **invites badge** ships in 2.5: a dot on **Me** in the bottom nav and the count in the avatar menu (`design.md` 10.1). The owner joins his own squad by inviting himself and accepting on `/me/invites` (`prd.md` T3), so no extra function. `/teams/[id]/manage` has no loading skeleton, so a non-manager gets a real 404. The **Claims** tab arrives in 2.6.

**Decided 2026-12-01 (step 2.4):** the team page's **Record** section shows an empty state ("No matches yet") until matches exist (Phase 3/4). The **Manage** button ships in 2.4 for the owner, the captain and admins (`prd.md` 4: admins can manage any team); it leads to `/teams/[id]/manage`, built in 2.5. `/teams/[id]` shows **active teams only**: a pending, rejected or archived team is a 404 for everyone (requesters see the status on `/teams/register`, admins on `/admin/teams`). `/owners/[id]` is a 404 when the person owns no active team. Both pages keep their loading skeletons, so a missing team or owner shows the not-found page with `noindex` but an HTTP **200** status (Next sends the status when the skeleton streams; `/players/[id]` has no skeleton and returns a real 404). The `/players` **team filter** moves to 2.7.

**Decided 2026-12-01 (step 2.3):** `PersonSearch` is built in 2.3, since the admin's owner search needs it; 2.6 reuses it.

**Decided 2026-12-01 (before step 2.1):** a team's **short name is required** (3–4 letters), as `prd.md` T1 says; `schema.md` now has `teams.short_name` not null. The initials fallback (`design.md` 8.8, `teamInitials()`) stays only as a safety net.

### Gate 2 (scripted scenario, run on phones)
Passed 2026-12-07: the scenario was run on the live site (`legacy-bbhsaa.vercel.app`) at phone size (375 px) with four real accounts (admin + A, B, C, D), as "Gate Test FC" and "Gate Old Boys FC"; the project owner then checked the 2.8 and 2.9 fixes on an Android phone. Rehearsed first by `e2e/gate-2.spec.ts` (local). The run found three issues, all fixed and rechecked on the phone: `/admin` crashed on a team with a jersey photo (fixed before the run, `a09c067`); onboarding had no Sign out, and a team photo was dropped when saved with the crop still open (both step 2.9).

- [x] User A registers "Test FC" with logo, jersey and colour → admin approves → A is owner (the approval queue shows the jersey photo)
- [x] A makes player B captain; B adds unclaimed player C (with photo) and invites free agent D; D accepts (invite badge on Me; the photo step's preview shows the team)
- [x] D can't be invited by another team while in Test FC; after leaving, Test FC appears under his **previous teams** (and he can be invited again)
- [x] Real C signs up, finds his profile, claims it; **captain B approves**; C now edits his own profile and keeps his photo (batch filter found only his profile; the captain saw no email; C's card keeps the photo and team)
- [x] Admin creates "Old Boys FC" for an unclaimed owner; captain runs it without the owner ever logging in (D captained it and added a player past the duplicate check)
- [x] Jersey numbers can't clash within a squad; a captain can't touch another team (RLS test) ("Jersey number 7 is already taken"; a real 404 on the other team's manage page; pgTAP `021`–`023`)
- [x] Team colours: a very dark and a very light team colour both stay readable (text colour + outline rule) (`#0B1020` gets the outline in dark mode; `#FFF4B0` uses navy text; checked in dark and light)

**Still open after Gate 2** (none blocks Phase 3):
- iPhone Safari pass on a real iPhone
- Step 2.9's Google account chooser, checked on a phone (sign out, Continue with Google, switch accounts)
- Google Cloud **Branding** (app name Legacy + logo, brand verification) so the account chooser says "Legacy", not the Supabase address
- Remove the Gate 2 test data from production ("Gate Test FC", "Gate Old Boys FC", "Gate Player C", "Gate Old Hand", "Gate Absent Owner", D's "ConnectArena App" profile, B's captaincy); B, C and D are the owner's real accounts, so decide what to keep first

---

## Phase 3 — Tournaments + match day

**Goal:** admins set up any tournament format and run every match from a phone, even on weak mobile data.
**Specs:** `prd.md` 5.4, 5.5, 6.2, 6.3 · `appflow.md` 7, 8 · `schema.md` 4.3, 4.4, 6, 9 · `design.md` 10.5, 10.7, 11.4 · `teckstack.md` 4.3, 5.5, 6.

| # | Step | What's built | Size |
|---|---|---|---|
| 3.1 | **Tournament schema** | `tournaments`, `tournament_teams`, `stages`, `groups`, `group_teams`; RLS (public unless draft); pgTAP | M |
| 3.2 | **Match schema + functions** | `matches` (knockout links, `round_no`), `match_team_sheets`, `match_lineups`, `match_events`, `match_player_stats`, `match_awards`, `tournament_awards`, `operation_keys`; score trigger; `team-sheets` bucket; `save_team_sheet`, `copy_last_lineup`, `start_match` (also sets the tournament LIVE), `record_event`, `update_event`, `delete_event`, `cancel_match`, `finish_match` (winner + knockout advance; stats come in 4.1), `reopen_match` (blocked once the next knockout match has started); extend `admin_delete_profile` with the match-history check; idempotency; pgTAP for every rule | XL |
| 3.3 | **Tournament builder** | `/admin/tournaments` + stepper: details (incl. optional logo + banner) → settings → teams → stages/groups → fixtures (incl. TBD knockout slots + "winner goes to"; group → knockout slots filled **by hand**) → publish; `tournament-media` bucket | L |
| 3.4 | **Match console** | `/admin/matches/[id]`: `JerseySheetInput` (+ quick add, same as last match, sheet photo), `EventPad`, `PlayerPicker`, `MatchClock`, `FullTimeChecklist` (saves, who played, clean-sheet overrides, MOM, Best Defender, penalties), reopen with reason | XL |
| 3.5 | **Weak-connection safety** | Zustand console state; Dexie queue of pending operations with device-made keys; `SaveStatus` (Saving · Saved · Pending sync · Failed–Retry); nothing is lost on refresh or signal drop | L |
| 3.6 | **Public match pages** | `/tournaments`, `/tournaments/[slug]` (overview, fixtures, results, teams tabs), `/matches/[id]` (scoreboard, timeline, lineups) with **Realtime** (falls back to polling every ~15 s if the Realtime connection is refused; Free plan caps at 200 concurrent); home: live now, upcoming, recent results | L |

**Decided 2026-12-07 (step 3.1):** no tournament functions yet. `schema.md` 7 gives admins direct insert/update/delete on `tournaments`, `tournament_teams`, `stages`, `groups` and `group_teams` (the only tables with write policies; `is_admin()` is false for a blocked admin), so the data rules are constraints and triggers that bind admins too; the list is in `schema.md` 4.3 ("Rules enforced in the database"). RLS reads go through `tournament_visible()`, `stage_visible()`, `group_visible()`. The `tournament-media` bucket waits for 3.3 and the match-side rules (no delete once matches exist, status set `live` by `start_match`) for 3.2. No seed tournament yet; one arrives with the first page that shows it. pgTAP `030`–`031`.

**Decided 2026-12-07 (step 3.2):** fixtures are written through functions after all (`create_match`, `update_match`, `delete_match`, added to `schema.md` 6), so score, status, winner and the knockout slots are never set by hand; `update_match` and `delete_match` work on `scheduled` matches only. `save_team_sheet` works while `scheduled` **or** `live` (corrections after a reopen), refusing only to drop a player with events; it takes an optional `positions[]` for the **per-match position**. `copy_last_lineup` drops players who have left the squad (reported as `skipped`) and uses current jersey numbers. A level knockout match needs a shootout; a league match may not have one. `start_match` needs both teams known, both sheets, and a published tournament. `reopen_match` keeps the full-time entries and clears the winner, shootout and next-match slot. Console functions return jsonb and take an `operation_key`; a key is bound to its operation and account. The rules the triggers enforce are in `schema.md` 4.4 ("Rules enforced in the database"); audit actions in 4.6 ("Match actions"). Stats, ratings and `card_version` bumps stay in 4.1. pgTAP `032`–`038`.

**Decided 2026-12-07 (step 3.3):** the banner is a **16:9** crop at 1600×900 (the logo a 512 px square). **Publishing** needs at least 2 teams, a stage, a group in every league stage, 2+ teams in every group and a fixture; a trigger checks it (admins write the status directly) and `tournament_publish_problems()` feeds the checklist. Unpublishing works until the first match starts; only drafts can be deleted (their fixtures go with them). After publishing everything stays editable except: the **slug** (fixed), players on field and squad size (once a match has started), and a team with a fixture can't leave its group or the tournament. The slug is suggested from name and season with a `-2` suffix on a clash. Tiebreakers keep their default and aren't shown. The list page sits in a `(list)` route group so the builder's unknown ids stay real 404s. Rules in `schema.md` 4.3 ("Builder rules"), flow in `appflow.md` 7, layout in `design.md` 11.4. pgTAP `039`–`040`; e2e `admin-tournaments.spec.ts`. The local seed adds a published "Alumni Cup 2026" (a group of three and a TBD final) and a draft "Winter Sixes", so pgTAP `030` uses its own slugs.

**Decided 2026-12-07 (step 3.4):** the console is full-screen outside the admin shell: the admin pages moved into a `(main)` route group (URLs unchanged) and `src/app/admin/layout.tsx` keeps only the admin check. The clock's adjustment stays on the device. Clean sheets in the checklist follow `prd.md` 6.3 in the browser (`clean-sheets.ts`) and only differing choices are stored as overrides. A tap on a sheet row's position chip sets the position for that match. **Today's matches** joined the admin home (appflow.md 12). Every console write sends a fresh operation key. Confirm full time needs the score check, the shootout when needed and both awards. No database change. Flow in `appflow.md` 8, layout in `design.md` 10.7 and 11.4. e2e `admin-match-console.spec.ts` (sheets with a quick add, kickoff, goal with assist, own goal, an undone card, full time on penalties, the winner moving into the final, reopen); the e2e cleanup removes played tournaments with SQL inside the local container, since the 3.3 rules forbid deleting them. pgTAP `035`'s event-audit count is now scoped to its own match (other runs leave audit rows behind).

**Decided 2026-12-07 (step 3.5):** only **event writes** are queued on the device (`record_event`, `update_event`, `delete_event`, including Undo): Dexie table `operations` in the IndexedDB database `legacy-console`, keyed by the operation key, one entry per tap, mirrored into a Zustand store (`features/matches/offline/`). Team sheets, Same as last match, kickoff, full time and reopen need the server's verdict before the screen moves on, so they're sent straight away as before; one that gets no answer shows **Failed — Retry**, which resends it with the same key (teckstack.md 6.2 "first release does not need to be a fully offline application"). The queue sends one entry at a time, oldest first; no answer → retried after 2/4/8/16/30 s (and on `online`, on returning to the tab, or on tapping Pending sync); a refusal → the entry is marked failed and the rest carry on. A `23505` refusal for a key this device already sent counts as "still running on the server" and is retried, so the stored answer comes back. A Web Lock keeps two tabs from sending at once. Entries never sent (or refused) can be taken back; one already sent can't (the server may have it). The console page is refreshed only after the server answered (a refresh with no connection would swap the console for the browser's offline page). The header score stays the server's (teckstack.md 6.1). No service worker: opening or refreshing the console needs a connection, and the queue waits on the phone until then. TanStack Query and Sonner (teckstack.md 6.2) weren't needed: server data arrives through the page refresh and feedback is the `SaveStatus` plus inline messages. `record_event`'s server action now returns the new event id, and failures carry the database error code. The save status labels follow design.md 10.6 (appflow.md 8c said "Offline, retrying"; fixed there). No database change. Unit tests `offline/operations.test.ts`; e2e `admin-match-offline.spec.ts` (three events offline then saved once each, a lost answer replayed without a second row, a refresh with a queued write).

**Decided 2026-12-07 (step 3.6):** `matches` and `match_events` joined the Realtime publication (the only database change; pgTAP `041`). Pages treat a Realtime change as a signal and refresh from the server (`router.refresh()`), so the score shown is always the database's; the match page listens while the match is scheduled or live, the home page while a match is live or due today (each listener is one of the Free plan's 200 connections). The home subscribes to every `matches` change rather than `status = live`, which would miss a finish (schema.md 9 updated). If the channel errors, times out or closes, the page polls every 15 s and says so. Public reads leave drafts out explicitly (admins could read them through RLS), so public pages look the same for everyone; a draft's tournament or match shows the not-found page. The tournament page has Overview · Fixtures · Results · Teams for now; Standings and Leaderboards come with 4.3, Top scorers on home too. Detail pages keep their loading skeletons (like `/teams/[id]`), so an unknown slug or id shows the not-found page with status 200. Own goals show on the side of the team they count for in the public timeline. Times are Bangladesh time (`match-format.ts`). The Tournaments nav item now prefetches. Flows in `appflow.md` 11, layouts in `design.md` 11.1, new components in `/dev/design` ("Public match pages"). Unit tests `match-format.test.ts`; e2e `public-matches.spec.ts` (a visitor follows a tournament's tabs, a draft is not found, a goal in the console reaches the visitor's open match page through Realtime and home shows it under Live now; with the Realtime socket refused the page polls and still sees kickoff); `/tournaments` joined `no-sideways-scroll.spec.ts`.

### Gate 3 (simulated mini tournament)
Run 2026-12-07 on the live site (`legacy-bbhsaa.vercel.app`), following `docs/gate-3.md` step for step: Claude played it in the Claude desktop app's browser at phone width (375 px), signed in with the owner's admin account, with a second tab as the watching phone. Set up with `supabase/snippets/gate-3-setup.sql` (run on the cloud database through the Supabase CLI). Rehearsed first by `e2e/gate-3.spec.ts` (local). Every line passed except airplane mode, which that browser can't simulate; it stays open below. Results, checked in the cloud database: M1 KES 2–0 FAL, M2 HER 1–1 WRN (draw), SF1 KES 1–1 WRN (KES 4–3 on penalties), SF2 HER 2–1 FAL (after the reopen), Final KES 2–1 HER; no event recorded twice.

The run found one real problem: **the cloud database had none of the Phase 3 migrations**, so the live home page returned a 500 for every visitor. All six (`20261207100000` to `20261210100000`) were pushed with `supabase db push --remote` before the run. One browser artifact, not an app bug: while the Claude window was off screen, the event picker's closing animation froze and its invisible layer blocked the pad until a reload (the page drew no frames); with the window on screen (M1–M4) it never happened.

- [x] Set up 4 teams: 2 groups of 2 → semi-finals → final, with knockout links (the setup snippet; the group teams were placed into the semi-finals by hand in the builder)
- [x] Enter every match on a **phone**, including: own goal, red card, a sub who didn't play, a clean-sheet override, a knockout **draw decided on penalties** (at 375 px in the desktop app's browser, not a real phone: own goal and red card in M1, Kestrel Bench Sub "Didn't come on", Kestrel Right Back's clean sheet switched off, SF1 on penalties; the semi-finals and final used "Same as last match")
- [ ] Turn on airplane mode mid-match, record 3 events, turn it back on → all 3 saved **once** (no duplicates) (not run: the browser has no offline switch; the three events were entered online; covered locally by `admin-match-offline.spec.ts` and `gate-3.spec.ts`)
- [x] Refresh the console mid-match → nothing lost (the final's console was reloaded three times; every event and the score stayed)
- [x] Knockout winners move to the right slot **exactly once**; reopening a semi-final and changing the result moves the right team; reopening is refused once the final has started (Kestrels in as home, Falcons as away; reopening SF2 emptied the away slot and confirming the new result put the Herons there; SF1 showed "Final (match 5) has started, so this result can't be reopened." with Reopen greyed out)
- [x] A second phone watching `/matches/[id]` sees goals live within a few seconds (a second tab on the final's public page, subscribed through Realtime: LIVE, each goal and FULL TIME arrived within about 4–5 s without reloading)
- [x] Every score and winner checked against a hand-written sheet (the hand sheet in `docs/gate-3.md`, against the cloud database and `/tournaments/gate-3-cup?tab=results`)
- [x] Non-admins can't call any match function (RLS + function tests) (pgTAP `033`–`038`; the console is a 404 for non-admins, `admin-match-console.spec.ts`)

**Still open after Gate 3** (Gate 3 passes once the first is done):
- Airplane mode on a real phone: reopen the Final, record 3 events offline, check "Pending sync 3", go back online, check each is saved once, then delete them and confirm full time again (2–1)
- Enter at least one match on a real phone (the run used a phone-width browser)
- Remove the Gate 3 data from production with `supabase/snippets/gate-3-cleanup.sql` once it's no longer needed (it's public on `/tournaments` until then)
- Every later migration has to reach the cloud database (`supabase db push --remote`) with the deploy that needs it

---

## Phase 4 — Stats + cards + sharing

**Goal:** every number is calculated and shown; cards carry real ratings and stats and can be shared to stories.
**Specs:** `prd.md` 5.2, 5.4 (R6–R8), 6.2–6.4 · `appflow.md` 9, 11 · `schema.md` 4.6, 5 · `design.md` 7, 8, 10.3, 10.4 · `teckstack.md` 7, 10.

| # | Step | What's built | Size |
|---|---|---|---|
| 4.1 | **Stats engine** | Views `v_match_conceded`, `v_player_match_stats` (clean-sheet rule + overrides, wins incl. shootouts), `v_player_career_stats`, `v_player_tournament_stats`, `v_player_teams`, `v_standings` (**all tiebreakers incl. head-to-head in the database**), `v_leaderboards`; `rating_config`, `football_ratings`, `recalc_ratings` hooked into `finish_match` / `reopen_match`; `card_version` bumped for **every player in a finished or reopened match**; pgTAP + Vitest for every rating rule | L |
| 4.2 | **Player stats UI** | Profile `StatGrid`, per-tournament stats, recent matches, `FormGuide` | M |
| 4.3 | **Tables + leaderboards** | Standings tab (`StandingsTable` with tiebreakers), custom SVG `Bracket`, leaderboards tab with categories; home top scorers | L |
| 4.4 | **Live card** | `PlayerCard` with real rating ("NEW" under 3 apps) + the 6 position stats; card back (flip); reveal, tilt, twinkle (reduced-motion safe); card on player page + mini cards | M |
| 4.5 | **Story + link preview** | `/card-render/[personId]`, Playwright-core + `@sparticuz/chromium` route (matched, pinned versions; `teckstack.md` 7), `generated-cards` cache by `card_version` (older versions deleted on re-render), 1080×1920 story layout, 1200×630 OG image, `ShareCardButton` (Web Share with file → download); visual snapshot test against a baseline made from `card-mock.html`, run in the Playwright Docker image | L |
| 4.6 | **Rating settings** | `/admin/settings`: weights form with a live preview of 3 sample cards | S |

**Decided 2026-12-07 (before step 4.1):** Phase 4 started while the Gate 3 run on phones was still going (the project owner's call; it waives the "no phase starts until the previous gate passes" rule for this phase only). Step 4.1 is built in its own worktree, so fixes from the Gate 3 run land on `main` separately. Gate 4 still needs Gate 3's tournament.

**Decided 2026-12-07 (step 4.1):** **head-to-head** comes after points, goal difference and goals scored and counts only the points between the teams still level; teams still level after that share the rank and are listed by name (`prd.md` R6). **Saves** score +1 per 2 in a match, rounded down (`prd.md` 6.4). Every view is `security_invoker` (drafts and deleted people never show); a player with no finished appearance has no stats row and no rating row. `v_standings` is built on `group_standings(group_id)`, which reads each tournament's `tiebreakers` and returns `rank` (shared) and `sort_order`; `v_leaderboards` is one row per category and player above 0, with `rank` and `sort_order`. Ratings and `card_version` hook in through a **trigger on the match status** (finished ⇄ not finished) instead of edits to `finish_match` / `reopen_match`, so no path can forget it; it covers everyone on that match's sheets, and recalculating at reopen also covers a player dropped from the sheet before full time is confirmed again. `rating_config` refuses incomplete or broken weights (a trigger), admins update only `weights`, and changing them doesn't recalculate yet (4.6). The migration backfills ratings for matches already finished. `src/features/statistics/rating.ts` is the app's copy of the formula (halves rounded away from zero, as Postgres does), checked against the same hand sheet as pgTAP. Specs: `prd.md` R6, 6.4, 10; `schema.md` 4.1, 4.6, 5, 6, 7. pgTAP `050`–`054`; Vitest `rating.test.ts`. No UI in this step.

**Decided 2026-12-07 (step 4.2):** the profile shows, below Teams: **Form** (last 5), **Career stats** (`StatGrid` of the `prd.md` P2 stats), **By tournament** (native `<details>` rows, newest season first, with a Tournament page link) and **Recent matches** (last 10, each opening its match page, with "what he did" chips); a player with no finished match gets one empty state. Results are **normal time**: a knockout win on penalties is a **D**, and the row adds "Won 4–3 on penalties". The **team page Record** is built here too (it waited for matches since 2.4): tournaments entered (published), played · W · D · L, the `FormGuide` and the last 5 results as `MatchCard`s. The `FormGuide`'s D pill is an outline on a tint, since no letter colour reaches 4.5:1 on light `--draw`. No database change: reads come from the 4.1 views (`features/statistics/queries.ts`, including the team Record, which would otherwise create an import cycle in `teams/queries.ts`). The profile keeps no loading skeleton (a real 404, 2.4) but gets an `error.tsx`. The **local seed** adds a finished **Founders Cup 2025** (Blue Birds United v Night Owls FC: two group matches and a final won on penalties), played through status updates as postgres, so the stats have data in development; `e2e/teams.spec.ts` now checks Blue Birds United's Record instead of its empty state. Specs: `appflow.md` 9, 10; `design.md` 11.1. Vitest `stats-format.test.ts`; e2e `player-stats.spec.ts`; samples on `/dev/design` ("Player stats").

**Decided 2026-12-07 (step 4.3):** no database change: the tabs read `v_standings` (in its `sort_order`; the app never ranks) and `v_leaderboards` (`sort_order <= 10`). Tournament tabs are now Overview · Fixtures · Results · Standings · Leaderboards · Teams; each new tab streams in behind its own skeleton, and the leaderboard category is a URL filter chip (`?category=`, Goals by default). The bracket is laid out by a pure function (`lib/utilities/bracket.ts`) from `round_no` and the knockout links. Home **Top scorers** = top 5 goals of the live tournament with the most recent finished match, else the completed one with the most recent finished match, else hidden. The leaderboard's top 3 are podium tiles on desktop until the card is live (mini cards in 4.4). UI labels follow `design.md` ("Standings", "MOM"). `supabase/snippets/standings-sample-setup.sql` / `-cleanup.sql` load and remove a played sample tournament in **local** Supabase (head-to-head, a shared place, a shootout). Specs: `prd.md` R6–R8, R10, D3; `appflow.md` 1, 11; `schema.md` 5; `design.md` 10.4, 11.1. Vitest `bracket.test.ts`, `standings.test.ts`; e2e `standings-leaderboards.spec.ts`; the seed tournament's two new tabs joined `no-sideways-scroll.spec.ts`.

**Decided 2026-12-07 (step 4.4):** the card carries the real rating ("NEW" while `football_ratings` has no rating) and the position's six stats from `v_player_career_stats` (`cardStatValues`); `features/player-cards/card-data.ts` reads rating, career, card photo, position and batch for many people at once. `PlayerCard` got `variant`: **static** (default; mini cards, previews, the 4.5 render page) and **interactive** (flip to `PlayerCardBack`, tilt with a fine pointer, twinkle, `reveal`), the motion in a client wrapper with **Motion** 15 (now a dependency). The **back** has no mock, so it reuses the front's pieces (`design.md` 8.8 "Back of the card": name + CAREER plate, the P2 stats plus WIN in two columns of stat rows, up to 5 previous-team rings, medal, MEMBER SINCE, crest). **Player page**: a Profile | Card switch below `lg` (`?view=card`), from `lg` the card sticky beside the profile (two card instances, one per layout, since the card's size is a number). The **reveal** plays from `?reveal=1`, which the card then drops from the address: onboarding's photo step now ends on `/players/{id}?view=card&reveal=1`, and saving a new photo on `/me` reloads `/me?reveal=1` (the `/me` card is interactive too). Reduced motion is read straight from the media query (Motion's `useReducedMotion` stayed false after hydration): no tilt or twinkle, the flip cross-fades. **Mini cards**: squads from `lg` (`getTeam` / `getOwner` add each member's numbers) and the leaderboard top 3 from `lg`; home CTA and search results keep their look (decided with the project owner). No database change. e2e `live-card.spec.ts`; `account.spec.ts` / `card-photo.spec.ts` URL waits follow the new onboarding address. Specs: `design.md` 8.8, 10.3, 11.1; `appflow.md` 2, 9.

**Decided 2026-12-07 (step 4.5):** **pinned pair** `playwright-core` 1.63.0 + `@sparticuz/chromium` 153.0.0 (the newest pair whose Chromium majors match; `teckstack.md` 7). On Vercel the route uses `@sparticuz/chromium`'s binary; locally `playwright-core`'s own Chromium, installed once with `pnpm exec playwright-core install chromium` (CLAUDE.md). The **link preview is a Chromium screenshot too** (`/card-render/[id]?format=og`, same browser launch as the story) because it carries the LEGACY wordmark in the display font, which Sharp can't draw on Vercel. The first request for a `card_version` renders both images, uploads them to `generated-cards` with the server-only secret-key client (`lib/supabase/admin.ts`, its only user) and deletes that person's other files; the routes answer with the PNG bytes from our origin, so Web Share can fetch them. The `generated-cards` bucket has **no policies** (public read by URL; only the secret key writes; pgTAP `055`). **`ShareCardButton`** sits under the card in Card view: Web Share with the file, else a download; if Safari no longer counts the tap after a slow first render, the button becomes "Share now" for a second tap. Profile metadata builds the `og:image` URL from the request's host (no `metadataBase` yet). The **visual test** compares the `/dev/design` reference card (pinned to whole pixels) with a baseline screenshot of `docs/card-mock.html`, within 1% of pixels, inside the Playwright 1.65.1 Docker image (`pnpm test:visual`, `scripts/test-visual.mjs`; the container installs its own `@playwright/test` since pnpm's links don't resolve there); `next.config.ts` allows `host.docker.internal` as a dev origin and the normal e2e run ignores `e2e/visual`. e2e `card-share.spec.ts`. Specs: `teckstack.md` 7; `design.md` 8.9; `appflow.md` 9; CLAUDE.md Commands.

**Decided 2026-12-07 (step 4.6):** saving new weights **recalculates every rating** in the database: an `after update of weights` trigger on `rating_config` runs `recalc_ratings` for everyone with a rating, bumps `card_version` only where the rating changed (so their cached card images render again) and writes the audit entry `rating_config.update` with the old and new weights (decided with the project owner); an unchanged save does nothing. `/admin/settings` (new Settings tab) is the weights form in five groups with the database's checks inline (`parseWeightFields` in `rating.ts`, shared by the form and the server action), **Save weights** ("Saved. N ratings changed.") and **Back to the starting formula**. The **preview** shows three **real players** (most appearances; one GK/DEF and one MID/FWD where possible) as 200 px static cards, their rating recomputed from their match lines with the weights being typed, captioned "was …" with the stored rating; no rated player → an empty state. Admins still write `weights` directly (`schema.md` 7). No new types (the migration only adds a trigger). pgTAP `056`; Vitest `rating.test.ts`; e2e `admin-settings.spec.ts` (puts the weights back after saving). Specs: `schema.md` 4.6; `design.md` 11.4; `appflow.md` 1.

### Gate 4
Prepared 2026-12-07, not yet run: the run sheet is `docs/gate-4.md`. It plays on the live site with the Gate 3 Cup (once the Phase 4 migrations are pushed to the cloud database and Gate 3's airplane-mode item is done). It holds a **hand sheet** for all 28 players (apps, goals, assists, clean sheets, saves, wins, points and rating, with the working), the standings with Group B's shared 1st, the six leaderboards, and the numbers expected after the reopen. The reopen is M1: the 4' goal goes to Kestrel Super Sub, then back to Kestrel Striker. The standings are checked unchanged, because a scorer change keeps the score. `supabase/snippets/gate-4-setup.sql` / `-cleanup.sql` add and remove three free agents with long names and no photo, for the card line. `e2e/gate-4.spec.ts` rehearses it locally: it plays Gate 3 through the match functions, checks the hand sheet against the views and the pages, and does the reopen in the console with the card cache checks. Two known issues are written into the sheet, not fixed: the card image URLs carry no `card_version` and are sent with `max-age=300`, and link previews are cached by URL. The rehearsal found one bug, fixed on this branch: a long one-word name ("Abdulmuhaiminulislamchowdhurykhan") pushed the player page sideways at 360 px, because the profile header's `<h1>` couldn't break it. The player and owner page headers now break long words (`break-words`, as the team page already did).

- [ ] Using the Gate 3 tournament: every player's goals, assists, clean sheets, saves, wins and rating match a **hand calculation**
- [ ] Standings (incl. a tie) and leaderboards match the hand sheet
- [ ] Reopen a match, change a goal scorer → stats, standings, ratings and the cached card all update; the old card image is never served again
- [ ] Penalty shootout goals don't count as goals; WIN counts the shootout winner
- [ ] Card render passes the visual snapshot test (baseline from `card-mock.html`); long names, NEW, no photo and free agent all look right
- [ ] Share to Instagram/Facebook story works on **Android Chrome** and **iPhone Safari**; desktop downloads the PNG
- [ ] A shared profile link shows the card preview in WhatsApp and Facebook
- [ ] First share renders in under ~8 s; repeat shares are instant (cached)

---

## Phase 5 — Polish + launch

**Goal:** safe, solid and proven with real admins before the real tournament.
**Specs:** `prd.md` 5.1 (A6, A10), 5.4 (R9), 7, 8 · `appflow.md` 13 · `design.md` 11.4, 11.5, 12 · `teckstack.md` 10, 11.

| # | Step | What's built | Size |
|---|---|---|---|
| 5.1 | **Profile reports** | `profile_reports`, `report_profile`; extend the `admin_*` functions to resolve reports; `ReportProfileDialog`; `/admin/reports` with `ModerationActions`; open-report count on the admin home | M |
| 5.2 | **Merge people** | `merge_people` + admin UI with a preview of what moves; admin **Edit person** (`admin_update_person`, added 2026-12-07) | M |
| 5.3 | **Tournament completion** | Mark complete, end-of-tournament awards UI, awards on the tournament overview and player profiles; completed is final (no reopening) | S |
| 5.4 | **Audit log viewer + admins** | Admin screen to filter by match, person or admin (`/admin/audit`, `admin_audit_entries`); `/admin/admins` with `admin_set_admin` (grant / remove admin; an admin can't remove the last admin) | S |
| 5.5 | **Quality sweep** | Every screen: loading, empty, error, offline states; accessibility audit (contrast, focus, screen reader on the card); Lighthouse mobile ≥ 90 on public pages | M |
| 5.6 | **Security review** | Full RLS/function test pass, storage policies, no secret keys client-side, rate limits on reports and uploads, phone privacy check | M |
| 5.7 | **Production readiness** | Prod Supabase migrated; **backups on the Free plan = regular `supabase db dump` exports (schema + data) kept off-platform + one test restore into local Supabase**; daily Vercel cron keep-alive so prod doesn't pause between tournaments; domain; Facebook app switched to **Live**; Sentry (with `tunnelRoute`) + Vercel Analytics on; privacy + data deletion pages live | M |
| 5.8 | **Dry run** | A real friendly match run by the real admins, with real players signing up on match day; fix list; re-test | M |

**Decided 2026-12-08 (step 5.6):** the audit (RLS on every table, write grants only on the admin tournament tables and `rating_config.weights`, every definer function with a pinned `search_path`, visitors limited to 13 read-only helpers, `security_invoker` views, private tables self/admin only, six image-only 10 MB buckets with `team-sheets` private, the secret key server-only and absent from the client bundle, phone numbers read only on `/me` and admin screens) found no holes; it is written up in **`docs/security-review.md`** (with the SQL to re-run on production at Gate 5) and kept as **pgTAP `064_security_invariants`**. Added: **abuse limits** (decided with the project owner): `report_profile` refuses an account's 11th report in 24 hours (`54000`), and `private.under_upload_limit` in the `avatars` and team media insert policies refuses an 11th file in an hour into one folder (the file being replaced by a Storage upsert, as in the Sharp re-encode, isn't counted); admins are exempt from both; the server actions show "You've added a lot of images in the last hour…". **Security headers** in `next.config.ts` (`X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `nosniff`, `strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, no `X-Powered-By`); the camera stays allowed for this site because the photo inputs use `capture`. A full CSP waits for 5.7 (Sentry). Also fixed: step 5.5's initials avatar (hidden name text) made names appear twice to `getByText`, failing `squad.spec`; it is now `role="img"` with an `aria-label` and hidden initials, which axe also accepts. Follow-up: the full e2e run showed `gate-3.spec.ts` and `gate-4.spec.ts` colliding (both build the fixed-id Gate 3 Cup); `playwright.config.ts` now gives each its own project with gate-4 depending on gate-3, so they never overlap and everything else stays parallel (running gate-4 alone runs gate-3 first; `--no-deps` skips that). Specs: `schema.md` 6, 8; `teckstack.md` 5.6; `design.md` 12. pgTAP `064`–`065`.

**Decided 2026-12-08 (step 5.5):** **States:** an app-wide `not-found.tsx` (nav kept) and `global-error.tsx` (its own dark document); skeletons and error screens for home, `/me` and the admin overview (home and the overview moved into `(home)` / `(overview)` route groups so their skeletons don't wrap pages that need real 404s; catch-all `error.tsx` in `(public)` and `admin/(main)`); an `OfflineBar` on every app-shell screen. **Tools:** `@axe-core/playwright` (`e2e/accessibility.spec.ts`: WCAG 2.1 A/AA on 14 public and 6 signed-in pages, 360 px, dark and light; part of `pnpm test:e2e`) and `lighthouse` (`pnpm lighthouse` on a production build, 10 public pages, mobile, fails under 90). **axe found six issues, all fixed:** the FWD chip and the Pending team chip in light mode and the "TBD" on match rows lacked contrast; match rows, bracket boxes and recent-match rows had `aria-label`s that didn't contain their visible text (now named by their content, with hidden words); initials avatars had the same problem; `PersonSearch` rendered an empty listbox (now hidden while empty, so the input's `aria-controls` still resolves). **Lighthouse:** `/teams/[id]` and `/matches/[id]` were at Performance 86 and three detail pages at SEO 90, because their page skeletons streamed the main content and the metadata late; the `loading.tsx` of `/teams/[id]`, `/matches/[id]` and `/tournaments/[slug]` were removed (decided with the project owner), which also makes an unknown team, match or slug a real **404** (superseding the 200s accepted in steps 2.4 and 3.6). Result on a local production build: every page 95–100 in all four categories; to re-check on the live site at Gate 5. e2e that found links by their old `aria-label`s now use the content names (`public-matches`, `standings-leaderboards`, `player-stats`, `gate-3`, `gate-4`). Specs: `design.md` 11.5, 12; `teckstack.md` 10; CLAUDE.md (Commands).

**Decided 2026-12-07 (step 5.4):** **`admin_set_admin`** refuses granting to a blocked account or an existing admin, removing a non-admin, and removing the last **active** admin (a lock serialises changes); an admin may remove himself while another remains (the page warns and sends him to `/me`); a trigger logs `account.admin_grant` / `account.admin_remove` with the reason. **`/admin/admins`** lists the admins with Remove admin and grants through a search of claimed profiles that shows the login email first. **`/admin/audit`** (tab "Log") reads through the new **`admin_audit_entries`** (admins only; newest first, 50 a page, `before_id` paging; the actor's name and email): filters **Admin** (a select of today's admins), **Match** and **Person** (from **History** in the `/admin/people` row menu and on the console's finished summary); match and person filters match the row or a plain text search of before / after for the id (uuids, small log), and the person filter also covers his login. Entries read as plain actions (`lib/utilities/audit-labels.ts`; a finished → live match reads "Reopened match"), link to their subject, and fold the before / after away. `make-admin.sql` now has a placeholder email and points to `/admin/admins`. Note: `makeAdmin` in the e2e helpers now leaves an `account.admin_grant` entry with no actor. Specs: `schema.md` 4.6, 6; `appflow.md` 1, 13f; `design.md` 11.4. pgTAP `062`–`063`; Vitest `audit-labels.test.ts`; e2e `admin-admins.spec.ts`, `admin-audit.spec.ts`; samples on `/dev/design` ("Admins and the log").

**Decided 2026-12-07 (step 5.3):** the **awards list** is settled (`prd.md` 10): Best Player, Golden Boot, Best Goalkeeper, Best Defender, one player each; a `not valid` check holds new and changed `tournament_awards` rows to it (rows already in the cloud database keep their keys). The builder's **Status** tab on a live tournament shows the awards (players who appeared in its finished matches; Golden Boot starts on the goals leader; each row saves on its own) and **Mark complete** (a confirm dialog; refused while a match is live; unplayed fixtures are allowed and named in an amber warning, decided with the project owner). Awards are optional and stay editable once completed. **Completed is final**: a trigger on `matches` refuses `finished` → `live` in a completed tournament, so `reopen_match` refuses, and the console greys out **Reopen match** with "{tournament} is completed, so its matches can't be reopened."; completing logs `tournament.complete` with the number of unplayed fixtures. Awards show on the Overview (since 3.6) and in a new **Awards** section on the player profile (completed tournaments only, newest first). `awardLabel` became `tournamentAwardLabel` in `lib/validations/tournament.ts`. No new types. Specs: `prd.md` 10; `schema.md` 4.3, 4.4, 4.6; `appflow.md` 7, 9; `design.md` 11.1, 11.4. pgTAP `061` (`059` now uses `best_player`); Vitest `tournament.test.ts`; e2e `admin-tournament-complete.spec.ts`; samples on `/dev/design` ("Tournament completion"). Follow-up on the same branch: `personIdSchema` (moderation, merge, edit) now uses `z.guid()`, since `z.uuid()` refused the local seed's non-version-4 ids, so admin actions on seeded people (e.g. Arif Rahman) failed locally; e2e `admin-merge.spec.ts` opens the merge and edit pages for him.

**Decided 2026-12-07 (step 5.2):** **merge** follows `prd.md` A6 ("moves all memberships"); `schema.md` 6 said "ends drop_id memberships with merged", now fixed: past rows move as they are, the dropped person's current place moves when the kept one has no team, and when both are in the **same** squad the dropped row is ended with `merged` first; two **different** current squads, two claimed people, or both on one match's sheet **block** the merge (`private.merge_blockers`, shared by `merge_people_preview` and `merge_people`). The kept person's details stay, empty nickname, batch and phone are filled from the dropped one, and a kept person without a football ID gets the dropped one's position and bio; the dropped person's photo isn't carried over (the server action deletes its files). The dropped person is soft-deleted as "Merged into {name}", his pending invites and claims cancelled, his account moved when only he was claimed; ratings recalculated, the kept `card_version` bumped. `merge_people` takes a **reason** (logged as `person.merge`). Admin **Edit person** joined this step (decided with the project owner): `admin_update_person` (every field at once, `/me`'s rules, a reason, logged as `person.update` with only whether the phone changed), at `/admin/people/[id]/edit`; not for the admin's own profile. The `/admin/people` row menu gains **Edit** and **Merge…** (admins' rows get a "More for" menu with just those; no Edit on one's own row); saving an edit returns there with "Saved". Merge screen `/admin/people/merge?drop=&with=&keep=`: the keep choice is in the URL so the server recomputes the preview, and what was typed survives switching. Specs: `schema.md` 4.6, 6; `appflow.md` 1, 13e; `design.md` 11.4. pgTAP `059`–`060`; Vitest `moderation.test.ts`; e2e `admin-merge.spec.ts`, `admin-edit-person.spec.ts`; samples on `/dev/design` ("Edit and merge people").

**Decided 2026-12-07 (step 5.1):** `profile_reports` with `report_profile` (any active account, not his own or a deleted profile; one open report per account and profile, `23505` otherwise) and the new **`admin_dismiss_reports(person_id, reason)`** (closes every open report on the profile; the only action allowed on another admin's profile, never on one's own; added to `schema.md` 6). `admin_remove_photo` closes only the open **photo** reports; `admin_delete_profile` and `admin_unlink_and_block` close them all (through `private.resolve_reports`). Audit actions `report.open`, `report.dismissed`, `report.actioned` (a trigger). Reporters read their own reports (the menu shows **Reported** while one is open), admins read all; writes only through functions. The player page has a ⋯ menu with **Report profile** for signed-in users on someone else's profile; `/admin/reports` (new Reports tab) groups the open reports by profile and opens a drawer with every report, match history yes/no and `ModerationActions` as buttons; the admin home has an **Open reports** tile (profiles with open reports). `ModerationActions` disables Delete for a profile with match history (promised since 3.2), on `/admin/people` too. The "owner notified on next visit" after a photo removal moved to Later → Notifications. Rate limits wait for 5.6. Specs: `schema.md` 4.5, 4.6, 6; `appflow.md` 13; `design.md` 10.6, 11.1, 11.4. pgTAP `057`–`058`; Vitest `moderation.test.ts`; e2e `admin-reports.spec.ts` (in dev, Next's dev-tools button covers the ⋯ menu, so the test opens it with Enter); samples on `/dev/design` ("Moderation").

### Gate 5 (launch checklist)
- [ ] Admins run the friendly match end to end **without help**, entering each match within 15 minutes of full time
- [ ] At least 10 real players signed up, added photos and shared cards
- [ ] Report → delete + block → the blocked email can't come back (tested on prod)
- [ ] Database dump restore tested; error monitoring shows no unhandled errors from the dry run
- [ ] All Gate 1–4 checks re-run on **production**
- [ ] Owners, captains and admins know their jobs (a one-page guide each)

---

## Later (after launch)

| Item | Notes |
|---|---|
| AI team-sheet scan | Photo → jersey numbers → admin confirms (`prd.md` M11) |
| Past years' data import | CSV import tool for old tournaments |
| Cricket | `cricket_*` tables on the same core (`schema.md` 10) |
| Notifications | Invite, claim, match reminders; telling a player an admin removed his photo (`appflow.md` 13b, moved here in step 5.1) |
| Phone OTP login | `prd.md` A7 |
| Card tiers / special editions | e.g. a tournament MVP card |
| Bangla interface | needs a different card render approach for Bangla names |
| Auto fixture generation | round-robin (`prd.md` R11) |

---

## Risks to watch

| Risk | Phase | Plan |
|---|---|---|
| Background removal looks bad on some photos | 1 | "Keep original background" fallback; test a wide photo set at Gate 1 |
| MediaPipe slow or broken on old phones | 1 | Lazy load, self-host models, manual crop fallback |
| Facebook login without email / app review delays | 1.9, 5 | Google as the main button and the only one until 1.9; set up the Facebook app before 1.9 |
| Chromium on Vercel too heavy or slow | 4 | Cache by `card_version`; pin a matched `@sparticuz/chromium` / `playwright-core` pair; try `chromium-min`; move the render route to a small container if needed |
| Free plan: prod pauses after 7 idle days | 5+ | Daily keep-alive cron (5.7) |
| Free plan: no backups | 5+ | Regular `supabase db dump` exports + a tested restore (5.7) |
| Free plan: 200 concurrent Realtime connections | 3 | Polling fallback on public match pages (3.6) |
| Free plan: 1 GB storage / 5 GB egress | 1, 4 | Photos resized in the browser; old generated cards deleted; small WebP images |
| Vercel Hobby is non-commercial only | all | No sponsorship, ads or fees on the app; move to Pro if that changes |
| Known limitation: `accounts.email` is set at sign-up and never synced | 1+ | If a user's email changes at Google/Facebook, `admin_delete_profile` blocks the old email and `admin_unblock_email` can't match the account. Blocking itself still works (it's on `accounts.status`, not the email). Revisit if it actually happens |
| Weak signal at the ground | 3 | Offline queue + idempotency, proven at Gate 3 |
| Stats wrong after corrections | 3, 4 | Views recompute from source; pgTAP + hand-checked gates |
| Admins find the console hard under pressure | 3, 5 | Big targets, team colours, dry run before launch |
