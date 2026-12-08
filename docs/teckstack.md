# Football Tournament Management App --- Technology Stack

> **Document type:** Technical stack specification\
> **Source:** Product Requirements Document (PRD), updated 2026-11-28\
> **Architecture decision:** Next.js + Supabase + PostgreSQL\
> **Target:** Mobile-first responsive web application\
> **Reconciled with:** `prd.md`, `appflow.md`, `schema.md`, `design.md` (2026-11-29). This file covers **tools only**: for behaviour `prd.md` wins, for table, function and bucket names `schema.md` wins.\
> **Hosting:** free plans only (Supabase Free, Vercel Hobby, Sentry Developer); see section 11.\
> **Versions:** use the current major of each package and pin exact versions in `package.json` / the lockfile. Don't rely on the numbers in this file staying current.

------------------------------------------------------------------------

## 1. Technology Strategy

Build the application as a modular full-stack Next.js application backed
by Supabase and PostgreSQL.

The platform must support:

-   Permanent player identities across tournaments.
-   Multiple roles per person: player, captain, owner, and admin.
-   Permanent teams with changing squad memberships.
-   Flexible tournament structures: league, groups plus knockout, and
    straight knockout.
-   Match-day team sheets, events, full-time review, corrections, and
    audit history.
-   Derived player statistics, standings, leaderboards, ratings, and
    player cards.
-   Public pages that do not require authentication.
-   Real-time score updates when enabled.
-   Reliable operation on mobile devices and weak connections.
-   A sport-neutral foundation that can support cricket in a later
    phase.

### Core architectural principles

1.  **PostgreSQL is the source of truth.**
2.  Match events, lineups, full-time entries, and awards are source
    records; statistics are derived.
3.  Critical business rules must be enforced by the database, not only
    by the UI.
4.  Use transactions for match finalization, reopening, and other
    multi-step operations.
5.  Keep the application modular; do not introduce microservices without
    a demonstrated need.
6.  Prioritize mobile usability, reliability, accessibility, and data
    integrity over decorative complexity.

------------------------------------------------------------------------

## 2. Recommended Stack Summary

  -----------------------------------------------------------------------
  Layer                   Recommended technology  Purpose
  ----------------------- ----------------------- -----------------------
  Framework               Next.js, App Router     Full-stack React
                          (current major; 16.x at application
                          time of writing)        

  Runtime                 Node.js 24 LTS          Pinned in `.nvmrc` and
                                                  `engines`; needed by
                                                  Sentry + chromium

  Language                TypeScript              Type safety

  UI styling              Tailwind CSS 4          Responsive styling

  UI components           shadcn/ui               Accessible reusable
                                                  components

  Component primitives    Radix UI (through       Accessible dialogs,
                          shadcn/ui)              menus, popovers, etc.

  Icons                   Lucide React            Interface icons

  Animation               Motion (formerly Framer UI transitions and
                          Motion)                 interactions

  Advanced animation      GSAP                    Selective
                                                  complex/scroll
                                                  animations

  Client state            Zustand                 Interactive match
                                                  console and UI state

  Server-state caching    TanStack Query          Client-side fetching,
                                                  caching, mutations

  Forms                   React Hook Form         Form state and
                                                  submission

  Validation              Zod                     Shared input validation

  Backend platform        Supabase                Backend services

  Database                PostgreSQL              Relational data and
                                                  business logic

  Authentication          Supabase Auth           Google and Facebook
                                                  sign-in

  Authorization           PostgreSQL Row Level    Database-enforced
                          Security                access control

  Real-time               Supabase Realtime       Live match score
                                                  updates

  File storage            Supabase Storage        Avatars, logos, match
                                                  evidence, generated
                                                  assets

  Image processing        Sharp                   Resize, crop, and
                                                  optimize images

  Face detection +        MediaPipe Tasks Vision  In-browser photo
  background removal      (`@mediapipe/tasks-     auto-fit and person
                          vision`)                cut-out for the card

  Photo adjust            `react-easy-crop`       Drag/zoom the card photo

  Player card rendering   Playwright-core +       Render 1080×1920 story
                          `@sparticuz/chromium`   cards from the real card
                                                  component

  Open Graph images       Playwright render +     1200×630 link preview
                          Sharp                   images (same card)

  Fonts                   `next/font`             Barlow Condensed + Inter

  Charts                  Recharts                Player and tournament
                                                  statistics

  Offline local storage   Dexie.js                IndexedDB-backed
                                                  pending match
                                                  operations

  Date utilities          date-fns                Date and time
                                                  formatting

  Notifications           Sonner                  Toast feedback

  Testing                 Vitest, React Testing   Unit, component, E2E,
                          Library, Playwright,    and database tests
                          pgTAP                   

  Linting                 ESLint 10 (flat config) `pnpm lint` runs ESLint
                          + Prettier              directly (`next lint`
                                                  is gone in Next 16)

  Monitoring              Sentry                  Runtime error
                                                  monitoring

  Analytics               Vercel Analytics and    Usage and performance
                          Speed Insights          insights

  Deployment              Vercel + Supabase Cloud Application and backend
                                                  hosting

  Optional edge/CDN       Cloudflare              DNS and additional
                                                  delivery/security
                                                  services
  -----------------------------------------------------------------------

Use feature-specific packages only when the corresponding feature is
implemented. Do not install every optional dependency on day one.

------------------------------------------------------------------------

## 3. Frontend

### 3.1 Framework and language

**Next.js (current major; 16.x at time of writing) with App Router and TypeScript**

Next 16 notes: request interception lives in **`proxy.ts`** (the old
`middleware.ts` convention is deprecated); `next lint` was removed, so lint
with the ESLint CLI.

Use Next.js for public pages, authenticated dashboards, server-side data
access, and server-side operations.

Recommended rendering approach:

-   Use React Server Components for public player, team, tournament,
    match, and fixture pages.
-   Use Client Components for interactive elements such as the match
    console, dialogs, filters, tabs, and live score widgets.
-   Use Server Actions for suitable application mutations.
-   Use Route Handlers for endpoints that need an HTTP interface,
    integrations, or image-generation workflows.
-   Keep privileged database operations in server-only modules or
    database functions.

Do not put all pages and data fetching into Client Components.

### 3.2 Styling and UI

**Tailwind CSS 4 + shadcn/ui**

Use shadcn/ui as the primary component system. Use Lucide React for
icons.

Recommended UI components include:

-   Buttons, inputs, selects, checkboxes, and form fields.
-   Dialogs, drawers, dropdown menus, and popovers.
-   Tabs, tooltips, badges, and cards.
-   Tables and pagination.
-   Toast notifications.
-   Skeletons and loading states.
-   Command/search interfaces.

Use accessible component patterns and consistent design tokens. Build a
mobile-first layout that works at 360px wide, as required by the PRD.

### 3.3 Frontend libraries

  -------------------------------------------------------------------------
  Package                   Use                     Priority
  ------------------------- ----------------------- -----------------------
  `react-hook-form`         Registration, profile,  Required
                            team, tournament, and   
                            match forms             

  `zod`                     Input and payload       Required
                            validation              

  `@hookform/resolvers`     Connect Zod to React    Required
                            Hook Form               

  `zustand`                 Match console state and Recommended
                            complex local UI state  

  `@tanstack/react-query`   Client-side caching,    Recommended
                            refetching, and         
                            mutations               

  `@tanstack/react-table`   Standings, squad lists, Recommended
                            player lists, and admin 
                            tables                  

  `lucide-react`            Icons                   Required

  `date-fns`                Date and time utilities Recommended

  `sonner`                  Save/error/success      Recommended
                            notifications           

  `clsx` and                Conditional and merged  Recommended
  `tailwind-merge`          class names             
  -------------------------------------------------------------------------

Do not use TanStack Query for every read. Prefer server-rendered data
for initial public page loads and use TanStack Query where client-side
synchronization is valuable.

### 3.4 Animation

**Primary: Motion**

Use Motion for:

-   Page and section transitions.
-   Dialog and drawer transitions.
-   Tab and filter transitions.
-   Player card reveal and hover interactions.
-   Leaderboard changes.
-   Small feedback animations.

**Optional: GSAP**

Use GSAP only for complex landing-page sequences, scroll-triggered
storytelling, or other animation sequences that Motion does not handle
conveniently.

**Optional: Lottie / dotLottie**

Use for selected empty states, loading illustrations, and success
feedback. Avoid excessive animation in the admin match console.

Respect reduced-motion preferences and keep match-day interactions fast.

### 3.5 Data visualization

Use Recharts for:

-   Player performance charts.
-   Team performance summaries.
-   Tournament statistics.
-   Historical comparisons, if introduced.

Use ordinary HTML tables for standings and leaderboards where that is
clearer. Use custom SVG/CSS for knockout brackets rather than adding a
heavyweight graph library.

### 3.6 Suggested frontend structure

Routes follow `appflow.md` section 1. Captain and owner tools live under
the team they manage (`/teams/[id]/manage`), not under separate role
dashboards, because one person can hold several roles.

``` text
assets/
└── brand/                           source brand files (crest PNG; SVGs later),
                                     copied into public/ in step 1.2
src/
├── proxy.ts                         Supabase session + account-status check
├── app/
│   ├── (public)/
│   │   ├── page.tsx                 home dashboard
│   │   ├── players/                 list + [id]/
│   │   ├── teams/                   list + [id]/
│   │   ├── owners/[id]/
│   │   ├── tournaments/             list + [slug]/
│   │   ├── matches/[id]/
│   │   ├── privacy/
│   │   └── data-deletion/
│   ├── (auth)/
│   │   ├── login/
│   │   └── onboarding/
│   ├── (account)/
│   │   ├── me/                      profile, invites, claims, my teams
│   │   └── teams/
│   │       ├── register/
│   │       └── [id]/manage/         owner + captain tools
│   ├── admin/                       queue, teams, people, reports, blocked,
│   │                                tournaments, matches/[id] console, settings
│   ├── card-render/[personId]/      internal page Playwright screenshots
│   ├── dev/design/                  component gallery (404 in production)
│   └── api/
│       └── card/[personId]/         story.png, og.png
├── components/
│   ├── ui/
│   ├── layout/
│   └── shared/
├── features/
│   ├── authentication/
│   ├── people/
│   ├── players/
│   ├── teams/
│   ├── tournaments/
│   ├── matches/
│   ├── statistics/
│   ├── leaderboards/
│   ├── player-cards/          card component, photo pipeline (MediaPipe)
│   ├── moderation/            reports, delete/block, blocklist
│   └── administration/
├── lib/
│   ├── supabase/
│   ├── permissions/
│   ├── validations/
│   ├── utilities/
│   └── constants/
├── hooks/
├── types/
└── styles/
```

Keep feature-specific components, schemas, hooks, and data-access code
close to their feature. Avoid creating a large collection of unrelated
global utility files.

------------------------------------------------------------------------

## 4. Backend

### 4.1 Backend platform: Supabase

Use Supabase as the primary backend platform.

Required services:

  -----------------------------------------------------------------------
  Supabase service                    Application responsibility
  ----------------------------------- -----------------------------------
  PostgreSQL                          Persistent relational database

  Supabase Auth                       Google and Facebook authentication

  Row Level Security                  Enforce data permissions

  Realtime                            Publish match score changes

  Storage                             Store player photos, team logos,
                                      and match evidence

  Database Functions / RPC            Execute critical transactional
                                      operations

  Edge Functions                      Optional scheduled or external
                                      integration workloads
  -----------------------------------------------------------------------

The initial application does not require a separate Express server.
Next.js server-side code and Supabase cover the current requirements
with less infrastructure to maintain.

Reconsider a separate backend service only if future requirements demand
long-running jobs, substantial external integrations, or workloads that
do not fit the Next.js/Supabase architecture.

### 4.2 Backend operation boundaries

  -----------------------------------------------------------------------
  Operation                           Recommended execution location
  ----------------------------------- -----------------------------------
  Read public player profile          Next.js Server Component / server
                                      data-access layer

  Read public tournament page         Next.js Server Component / server
                                      data-access layer

  Edit own profile                    Authenticated server operation +
                                      RLS

  Register a team                     Server operation + database
                                      validation

  Approve a team                      Admin-authorized server operation

  Invite or remove a player           Server operation + database
                                      constraints

  Submit a profile claim              Authenticated server operation

  Approve a claim                     Authorized captain/owner/admin
                                      operation

  Record match event                  Secure server operation / database
                                      function

  Finish a match                      PostgreSQL transactional function

  Reopen a finished match             PostgreSQL transactional function

  Recalculate derived statistics      PostgreSQL views (computed on
                                      read); `football_ratings` rebuilt
                                      by `recalc_ratings`

  Update standings and bracket        PostgreSQL views + knockout link
                                      in `finish_match`

  Subscribe to live score             Supabase Realtime
  -----------------------------------------------------------------------

### 4.3 Critical business logic

Do not implement critical tournament rules only in React components or
client-side state.

Use PostgreSQL constraints, RLS policies, functions, and transactions to
enforce:

-   One current team membership per person per sport.
-   Only eligible team members can be appointed captain.
-   Only approved teams can participate in tournaments.
-   Only authorized roles can edit team and match data.
-   A match cannot be finalized in an invalid state.
-   Match finalization and correction cannot partially update
    statistics.
-   Repeated requests cannot duplicate match events or bracket
    advancement.

### 4.4 Suggested backend packages

  Package/tool              Purpose
  ------------------------- ------------------------------------------------
  `@supabase/supabase-js`   Supabase client
  `@supabase/ssr`           Supabase session handling in Next.js
  `server-only`             Mark privileged modules as server-only
  `zod`                     Validate incoming data
  `date-fns`                Date handling
  `pino`                    Optional structured application logging
  Supabase CLI              Local development, migrations, type generation

Generate TypeScript database types from the Supabase schema and use them
in the application.

Never expose the Supabase secret key in browser code. Use the
publishable key only in the intended client configuration, with RLS
correctly enabled. (The legacy `anon` / `service_role` keys are being
retired by Supabase; don't use them.)

------------------------------------------------------------------------

## 5. Database

### 5.1 Database choice

**PostgreSQL through Supabase**

PostgreSQL is recommended because the domain is highly relational:

-   People have accounts and claims.
-   Teams have owners, captains, and memberships.
-   Tournaments contain teams, stages, groups, and matches.
-   Matches contain lineups, events, and awards.
-   Player statistics are derived from match records.

Use SQL migrations as the schema source of truth. Prisma is not required
for the initial implementation; direct SQL and Supabase-generated types
provide control over RLS, functions, constraints, and transactions.

### 5.2 Database modules

Table names below are the ones in `schema.md` (the source of truth).

  -----------------------------------------------------------------------
  Module                              Tables
  ----------------------------------- -----------------------------------
  Identity                            `accounts`, `people`,
                                      `people_private`, `claims`

  Moderation                          `blocked_emails`, `profile_reports`

  Sport profiles                      `football_profiles` (cricket later
                                      adds `cricket_profiles`); `sport`
                                      is an enum, not a table

  Teams                               `teams` (owner + captain are
                                      columns), `team_members`, `invites`

  Tournaments                         `tournaments`, `tournament_teams`,
                                      `stages`, `groups`, `group_teams`

  Matches                             `matches`, `match_team_sheets`,
                                      `match_lineups`, `match_events`,
                                      `match_player_stats`,
                                      `match_awards`

  Statistics (derived)                views `v_match_conceded`,
                                      `v_player_match_stats`,
                                      `v_player_career_stats`,
                                      `v_player_tournament_stats`,
                                      `v_player_teams`, `v_standings`,
                                      `v_leaderboards`; cached table
                                      `football_ratings`

  Awards                              `tournament_awards`

  Administration                      `audit_log`, `rating_config`,
                                      `operation_keys`
  -----------------------------------------------------------------------

Stats start as plain views. Turn a view into a cached table only if it
gets slow; `finish_match` already knows which players to refresh.

### 5.3 Separate account identity from football identity

A Supabase authentication account is not the same thing as a football
person record.

The application must support unclaimed players and owners who never sign
in.

Recommended relationship:

``` text
Supabase auth.users
        |
        | 1:1 (trigger creates the row)
        v
accounts  (status: active | blocked)
        |
        | 0..1  people.account_id (unique; null = unclaimed)
        v
people
        |
        +-- football_profiles
        +-- team_members
        +-- claims
        +-- match_lineups
        +-- match_events
        +-- match_awards / tournament_awards
```

A person record can exist before an account. When a user later signs in
and successfully claims the record, link the account to the existing
person instead of creating a duplicate person.

### 5.4 Source records and derived statistics

Do not manually type or maintain career totals.

**Source records:**

-   Match lineups.
-   Match events.
-   Full-time goalkeeper saves.
-   Appearance/substitution participation decisions.
-   Clean-sheet overrides.
-   Match awards.
-   Match result and penalty result where applicable.

**Derived records:**

-   Player match statistics.
-   Player career statistics.
-   Tournament player statistics.
-   Team standings.
-   Tournament leaderboards.
-   Player rating (no tiers for now).

Derived data may be persisted for fast reads, but it must be
reproducible from source records. Define a clear recalculation process
for match corrections and reopened matches.

### 5.5 Match finalization transaction

Match completion is a critical operation. Implement it as a PostgreSQL
function or a tightly controlled transactional database operation.

Recommended sequence (`finish_match`, `schema.md` 6):

1.  Verify the caller's authorization.
2.  Verify the match is in a valid state.
3.  Validate both team sheets and match events.
4.  Save full-time entries: appeared flags, saves, clean-sheet
    overrides (`match_player_stats`), awards, penalties.
5.  Set the winner and advance the knockout link where applicable.
6.  Mark the match `finished`.
7.  Rebuild `football_ratings` for the match's players and bump their
    `card_version`.
8.  Write audit records.

Player, tournament and standings stats are **views** over these source
records, so there is nothing else to persist or recalculate.

If a critical step fails, roll back the transaction.

Make finalization and event submission idempotent. Use stable
operation/event IDs and database uniqueness constraints to prevent
duplicates on retry.

### 5.6 Security and privacy

Implement RLS for every table exposed to user-facing clients.

Required policy areas:

-   Public read access only for intentionally public data.
-   Users can edit only their own linked profile.
-   Phone numbers are visible only to the profile owner and authorized
    admins.
-   Captains and owners can manage only their own team's permitted data.
-   Claim approvals are restricted to the relevant team leadership or
    admins.
-   Only admins can create/edit tournaments and enter or correct match
    records.
-   Admin privileges are assigned and managed through trusted
    server-side operations.
-   Blocked accounts (`accounts.status = 'blocked'`) cannot write
    anything; every write policy and function checks `is_active()`.
-   Deleted profiles (`people.deleted_at` set) are excluded from every
    public read.

**Abuse limits** (step 5.6, Free plan, so in the database rather than a separate service): 10 profile reports per account per day, 10 files per hour into one storage folder (admins exempt); see `schema.md` 6 and 8. **HTTP headers** (`next.config.ts`): no framing by other sites (`X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a `Permissions-Policy` that turns off microphone and location and keeps the camera to this site (`capture` on the photo inputs), and no `X-Powered-By`. A full Content-Security-Policy is left for step 5.7 (Sentry adds script sources). `supabase/tests/database/064_security_invariants.test.sql` keeps the RLS, grant, function, view and bucket rules from regressing; `docs/security-review.md` is the checklist.

Use private storage for match documents and evidence. Do not place
private phone numbers or other sensitive information in public profile
URLs, image metadata, or public API responses.

------------------------------------------------------------------------

## 6. Real-Time Match Updates and Weak Connectivity

The PRD identifies match-day reliability and weak connections as
important requirements.

### 6.1 Real-time

Use Supabase Realtime to publish relevant match updates.

Recommended flow:

1.  Admin submits a match event.
2.  The server validates and persists the event.
3.  The database updates the authoritative score.
4.  The public match page receives the relevant update.
5.  The UI displays the confirmed score.

Do not treat a browser-only optimistic score as the authoritative
result.

Subscribe only to the relevant match or tournament data. Avoid
unnecessarily broad subscriptions.

The Free plan allows 200 concurrent Realtime connections. If a
subscription is refused or drops, the public match page falls back to
polling every ~15 s.

### 6.2 Match console reliability

Use:

-   Zustand for local match-console interaction state.
-   TanStack Query for server-state caching and synchronization.
-   Dexie.js for IndexedDB-backed pending operations.
-   Sonner for save, retry, and failure feedback.

Suggested operation flow:

1.  Admin records an event.
2.  The interface immediately shows the event as pending.
3.  The operation is persisted locally if connectivity is unavailable.
4.  The application sends it to the server.
5.  The server validates and stores it using an idempotency key.
6.  The interface marks it as confirmed.
7.  Failed operations remain visible and can be retried.

Show clear save states such as `Saving`, `Saved`, `Pending sync`, and
`Failed`. Do not silently discard an event.

The idempotency key is a UUID made on the device for each operation and
stored in the `operation_keys` table (`schema.md` 4.6). A retried call
with the same key returns the first result instead of writing again.

The first release does not need to be a fully offline application. Focus
on reliable event queuing and recovery.

------------------------------------------------------------------------

## 7. Player Cards, Images, and Sharing

The PRD requires:

-   One locked card design for every player (`design.md` section 8,
    reference `card-mock.html`). No tiers.
-   A 1080×1920 PNG for story sharing.
-   A 1200×630 link-preview image.
-   Photo auto-fit and background removal on the phone.
-   English text only for now.
-   Mobile Web Share API support where available.

### Recommended tools

  Tool                          Responsibility
  ----------------------------- -----------------------------------------------------
  `@mediapipe/tasks-vision`     In the browser: Face Detector (auto-fit) + Image
                                Segmenter, selfie model (background removal)
  `react-easy-crop`             Let the player drag/zoom the photo inside the card frame
  Sharp                         Resize and optimise uploads; compose the OG image
  Playwright-core +             Screenshot the real card component to PNG on the server
  `@sparticuz/chromium`         
  Web Share API                 Share the generated image file from supported browsers

### Why not `@vercel/og` for the card

The locked card uses `clip-path`, CSS masks, layered gradients, blur
and drop-shadow filters. `@vercel/og` (Satori) supports only a subset of
CSS (flexbox, no masks or filters), so the card would have to be built
twice and would never look the same. Instead, **one React card
component** is used everywhere:

1.  On screen in the app.
2.  On an internal page `/card-render/[personId]`, which Playwright
    screenshots for the story PNG.
3.  The OG image (1200×630) is the same render, placed on a branded
    background with Sharp.

### Rendering approach

-   **Story export:** a Node.js route handler (`/api/card/[personId]/story.png`)
    launches Chromium (`@sparticuz/chromium` on Vercel), opens
    `/card-render/[personId]` at 1080×1920, waits for fonts and images,
    and takes a screenshot.
-   **Cache:** save the PNG to the `generated-cards` bucket as
    `{person_id}/{card_version}-story.png`. Serve the cached file until
    `football_profiles.card_version` changes (new stats, photo, team or
    rating). Most shares never start a browser.
-   **Function settings:** Node runtime (not Edge), memory ≥ 1024 MB,
    timeout ~20 s. If cold starts or size limits become a problem on
    Vercel, move the render route to a small container (e.g. Cloud
    Run). The app code doesn't change.
-   **Version pairing (likely to break):** `@sparticuz/chromium` follows
    Chromium's version numbers, not semver, and is built mainly for
    Puppeteer. Pin `playwright-core` and `@sparticuz/chromium` to a pair
    whose Chromium majors match (e.g. at time of writing playwright-core
    1.65 drives Chromium 159, while the latest `@sparticuz/chromium` was
    158: not a match). Upgrade them together only. The package needs
    Node ^22.17 or ^24 (we use 24). If the ~60 MB binary is too big for the function bundle,
    use `@sparticuz/chromium-min` with the pack hosted separately.
-   **Cache cleanup:** when a new `card_version` is rendered, delete that
    person's older files in `generated-cards` (1 GB Free storage).
-   **Link preview:** `/api/card/[personId]/og.png`, a second screenshot
    (`/card-render/[personId]?format=og`, 1200×630) taken in the same
    browser launch as the story, and cached beside it. (Decided
    2026-12-07, step 4.5: the preview carries the LEGACY wordmark in
    the display font, which Sharp can't draw on Vercel, where no fonts
    are installed.)
-   **On mobile:** Web Share API with a file where supported; download
    fallback on desktop or unsupported browsers.

**Built in step 4.5 (decided 2026-12-07):**
-   **Pinned pair:** `playwright-core` **1.63.0** (drives Chromium 153)
    with `@sparticuz/chromium` **153.0.0**, the newest pair whose
    Chromium majors match (1.64 drives 156 and 1.65 drives 159; the
    package skips both). `@playwright/test` (e2e) stays on its own
    version. Upgrade the pair together only.
-   **Where Chromium comes from:** on Vercel (`VERCEL` set),
    `@sparticuz/chromium`'s binary; locally, `playwright-core`'s own
    Chromium, installed once with `pnpm exec playwright-core install
    chromium`. Both packages are `serverExternalPackages`, and the
    Chromium pack is traced into the two route functions.
-   **One render per `card_version`:** the first request for either
    image renders **both** (story, then preview) in one browser launch,
    uploads them as `{person_id}/{card_version}-story.png` and
    `-og.png`, then deletes that person's other files. Later requests
    read the cached file. The routes answer with the PNG bytes
    (`Cache-Control: public, max-age=300`), so Web Share can fetch them
    from our own origin.
-   **Who writes:** a server-only Supabase client with the secret key
    (`lib/supabase/admin.ts`); nothing else in the app uses it.

### Photo pipeline (in the browser, before upload)

1.  Load the MediaPipe models lazily, only when the photo step opens
    (keeps other pages light). Host the `.wasm` and `.tflite` model files
    on our own domain/CDN. `@mediapipe/tasks-vision` is on 1.x now (older
    guides assume 0.10.x): check the wasm and model paths against the
    installed version in step 1.7.
2.  Face Detector → face box → compute the crop so the head lands in
    the card's head zone (`design.md` 8.5).
3.  Image Segmenter (selfie model) → person mask → transparent PNG
    cut-out, with the mask edge softened 2–3 px.
4.  The player previews on the real card, adjusts with `react-easy-crop`,
    or switches to "Keep original background".
5.  Resize in the browser (original ≤ 1600 px WebP, cut-out ≤ 1200 px
    PNG), upload both **straight to Supabase Storage** (Vercel functions
    reject request bodies over 4.5 MB), then call the server with the
    storage paths + crop JSON; the server re-checks type and size, and
    Sharp re-encodes both.
6.  Fallbacks: no face → centred crop; model fails to load (old phone)
    → manual crop with original background.

**Team logo and jersey** (step 2.2) take a shorter road: the browser
square-crops and resizes them (512 px logo, 800 px jersey, WebP), and the
two small blobs travel inside the `registerTeam` server action together
with the form fields (`serverActions.bodySizeLimit` raised to 3 MB). The
action creates the team first, because an owner may only upload into a
folder named after an existing team (`schema.md` 8), then uploads through
the caller's own client, re-encodes with Sharp and attaches the paths with
`update_team`. Only card photos go straight to Storage.

### Supabase Storage buckets

Bucket names match `schema.md` section 8.

  Bucket              Contents                              Access
  ------------------- ------------------------------------- ---------------------
  `avatars`           Original photos + card cut-outs       Public
  `team-logos`        Team logos                            Public
  `team-jerseys`      Team jersey photos                    Public
  `team-sheets`       Paper team sheet photos (evidence)    Private
  `tournament-media`  Tournament logos + banners            Public (admin writes)
  `generated-cards`   Cached story + OG PNGs                Public (server writes)

Apply file type, size, and upload authorization restrictions.

------------------------------------------------------------------------

## 8. Tournament UI and Visualization

  Feature                     Recommended implementation
  --------------------------- ----------------------------------
  League standings            HTML table / TanStack Table
  Player leaderboards         TanStack Table
  Knockout bracket            Custom SVG/CSS
  Player performance charts   Recharts
  Tournament statistics       Recharts and summary components
  Fixture list                Responsive server-rendered list
  Match event timeline        Custom React components
  Match console               React + Zustand + TanStack Query

For the knockout bracket, keep the bracket data model separate from the
visualization. The database should define match relationships and
advancement; the frontend should only render them.

------------------------------------------------------------------------

## 9. Authentication and Authorization

Use Supabase Auth with Google and Facebook providers, as required by the
PRD.

The application has no mutually exclusive account types. A person can be
a player, captain, owner, and admin simultaneously.

Authorization should be based on relationships and permissions:

-   Global admin permission.
-   Owner relationship to a specific team.
-   Captain relationship to a specific team.
-   Person/account ownership for profile editing.
-   Public visitor access for public pages.

Do not rely on a frontend role label to authorize an operation. Verify
permissions server-side and enforce them through RLS or trusted database
functions.

Phone OTP is a later-phase requirement and should not delay the initial
Google/Facebook authentication implementation.

### Account rules (`prd.md` 6.5)

-   **One account per email.** Turn on Supabase automatic identity
    linking, so Google and Facebook with the same verified email become
    one user. `accounts.email` has a unique index as a safety net.
-   **Email required.** Request the `email` scope from both providers. If
    a provider returns no email (some Facebook accounts), Supabase may
    reject the login at the callback (an `error` / `error_description`
    query param) before any trigger runs; the auth callback route must
    catch that and show the "Please continue with Google" screen. The
    provider setting `email_optional` stays **off** (the default), so
    this callback path is the normal one. If the user is created anyway,
    the sign-up trigger marks the account `blocked` with reason
    `no_email`. Verify which path happens with a real phone-only Facebook
    account in step 1.9 (1.4 is Google only).
-   **Duplicate email.** If identity linking doesn't merge Google and
    Facebook (e.g. Facebook's email isn't treated as verified), the
    trigger blocks the second account with reason `duplicate_email`
    instead of failing on the unique index.
-   **Blocklist.** The sign-up trigger checks `blocked_emails`. A
    blocklisted email is blocked immediately. The trigger never raises
    an error, because that breaks Supabase sign-up with a generic
    message.
-   **Session check.** `proxy.ts` (with `@supabase/ssr` 0.12.x) refreshes
    the session, reads `accounts.status` on every request and signs out
    blocked accounts (or logins with no `accounts` row), sending them to
    `/login?blocked=<reason>`. "Cached briefly" = the result is kept in a
    60-second httpOnly cookie; it only decides which screen to show, and
    RLS (`is_active()`) remains the real guard on every write. Navigation links never use `prefetch={true}` (it keeps a full copy of a page in the browser for 5 minutes, so taps between those pages never reach the proxy): built pages use Next's default prefetch.
-   **Providers in one place.** `features/authentication/providers.ts`
    lists the sign-in providers; the login page draws one button per
    entry and the sign-in action refuses anything not listed. Google
    only until step 1.9 adds Facebook. An entry can carry extra
    provider parameters that the sign-in action passes on: Google has
    `prompt=select_account`, so it always shows the account chooser
    instead of silently reusing the browser's Google session (step
    2.9). Facebook has none: its only equivalent
    (`auth_type=reauthenticate`) asks for the password every time.
-   **Local development** signs in against **local Supabase** (Google
    provider in `supabase/config.jsonc`, keys in `supabase/.env`;
    `.env.local` points the app at `http://127.0.0.1:54321`). See
    `CLAUDE.md` commands.
-   **One profile per account** is enforced by the unique
    `people.account_id`.

------------------------------------------------------------------------

## 10. Testing Strategy

Testing is essential because incorrect match calculations can affect
player records, tournament standings, leaderboards, and knockout
progression.

### Recommended testing tools

  Tool                         Purpose
  ---------------------------- ----------------------------------------
  Vitest                       Unit tests for business logic
  React Testing Library        Component behavior
  Playwright                   End-to-end user journeys
  Supabase local development   Local database/auth integration
  pgTAP                        PostgreSQL function and database tests
  axe (@axe-core/playwright)   WCAG 2.1 AA checks inside the e2e run
                               (`e2e/accessibility.spec.ts`, step 5.5)
  Lighthouse                   Mobile scores of the public pages on a
                               production build (`pnpm lighthouse`,
                               step 5.5; target 90+ in every category)

### Essential test scenarios

1.  A player cannot edit another person's profile.
2.  A captain cannot manage another team's squad.
3.  A person cannot have two current team memberships for the same
    sport.
4.  A user claiming an existing profile does not create a duplicate
    person.
5.  Only approved teams can enter a tournament.
6.  A finished match updates player statistics correctly.
7.  Reopening and correcting a match recalculates affected statistics.
8.  Retrying an event does not duplicate a goal or card.
9.  Penalty shootout goals do not count as normal player goals.
10. Clean-sheet rules and overrides work correctly.
11. Knockout progression occurs once and only for the correct winner.
12. Phone numbers are not visible to unauthorized users.
13. A weak connection does not silently lose match events.
14. Public pages work without authentication.
15. A second sign-in with the same email (other provider) lands on the
    same account; the account cannot create or claim a second profile.
16. A provider login with no email ends blocked, with the right message.
17. A deleted profile disappears from every public page and search, and
    its email cannot sign up or claim again; unblocking restores sign-in.
18. Deleting a profile with match history is refused; unlink-and-block
    keeps the stats and returns the profile to unclaimed.
19. The card render matches a baseline made from `card-mock.html`
    (visual snapshot test, run in the official Playwright Docker image so
    font rendering is identical), and the cache re-renders only when
    `card_version` changes.
20. The photo step works with: no face, several faces, a small photo,
    and the MediaPipe models failing to load.

### Business-rule tests

Create unit tests for the PRD's rating formula, including:

-   Appearance points.
-   Position-dependent goal points.
-   Assist points.
-   Clean-sheet points.
-   Save points.
-   Match awards.
-   Yellow/red card deductions.
-   Own-goal deductions.
-   Three-appearance display threshold ("NEW" before that).
-   Confidence factor and the 40–99 clamp.

(There are no card tiers for now.)

Also test standings calculations, tie handling, and knockout advancement
against explicitly agreed tournament rules.

------------------------------------------------------------------------

## 11. Deployment and Infrastructure

### Recommended deployment

  Service                 Responsibility
  ----------------------- ------------------------------------------
  Vercel (Hobby)          Next.js hosting and deployments
  Supabase Cloud (Free)   PostgreSQL, Auth, Realtime, Storage
  GitHub                  Source control and collaboration
  GitHub Actions          CI checks and automated testing
  Sentry (Developer)      Runtime error monitoring
  Vercel Analytics        Usage analytics
  Vercel Speed Insights   Performance metrics
  Cloudflare (optional)   DNS and additional CDN/security services

### Free-plan limits and how we handle them

Free plans only. Limits as of 2026-11 (re-check before launch):

  Limit                                   Handling
  --------------------------------------- ----------------------------------------
  Supabase: 2 active free projects        Dev = local Supabase CLI (Docker
                                          Desktop); one cloud project = prod;
                                          the second slot optional for staging
  Supabase: pauses after 7 idle days      Daily Vercel cron (Hobby allows one a
                                          day) runs a tiny query to keep prod
                                          awake between tournaments
  Supabase: no backups, no PITR           Regular `supabase db dump` exports
                                          (schema + data) kept off-platform;
                                          one restore into local Supabase
                                          tested before launch
  Supabase: 500 MB DB, 1 GB storage,      Photos resized in the browser; WebP;
  5 GB egress                             old generated cards deleted
  Supabase: 200 concurrent Realtime       Polling fallback on public match pages
  Vercel Hobby: non-commercial only       No sponsorship, ads or fees in the
                                          app; move to Pro if that changes
  Vercel: 4.5 MB request body             Uploads go straight to Storage, not
                                          through functions
  Sentry Developer: 5k errors/month,      Enough; use `tunnelRoute` so ad
  1 user                                  blockers don't drop events
  Vercel Analytics / Speed Insights:      Turn on only at launch (plan 5.7)
  small free allowances                   

### Function region (decided 2026-12-02, step 2.8)

Vercel functions run in **`icn1` (Seoul)**, the same region as the
Supabase project, set in `vercel.json` (`"regions": ["icn1"]`). Every
server render and server action makes several database calls, so a
function in Washington (`iad1`, the default) paid a trans-Pacific round
trip per call; the phone test showed `x-vercel-id: bom1::iad1`. Hobby
allows one function region, which is all we need. If the Supabase
project ever moves, move this region with it. The project's region in
the Vercel dashboard must not override it (check `x-vercel-id` ends in
`::icn1` after a deploy).

Pages also start independent reads together (`Promise.all`) instead of
one after another, and per-request reads that the layout and the page
both need (`getSignedInAccount`, `getMyPersonId`, `isAdmin`) are
wrapped in React `cache()` so they run once per request.

### Environment management

Use separate development and production environments.

Keep secrets in the deployment platform's environment-variable
configuration.

Typical environment variables:

``` env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

SUPABASE_SECRET_KEY=

NEXT_PUBLIC_APP_URL=

NEXT_PUBLIC_SENTRY_DSN=
SENTRY_AUTH_TOKEN=
SENTRY_ORG=
SENTRY_PROJECT=

CRON_SECRET=
```

Use Supabase's publishable (`sb_publishable_…`) and secret
(`sb_secret_…`) keys; the legacy `anon` / `service_role` keys are being
retired by end of 2026, and projects restored from a pause don't get
them. Never expose the secret key through `NEXT_PUBLIC_` variables.
`CRON_SECRET` protects the keep-alive cron route.

Keep local `.env` files out of version control. Commit an `.env.example`
containing variable names but no secrets.

### Go-live checklist (step 1.9)

Done by hand in the dashboards (the code never touches them). `<app>` = the Vercel address
(**`legacy-bbhsaa.vercel.app`**), `<ref>` = the Supabase project ref.

1.  **Database.** Apply the migrations to the cloud project from the repo:
    `pnpm supabase login`, `pnpm supabase link --project-ref <ref>` (asks for the database
    password), `pnpm supabase db push --remote`. **`--remote` is required**: the current CLI targets
    the local database by default (corrected 2026-12-08). This applies `supabase/migrations/` only;
    it never runs `supabase/seed.sql` (local sample data). Re-run `db push --remote` whenever a step
    adds a migration,
    before that code is deployed.
2.  **Supabase → Authentication → URL configuration.** Site URL `https://<app>`. Redirect URLs:
    `https://<app>/auth/callback` and, for preview deployments, the Vercel preview pattern
    `https://*-<vercel-team>.vercel.app/auth/callback`.
3.  **Supabase → Authentication → Providers.** Google and Facebook on (client id + secret),
    "Allow users without an email" **off** for both; **Email** provider **off**. Automatic identity
    linking on (the default), so the same verified email via Google and Facebook is one user.
4.  **Google Cloud → OAuth client.** Authorised JavaScript origin `https://<app>`. The redirect
    URI stays Supabase's (`https://<ref>.supabase.co/auth/v1/callback`).
5.  **Meta for Developers → the Facebook app.** Facebook Login → Valid OAuth Redirect URIs:
    `https://<ref>.supabase.co/auth/v1/callback`. App settings → Basic: App domain `<app>`,
    Privacy Policy URL `https://<app>/privacy`, User data deletion → instructions URL
    `https://<app>/data-deletion`. Permissions: `email` and `public_profile`. Then switch the app
    to **Live**: until then only people with a role on the app can sign in.
6.  **Vercel → the project → Settings.** Node.js version 24. Environment variables:
    `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (cloud values; Production
    and Preview), `SUPABASE_SECRET_KEY` (server only, Production and Preview; the card images of
    step 4.5 need it; added to this list 2026-12-08 after the live card routes failed without it),
    `NEXT_PUBLIC_APP_URL=https://<app>` (**Production only**: previews use the
    address the browser is on). Don't set `ENABLE_DEV_DESIGN`. Preview deployments use the same
    (production) Supabase project until a staging project is added (second free slot), before
    Phase 3.
7.  **After the first deploy.** Open `https://<app>/privacy` and `/data-deletion`; sign in with
    Google; run `supabase/snippets/make-admin.sql` with your email in the cloud SQL editor; then
    the Gate 1 checks on real phones (`plan.md`).
8.  **Launch setup (step 5.7).** Sentry project and its env vars, `CRON_SECRET`, Vercel Analytics
    and Speed Insights, Facebook app Live, the first backup and a test restore: step by step in
    **`docs/operations.md` section 2**, which also covers deploys (migrations first), backups,
    the keep-alive cron, Sentry and the report-only Content-Security-Policy.

### Reliability

Before the first tournament:

-   Set up regular `supabase db dump` exports (Free plan has no backups): `pnpm db:backup` (step
    5.7, `docs/operations.md` 3).
-   Test a restore of a dump into local Supabase: `pnpm db:restore-local <folder> --yes`.
-   Confirm the keep-alive cron is running (`/api/keep-alive`, daily; `docs/operations.md` 4).
-   Verify Google and Facebook sign-in on real phones.
-   Test match event entry on a weak mobile connection.
-   Test retry and duplicate prevention.
-   Monitor server and database errors.
-   Confirm the admin match console remains usable at 360px width.

------------------------------------------------------------------------

## 12. Technologies to Avoid Initially

  -----------------------------------------------------------------------
  Technology              Recommendation          Reason
  ----------------------- ----------------------- -----------------------
  Express.js              Do not add initially    Next.js and Supabase
                                                  cover the current
                                                  backend requirements

  MongoDB                 Do not use              PostgreSQL is better
                                                  suited to the
                                                  relational domain

  Prisma                  Not required initially  SQL migrations and
                                                  generated Supabase
                                                  types are sufficient

  Redux Toolkit           Not required            Zustand is enough for
                                                  the expected client
                                                  state

  Socket.io               Not required            Supabase Realtime
                                                  covers the initial
                                                  live-score use case

  Microservices           Avoid                   Adds deployment and
                                                  operational complexity

  Kubernetes              Avoid                   Not justified for the
                                                  initial application

  Firebase                Avoid                   Duplicates services
                                                  already provided by
                                                  Supabase

  Heavy graph libraries   Avoid initially         A custom SVG/CSS
                                                  bracket is sufficient

  GSAP for every          Avoid                   Motion is sufficient
  animation                                       for most UI
                                                  interactions
  -----------------------------------------------------------------------

These are initial architecture decisions, not permanent restrictions.
Reconsider a technology only when a concrete requirement justifies it.

------------------------------------------------------------------------

## 13. Implementation by Release Phase

  -----------------------------------------------------------------------
  PRD phase                           Stack and implementation focus
  ----------------------------------- -----------------------------------
  Phase 0 --- Specification           Confirm permissions, business
                                      rules, schema, app flows, and
                                      design

  Phase 1 --- Identity and profiles   Next.js, TypeScript, Supabase Auth
                                      (email rules, blocklist), RLS,
                                      Storage, shadcn/ui, MediaPipe photo
                                      pipeline, basic moderation

  Phase 2 --- Teams                   Team relationships, invitations,
                                      claims, Zod, React Hook Form,
                                      database policies

  Phase 3 --- Tournaments and matches PostgreSQL functions, transactions,
                                      match console, Realtime, Dexie.js

  Phase 4 --- Statistics and cards    Derived-statistics engine,
                                      Recharts, Playwright, Sharp, Web
                                      Share API

  Phase 5 --- Polish                  Sentry, performance optimization,
                                      database/security tests, audit
                                      interface

  Later                               AI team-sheet scanning, historical
                                      data import, cricket, notifications
  -----------------------------------------------------------------------

Do not build later-phase features before the core identity, team, match,
and statistics workflows are reliable.

------------------------------------------------------------------------

## 14. Final Architecture Decisions

The initial implementation should follow these decisions:

1.  **Frontend:** Next.js App Router with TypeScript, Tailwind CSS, and
    shadcn/ui.
2.  **Backend:** Supabase, using Next.js server-side code for
    application operations.
3.  **Database:** PostgreSQL, with SQL migrations, RLS, constraints, and
    database functions.
4.  **Authentication:** Supabase Auth with Google and Facebook
    providers.
5.  **Live updates:** Supabase Realtime.
6.  **State management:** Zustand for complex local UI state; TanStack
    Query for client-side server-state synchronization.
7.  **Animations:** Motion as the primary animation library; GSAP only
    when needed.
8.  **Match reliability:** IndexedDB-backed pending operation queue with
    idempotent server operations.
9.  **Statistics:** Derived from source match records and recalculated
    after corrections.
10. **Player cards:** one React card component. Playwright-core +
    `@sparticuz/chromium` screenshot it for the story PNG (cached by
    `card_version`); Sharp builds the link preview and processes
    uploads; MediaPipe does auto-fit and background removal in the
    browser.
11. **Accounts:** one account per email, one profile per account, email
    required, admin delete + email blocklist.
12. **Testing:** Vitest, React Testing Library, Playwright, and pgTAP.
13. **Deployment:** Vercel and Supabase Cloud.

### Final principle

Build a reliable tournament record system first and a polished football
experience on top of it.

The integrity of player identities, team memberships, match events,
statistics, standings, and audit history is more important than adding
advanced animations or visual effects early.
