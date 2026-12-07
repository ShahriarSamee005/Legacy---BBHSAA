# App Flow — Alumni Football Tournament App

> Companion to `prd.md` (requirements) and `schema.md` (database).
> Feature IDs in brackets (e.g. [A2]) point to `prd.md`.

---

## 1. Sitemap

```
PUBLIC (no login)
/                                  Home dashboard [D1–D3]
/tournaments                       All tournaments (live, upcoming, completed)
/tournaments/[slug]                Tournament page, tabs:
    ?tab=overview                  dates, teams, format, awards
    ?tab=fixtures                  upcoming matches by stage / round
    ?tab=results                   finished matches
    ?tab=standings                 group tables + knockout bracket
    ?tab=leaderboards              scorers, assists, saves, clean sheets, MOTM, best defender
    ?tab=teams                     participating teams
/matches/[id]                      Match page: score, events timeline, lineups, awards (live updates)
/teams                             All active teams
/teams/[id]                        Team page: logo, owner, captain, squad, record, results
/players                           Player search (name, batch, position, team):
                                   ?q=&batch=&position=&team=<team id> (team: current squad of an
                                   active team; step 2.7); 30 per page + "Show more"
/players/[id]                      Player profile + card view + share
/owners/[id]                       Owner profile: teams owned + their squads

AUTH
/login                             Google / Facebook (Facebook from step 1.9). Also shows the
                                   blocked screen (?blocked=<reason>) and sign-in errors (?error=signin)
/auth/callback                     Finishes a provider sign-in (internal, no page)
/onboarding                        Create football ID or claim an existing one

MY ACCOUNT (logged in)
/me                                Edit my profile
/me/invites                        Team invites (accept / decline)
/me/claims                         My claim requests + status
/me/teams                          Teams I own or captain (shortcut to manage)

TEAM MANAGEMENT (owner / captain of that team)
/teams/register                    Register a new team
/teams/[id]/manage                 Squad, invites, add unclaimed player, jersey numbers,
                                   captain (owner only), claims for this team, team details (owner only)

ADMIN
/admin                             Approvals queue (teams, claims) + today's matches
/admin/teams                       All teams incl. pending; create a team for an owner
/admin/people                      Search, edit, merge people
/admin/people/[id]/edit            Edit a person's details (step 5.2)
/admin/people/merge?drop=[id]      Merge a duplicate into another person (step 5.2)
/admin/tournaments                 List + create
/admin/tournaments/[id]            Builder: settings, teams, stages, groups, fixtures, awards
/admin/matches/[id]                Match console: team sheets → live → full time
/admin/reports                     Profile reports + moderation actions
/admin/blocked                     Blocked emails (view, unblock)
/admin/admins                      Grant / remove admin (step 5.4)
/admin/audit                       The audit log: filter by admin, match or person (step 5.4)
/admin/settings                    Rating weights (step 4.6: save → every rating recalculated)

LEGAL (public, static; needed by the Facebook app before going live)
/privacy                           Privacy policy
/data-deletion                     Data deletion instructions

INTERNAL
/card-render/[personId]            Card page that the server screenshots (not linked, not indexed)
/api/card/[personId]/story.png     1080×1920 story PNG (cached by card_version)
/api/card/[personId]/og.png        1200×630 link-preview PNG
/dev/design                        Component gallery; development only (404 in production)
```

### Navigation
- **Bottom tab bar (mobile)**, top nav on desktop: **Home · Tournaments · Teams · Players · Me**
- **Me** shows: my profile, my card, invites (badge count), my teams, and **Admin** if the user is an admin.
- Logged-out users see **Sign in** in place of **Me**.

---

## 2. Sign up and football ID [A1, A2, A4]

```mermaid
flowchart TD
    A[Tap Sign in] --> B{Google or Facebook}
    B --> B1{Provider gave an email?}
    B1 -- no --> X1[Stop: 'We need an email. Please continue with Google.'<br/>signed out]
    B1 -- yes --> B2{Email blocked?}
    B2 -- yes --> X2[Stop: 'This account can't be used.'<br/>signed out]
    B2 -- no --> C[Account created / logged in<br/>same email = same account]
    C --> D{Account already linked to a person?}
    D -- yes --> Z[Go to Home]
    D -- no --> E[Onboarding: 'Has someone already added you?'<br/>Search unclaimed profiles by name + batch]
    E --> F{Found an unclaimed profile that's me?}
    F -- yes --> G[Send claim request]
    G --> H[Claim pending — wait screen<br/>can browse the app meanwhile]
    F -- no --> I[Create football ID:<br/>name, nickname, batch, position, phone optional]
    I --> P[Card photo step — see 2a]
    P --> J[Profile live → card reveal]
```

**Steps: create a new ID**
1. Sign in with Google or Facebook. The app checks for an email and the blocklist first [A8, A9, A11].
2. Onboarding asks: *"Has a captain or admin already added you?"* and shows a search (name + batch).
3. No match → **Create my football ID**: full name (prefilled from the login), nickname, batch year, position (GK/DEF/MID/FWD, required), phone (optional, private: only the player and admins see it). **Everyone** goes through this, including people who only want to own a team; every ID starts with zero stats.
4. **Card photo** (2a). It can be skipped; the card then shows a silhouette.
5. Profile goes live. The **card reveal** plays, with rating **NEW** and a share button. (Step 4.4: **Save** or **Skip for now** on the photo step opens the player's profile in Card view, `/players/{id}?view=card&reveal=1`, and the reveal plays once; the share button arrives in 4.5.)

**Rules**
- **One account per email, one profile per account** [A8]. The "Create" and "Claim" options disappear once the account has a profile.
- If the user skips the search and creates a new ID while an unclaimed match exists, admins can **merge** them later [A6].
- **Who is signed in** (decided 2026-12-07, step 2.9, from the Gate 2 run): every onboarding screen (claim search, create form, wait screen, photo step) shows **"Signed in as {email}"** and a **Sign out** button in its header, so someone without a football ID, or in the wrong account, can always leave; on a phone, `/me` (the only other Sign out) sends such an account back to onboarding. **Continue with Google** always shows Google's account chooser (`prompt=select_account`), so a shared phone can switch accounts; Facebook has no such option short of asking for the password every time, so it stays as it is.
- **When onboarding shows:** right after sign-in, an account with no football ID goes to `/onboarding`; `/me` also sends it there. Other pages stay browsable. `/onboarding` for an account that already has an ID goes to its own profile, except **`/onboarding?step=photo`**: the card photo step (2a). Creating the ID goes there; **Save** or **Skip for now** then goes to the player's profile. Later photo changes use **Change card photo** on `/me`.
- A user **can** create a new ID while his claim is pending. Before saving, he's asked to confirm: *"This cancels your claim for {name}."* Creating the ID sets the claim to **cancelled**; if he really was that player, admins merge the two profiles later [A6].

**Steps: claim an existing profile** (decided 2026-12-01, step 2.6)
1. `/onboarding` step 1: *"Has someone already added you?"* Search by name (2+ letters) with an optional **batch** filter. Only **unclaimed**, not deleted profiles are listed (avatar, name, batch, current team). Below the results: **None of these are me → Create my football ID** (`/onboarding?step=create`).
2. **This is me** opens the claim form: the chosen profile, an optional message (up to 500 characters, e.g. *"I'm Rahim from batch 2012"*) and, **only if the profile has no football profile yet** (an unclaimed owner an admin created), the position tiles (required). **Send claim request** → `submit_claim`.
3. While the claim is pending, `/onboarding` shows the **wait screen**: the claim's status card, who reviews it (the team's captain/owner or an admin), **Withdraw claim** (`cancel_my_claim`) and **Create my own ID instead** (goes to the create form, which asks to confirm first). The rest of the app stays browsable.
4. Approved → the account is linked to the profile; `/onboarding` then goes to his profile and `/me` works. A rejected claim shows above the search on `/onboarding` with its reason; he can claim again or create his own ID.
- `/me/claims` lists all his claims, newest first (pending, approved, rejected with reason, cancelled), with **Withdraw** on the pending one. It works before he has a football ID.

### 2a. Card photo: auto-fit and background removal [P8–P10]
All of this runs **on the phone**, before upload.

```mermaid
flowchart TD
    A[Pick or take a photo] --> B{At least 600 px wide?}
    B -- no --> B1[Warning: 'Photo is small, card may look blurry'<br/>continue or pick another]
    B -- yes --> C[Detect face + shoulders]
    B1 --> C
    C --> D{Faces found?}
    D -- none --> D1[Start from a centred crop]
    D -- one --> E[Auto-frame: head placed in the card's head zone]
    D -- several --> D2[Use the largest face<br/>tap another face to switch]
    D1 --> F
    D2 --> E
    E --> F[Remove background → person cut-out]
    F --> G[Live preview on the real card]
    G --> H{Player happy?}
    H -- adjust --> G1[Drag / pinch to reposition]
    G1 --> G
    H -- cut-out looks wrong --> G2[Toggle 'Keep original background'<br/>edges fade into the card]
    G2 --> G
    H -- yes --> I[Save: upload original + cut-out + crop position]
```

- The original photo is always kept. The cut-out and the crop position are saved beside it, so the card can be re-framed later without asking the player again.
- The same step is used from **Me → Edit profile → Change card photo**, and by captains and admins adding photos for unclaimed players.

---

## 3. Claim review [A4]

```mermaid
flowchart LR
    A[Claim submitted] --> B{Profile is in a team?}
    B -- yes --> C[Shows in that team's manage page<br/>+ admin queue]
    B -- no --> D[Shows in admin queue only]
    C --> E{Captain / owner / admin decides}
    D --> E
    E -- approve --> F[Person linked to account<br/>user notified on next visit]
    E -- reject --> G[Claim rejected with reason<br/>user can create new ID or retry]
```

- Only one **pending** claim per profile at a time.
- A claim is **cancelled** automatically if the claimant creates his own football ID first (section 2); a cancelled claim drops out of every review queue.
- Approval is refused if the claiming account already has a profile.
- Once a profile is claimed, the user can edit it; existing stats and memberships stay.
- **Where reviewers see them:** the **Claims** tab on `/teams/[id]/manage` (owner, captain, admin) lists pending claims for profiles **currently** on that team; `/admin` lists every pending claim. Each row shows the profile (photo, name, batch) beside the claimant (login name, message, and the login email for admins only) → **Approve** / **Reject** (reason, 3–500 characters, shown to the claimant).
- Nobody can review his own claim. The claimant can **withdraw** a pending claim (→ `cancelled`).
- If the claim carries a position (the profile had no football profile), approval creates the football profile with it (decided 2026-12-01, step 2.6).

---

## 4. Register a team [T1, T2]

### 4a. Owner registers it himself
```mermaid
flowchart TD
    A[/teams/register] --> B[Form: team name, short name;<br/>logo, jersey photo, team colour optional<br/>Owner = me]
    B --> C[Team status: PENDING]
    C --> D[Admin queue]
    D -- approve --> E[Team ACTIVE<br/>I am owner]
    D -- reject --> F[REJECTED + reason shown to requester]
    E --> G[Prompt: add players and appoint a captain]
```
- The requester must already have a football ID (onboarding comes first). Owning a team doesn't put him in the squad; he can add himself, or not.
- The team name must be unique among active and pending teams.
- **Logo**, **jersey photo** and **team colour** are optional; the owner can add or change them later on the manage page (Team tab).
- **Logo** and **jersey photo**: square-cropped on upload. **Team colour**: a colour picker, with an eyedropper on the uploaded jersey and logo to pick the real colour (default colour if none is picked). The app works out a readable text colour (white or navy) by itself.

### 4b. Admin creates it for an owner
1. `/admin/teams` → **Create team**.
2. Name, short name, logo, jersey photo, team colour. Logo and jersey can be added later if the owner hasn't sent them yet.
3. **Owner**: search existing people, or **create an unclaimed owner** (name required; batch and phone optional) via `admin_create_person`. The phone is private (`people_private`), never shown on public pages.
4. Team is **ACTIVE** immediately (no approval step).
5. Admin adds the first players and appoints the captain, or hands it to the captain.

---

## 5. Appoint captain [T3]
1. Owner (or admin) opens `/teams/[id]/manage` → **Captain**.
2. Picks from the **current squad**.
3. If the chosen player is **unclaimed**, warn: *"This player can't log in yet, so he can't manage the squad until he claims his profile."* Allow it anyway.
4. The old captain (if any) becomes a normal player.

---

## 6. Squad management [T5–T8]

### 6a. Invite a player
```mermaid
flowchart TD
    A[Captain: Invite player] --> B[Search players<br/>shows free agents with accounts only]
    B --> C[Send invite]
    C --> D[Player sees badge on Me → Invites]
    D -- accept --> E{Still a free agent?}
    E -- yes --> F[Joins team<br/>captain prompted to set jersey number]
    E -- no --> G[Error: already joined another team<br/>invite closed]
    D -- decline --> H[Invite closed]
```
- Pending invites can be **cancelled** by the captain or owner.
- Accepting one invite **cancels** the player's other pending invites automatically.

### 6b. Add an unclaimed player
1. **Add player not on the app** → full name, batch, position, jersey number, optional card photo (same step as 2a).
2. Joins the squad immediately as an unclaimed profile.
3. Before creating it, show a duplicate check: *"Is this one of these?"* (people with similar names in the same batch).

### 6c. Remove a player / leave the team
1. Captain or owner taps **Remove**, or the player taps **Leave team** on his profile.
2. Confirm dialog.
3. Membership is **ended**, not deleted. The team now shows under his **Previous teams**.
4. The player is a free agent and can be invited by any team.
5. If the removed player was captain, the team has **no captain** and the owner is prompted.

### 6d. Jersey numbers
- Edit inline in the squad list. It must be unique within the current squad.
- Players without a number are flagged: *"Needs a jersey number before match day."*

### 6e. Position
- The player picks his own position (onboarding, then **Me → Edit**).
- The captain or owner can change a squad player's position from the squad row menu (**Change position**); admins can change anyone's.
- The change applies to future team sheets and the card; past matches keep the position stored on their lineups.

---

## 7. Tournament setup (admin) [R1–R5]

```mermaid
flowchart LR
    A[Create tournament<br/>status DRAFT] --> B[Settings]
    B --> C[Add teams]
    C --> D[Add stages]
    D --> E[Groups + fixtures<br/>per stage]
    E --> F[Publish<br/>status UPCOMING]
    F --> G[First match starts<br/>status LIVE]
    G --> H[Admin marks complete<br/>+ picks awards<br/>status COMPLETED]
```

**Steps**
1. **Create**: name, season year, start and end dates. The builder then opens on Details, which adds the **web address** (suggested from name and season, e.g. `alumni-cup-2026`, editable while a draft) and the optional **logo** (square) and **banner** (16:9).
2. **Settings**: players on field (default 6), squad size (default 10), match length in minutes (default 30), points W/D/L (default 3/1/0).
3. **Teams**: pick from active teams.
4. **Stages**, in order. Each is:
   - **League**: create groups (A, B, …), assign teams to groups. One group = a plain league.
   - **Knockout**: rounds (e.g. Semi-final, Final).
5. **Fixtures**: for each match, set home team, away team, date and time, venue, round label.
   - Knockout matches can leave teams empty (**TBD**) and be **linked** ("Winner of SF1 → Final, home side").
   - Each knockout match has a **round number** (1 = first knockout round) so the bracket can be drawn.
   - Teams coming out of the group stage are placed into their knockout matches **by hand** when the groups finish.
6. **Publish**: the tournament becomes public with status **UPCOMING**. The Publish step lists what's still missing (at least 2 teams, a stage, a group in every league stage, 2+ teams in every group, at least one fixture) and links to the step that fixes it. From then on the web address is fixed. **Unpublish** takes it back to draft until the first match starts. A draft can be **deleted** (typed confirmation) with everything in it except the teams.
   - After publishing, the builder's steps become tabs (Details · Settings · Teams · Stages · Fixtures · Status) and everything stays editable, except: players on field and squad size once a match has started; a team that has a fixture can't leave its group or the tournament; only scheduled fixtures can be edited, and only scheduled or cancelled ones deleted.
7. It becomes **LIVE** automatically when its first match starts.
8. **Complete**: admin marks it completed and picks the end-of-tournament awards [R9].
   - **Built in step 5.3 (decided 2026-12-07):** the builder's **Status** tab on a **live** tournament has the **Awards** (Best Player, Golden Boot, Best Goalkeeper, Best Defender; each a select of the players who appeared in its finished matches, with an optional note; Golden Boot starts on the goals leader; each saves on its own) and **Mark complete** (a confirm dialog: "Everyone sees it as finished. Its matches can't be reopened after this." plus, when fixtures were never played, "N fixtures were never played; they stay on the fixture list."). Refused while a match is live. Awards are optional and stay editable on a completed tournament; they show on the Overview and on each winner's profile (**Awards**, appflow 9). A completed tournament is final: its matches can't be reopened and it can't go back to live.

**Format examples**
| Format | Stages |
|---|---|
| League only | 1 × League (1 group) |
| Groups + knockout | League (groups A, B) → Knockout (SF, Final) |
| Straight knockout | 1 × Knockout (QF, SF, Final) |

---

## 8. Match day (admin console) [M1–M10]

### 8a. Match states
```mermaid
stateDiagram-v2
    [*] --> Scheduled
    Scheduled --> Live: Start match<br/>(both team sheets entered)
    Live --> FullTime: End match
    FullTime --> Finished: Confirm full time
    Finished --> Live: Reopen (correction)
    Scheduled --> Cancelled
```
*FullTime is a screen in the console, not a stored status: the match stays `live` until full time is confirmed.*
- **Start match** also sets the tournament to **LIVE** if it's the tournament's first match.
- **Cancelled**: admin cancels a scheduled match (`cancel_match`, reason required).
- **Reopen** is refused for a knockout match once the match its winner went to has left `scheduled`.

**Built in step 3.4 (decided 2026-12-07).** The console opens from **Open console** on each fixture in the builder (Result once finished) and from **Today's matches** on `/admin`. It's full-screen at `/admin/matches/[id]`, outside the admin app shell. Every tap that writes sends a fresh **operation key** made on the device, so a double tap or a retry can't record anything twice. The full-time screen is kept in the URL (`?view=fulltime`), so a refresh doesn't lose it.

### 8b. Before kickoff: team sheets
For **each team**:
1. Tap **Enter team sheet**.
2. Type jersey numbers **in sheet order**: `1, 4, 5, 7, 9, 11, 3, 8, 10, 14`.
   - The first **6** (players on field) are marked **starters**; the rest are **subs**.
   - Each number shows the matched player's name and photo immediately to confirm.
   - The sheet shows **Starters** (the first N) and **Subs** as two lists. Tapping a player's position chip changes his position **for this match only** (it decides clean sheets, e.g. an outfield player in goal); the profile keeps his own.
   - A number typed twice is flagged; a player with events in the match can't be taken off the sheet.
3. Unknown number → **Quick add**: name + position (batch optional) → creates an unclaimed player and adds him to the squad with that number. It uses the same duplicate check as "Add player not on app" (6b): possible matches are shown once, then **Add anyway**.
4. Or tap **Same as last match** and edit the differences.
5. Optional: **Attach photo** of the paper sheet.
6. Save. Then do the other team. A sheet can still be corrected after kickoff (**Correct a team sheet**, below the event pad).
7. **Start match** becomes available once both sheets are saved.

### 8c. During the match
Layout: score at the top, two team columns, big buttons.

| Button | Then | Result |
|---|---|---|
| **Goal** | pick scorer (jersey chips from that team's lineup) → optional assist → minute (auto from match clock, editable) | score +1 |
| **Own goal** | pick player who scored it | opponent score +1 |
| **Yellow** | pick player | — |
| **Red** | pick player | — |
| **Undo** | removes the last event (with confirm) | — |

- Events show in a timeline that can be edited (tap an event to change it with `update_event`, or delete it).
- The public match page updates live [M7].
- Each column of the pad acts on **that team's players**: **Own goal** in a team's column means one of its players put it in his own net, so the other team scores.
- The **match clock** pre-fills the minute (editable before saving, or left empty). Tapping the clock moves it by whole minutes on **this device only** (decided 2026-12-07); there's no extra time.
- Save status is always visible in the header (`SaveStatus`, design.md 10.6: **Saving… / Saved ✓ / Pending sync / Failed — Retry**; step 3.5).
- **Weak connection (step 3.5, decided 2026-12-07).** Goal, own goal, cards, Undo and event edits/deletes are **queued on the phone** (IndexedDB) and the sheet closes at once; the event shows in the timeline marked **Waiting to save** until the server has it. Queued writes are sent one at a time, oldest first, each with its own operation key, so a retry never records twice. With no answer they're tried again after 2, 4, 8, 16 s, then every 30 s, and at once when the phone comes back online, the console comes back into view or the admin taps **Pending sync**. A write the server refuses turns red (**Not saved** + the reason): tap it to **Try again** or **Discard**. A write that hasn't been sent yet can be taken back (Undo, or tap it → **Remove it** / **Cancel it**); one already on its way can't. The queue survives a refresh or a closed tab and is sent next time the console is open (any match's console sends the whole queue). The score in the header is always the server's. Opening or refreshing the console still needs a connection (no offline page cache).
- **Other console writes** (team sheets, Same as last match, Start match, Confirm full time, Reopen) need the server's answer before the screen moves on, so they aren't queued: they show **Saving…**, and when one gets no answer the header shows **Failed — Retry** and the form keeps its entries; **Retry** (in the header or next to the message) sends it again with the **same** key.

### 8d. Full time
1. **Score check**: shows the score calculated from events. If it doesn't match the paper, fix the events (the score can't be typed directly).
2. **Penalties**: only for knockout matches that end level. Enter the shootout score.
3. **Saves**: number input for each goalkeeper who appeared.
4. **Who played**: subs are ticked by default; untick any who didn't come on.
5. **Clean sheets**: auto list (starting GK/DEF, team conceded 0), each with a toggle. Admin can add another player or remove one.
6. **Man of the Match**: pick one player from either team.
7. **Best Defender of the Match**: pick one player from either team.
8. **Confirm full time** → match **FINISHED** → stats, standings, leaderboards, ratings and bracket update.
   - **Required** before Confirm full time: the score check ("the score matches the paper sheet"), the shootout when one is needed, and both awards. Saves, who played and clean sheets start filled in and count as done.
   - The clean-sheet list applies `prd.md` 6.3; only a switch that differs from the rule is stored as an override (step 3.4; the stats views in 4.1 apply the same rule).

### 8e. Corrections
1. Finished match → **Reopen** (confirm, with a reason). Not allowed for a knockout match whose next match has already started. The full-time entries (saves, who played, overrides, awards) stay, so only the mistake needs fixing; the winner, the shootout and the winner's place in the next match are cleared.
2. Edit anything → **Confirm full time** again → everything recalculates.
3. Every change is logged (who, when, before and after).

---

## 9. Player profile and card [P1–P7]

```mermaid
flowchart LR
    A[/players/id] --> B[Profile view<br/>info, current + previous teams,<br/>stats, recent matches]
    B -- Card toggle --> C[Card view]
    C -- Share --> D[Server renders the same card<br/>as a 1080×1920 PNG, cached until stats or photo change]
    D --> E{Mobile with share support?}
    E -- yes --> F[Phone share sheet<br/>Instagram / Facebook stories]
    E -- no --> G[Download PNG]
```

- **Profile view** (default): photo, name, nickname, batch, position, current team (linked), previous teams (linked chips), career stats grid, per-tournament stats (P1), recent matches (P1).
- **Card view**: the locked card (`design.md` section 8) at full width with a **Share to story** button. Same design for everyone; no tiers.
- The story image is rendered on the server from the same card component. It's cached in storage and re-rendered only when the player's stats, photo, team or rating change.
- Own profile shows **Edit** (incl. phone, which only the player and admins see), **Change card photo** and **Leave team**.
- Other people's profiles show **Report** (logged-in users only) in the overflow menu (section 13).

**Card view (step 4.4, decided 2026-12-07):** on phones the profile has a **Profile | Card** switch (`?view=card`); from `lg` the card sits beside the profile. The card carries the real rating ("NEW" under 3 appearances) and the 6 stats for the player's position (career totals); tap it (or Enter / Space) to flip to the back. After a photo change on `/me`, the card there plays the reveal.

**Share (step 4.5, decided 2026-12-07):** Card view has **Share to story** under the card (on everyone's profile, for anyone, signed in or not). The first share of a `card_version` renders the story and preview images (a few seconds, "Making your card…"); later shares and link previews use the cached files. Profile links carry `og:image` = `/api/card/{id}/og.png` (1200×630).

**Awards on the profile (step 5.3, decided 2026-12-07):** below Teams, before Form: the player's end-of-tournament awards from **completed** tournaments (as on the Overview, awards picked while a tournament is still live stay hidden until it completes), newest season first, each linking to the tournament. Hidden when he has none.

**Stats on the profile (step 4.2, decided 2026-12-07):** below Teams, in this order: **Form** (the last 5 results), **Career stats**, **By tournament** (one closed accordion row per tournament, newest season first), **Recent matches** (the last 10, newest first, each opening its match page). Only finished matches count (`schema.md` 5). Results are **normal time**, as in standings: a knockout match won on penalties is a **D**, and its row adds "Won 4–3 on penalties" (WIN on the card still counts it, `prd.md` 5.2). A player with no finished match sees one empty state in place of the stats.

---

## 10. Team page and owner profile [T9, T10]

**Team page `/teams/[id]`**
- Header: logo, name, jersey photo, owner (linked), captain (linked); a thin accent in the team colour.
- Squad: jersey number, photo, name, position, batch. Sorted GK → DEF → MID → FWD.
- Record: tournaments played, W/D/L, recent results.
- Owner and captain see a **Manage** button.

**Record (step 4.2, decided 2026-12-07):** tournaments played (published tournaments the team entered), played · W · D · L over every finished match (normal time; a shootout win is a draw here too), the `FormGuide` of the last 5, and the last 5 results as `MatchCard`s. No finished match yet → the empty state stays.

**Owner profile `/owners/[id]`**
- Name, photo (if any), and the teams he owns, each with its squad.
- If the owner also plays, link to his player profile.

---

## 11. Home dashboard [D1–D3]
1. **Live tournament banner** (if any) → tournament page.
2. **Live now**: matches in progress with live scores.
3. **Upcoming**: next matches (date, time, teams).
4. **Recent results**.
5. **Top scorers** of the current or last tournament.
6. Empty state (no tournaments yet): explain the app plus **Create your football ID**.

**Built in step 3.6 (decided 2026-12-07)**, except Top scorers (step 4.3, with the leaderboards).
**Top scorers (step 4.3, decided 2026-12-07):** the top 5 of the goals leaderboard of the "current or last" tournament: the live tournament with the most recent finished match; else the completed tournament with the most recent finished match; else the section is hidden. It names the tournament and links to its Leaderboards tab ("See all"). Phones: after Recent results; from `lg`: the right column. Upcoming is the next 5 scheduled matches with a kickoff, grouped by Bangladesh day ("Today" for today); Recent results are the last 5 finished; each row says the tournament and round. Visitors also get **Create your football ID** (to `/login`) below the banner. The page listens for match changes only while a match is live or due today (Realtime, else polling; schema.md 9) and refreshes itself.

**Public tournament and match pages (step 3.6, decided 2026-12-07).**
- `/tournaments`: Live · Upcoming · Completed chips with counts (`?status=`), opening on the first that has a tournament; drafts never appear (not even for admins).
- `/tournaments/[slug]`: tabs **Overview · Fixtures · Results · Standings · Leaderboards · Teams** (Standings and Leaderboards since step 4.3). Overview: Live now (if any), tournament awards (completed), the format (players a side, match length, squad size, points; each stage with its groups and teams), the teams. Fixtures = scheduled, live and cancelled matches; Results = finished ones, newest first. A draft's slug shows "We couldn't find this tournament."
- **Standings tab (step 4.3, decided 2026-12-07):** every stage in order. A league stage shows one table per group (group name above it when the stage has more than one group or the names differ), in the database's order (`v_standings`; the app never re-sorts), then one line explaining the tournament's tiebreakers ("Ranked by points, goal difference, goals scored, then head-to-head. Teams level on all of these share a place. Only finished matches count."). A knockout stage shows its bracket. Empty: no stages yet (empty state); a knockout stage with no fixtures says so.
- **Leaderboards tab (step 4.3, decided 2026-12-07):** category chips **Goals · Assists · Saves · Clean sheets · MOM · Best Defender** as `?category=` (Goals by default, unknown values fall back to Goals), then the top 10 of that category (`v_leaderboards`, `sort_order <= 10`); equal values share the rank. An empty category says so and that it fills in as matches finish.
- `/matches/[id]`: Scoreboard, then tabs **Timeline · Lineups · Info** (`?tab=`). Info has the awards (finished), tournament, stage and round, kickoff, venue, match number and "Winner goes to". While the match is scheduled or live the page updates itself within seconds (Realtime); if Realtime is refused it says "this page refreshes every 15 seconds" and polls.

---

## 12. Admin approvals queue `/admin`
- **Pending teams**: name, logo, requester → Approve / Reject (reason).
- **Pending claims**: profile ↔ account, with both shown side by side (name, batch, photo) → Approve / Reject.
- **Open reports**: count + shortcut to `/admin/reports`.
- **Today's matches**: every live match and every match kicking off today (Bangladesh time), live first; each opens its match console; a count tile at the top (step 3.4).

---

## 13. Profile safety and moderation [A8–A11]

### 13a. Report a profile
1. A logged-in user opens a profile → overflow menu → **Report profile**.
2. Picks a reason: **Fake / pretending to be someone**, **Inappropriate photo**, **Other**. Adds an optional note.
3. Confirmation: *"Thanks, an admin will review this."* One open report per user per profile.

### 13b. Admin review `/admin/reports`
```mermaid
flowchart TD
    A[Open report] --> B[Admin sees: profile, photo, who made it,<br/>account email, match history yes/no, all reports on it]
    B --> C{Decision}
    C -- not a problem --> D[Dismiss]
    C -- bad photo only --> E[Remove photo<br/>profile stays]
    C -- fake / abuse, no match history --> F[Delete profile + block email]
    C -- abuse, has match history --> G[Unlink + block email<br/>profile goes back to unclaimed]
    F --> H[Report resolved + audit log]
    G --> H
    E --> H
    D --> H
```

- Every action needs a **reason** and asks for confirmation. Delete and unlink show exactly what will happen.
- Admins can also take these actions straight from a profile, without a report (via the `/admin/people` row menu).

**Built in step 5.1 (decided 2026-12-07):**
- **Report profile** sits in a ⋯ menu in the header of **someone else's** player profile, for signed-in users only (visitors and the player himself don't see it). The dialog: reason (required), note (optional, up to 500 characters), **Send report**; then *"Thanks, an admin will review this."* in the dialog. While the user already has an open report on that profile, the menu item reads **Reported. An admin will review it.** and is disabled. The reporter isn't told how a report was resolved.
- `/admin/reports` lists the profiles with open reports, the most recent report first. Opening one shows a drawer with the profile (photo, name, batch, claimed or not and the account email), **match history yes/no**, every open report on it (reason, note, who made it: name and login email, when) and `ModerationActions`. **Dismiss** closes every open report on the profile with a reason (`admin_dismiss_reports`). **Remove photo** closes only the photo reports; delete and unlink close them all. On an admin's profile only Dismiss is offered.
- `ModerationActions` disables **Delete profile + block email** when the profile has match history (with the note "Has match history: use Unlink and block"), on `/admin/people` too.
- The owner is **not** notified when an admin removes his photo (moved to "Later → Notifications" in `plan.md`).

### 13c. What a blocked person sees
- Within a minute they're signed out (the app re-checks the account at most every 60 seconds; the database refuses their changes straight away) and see: *"This account can't be used. Contact the alumni association if you think this is a mistake."*
- Signing in again with the same email (Google or Facebook) shows the same message.
- The screen is `/login?blocked=<reason>`. One message per reason:

| Reason | Message |
|---|---|
| `no_email` | *"We need an email. Please continue with Google."* (section 2) |
| `blocklisted`, or blocked by an admin | *"This account can't be used. Contact the alumni association if you think this is a mistake."* The admin's written reason is **never** shown |
| `duplicate_email` | *"This email is already linked to another sign-in. Please use the one you first signed up with."* |
| No `accounts` row (sign-up trigger failed) | *"We couldn't finish setting up your account. Please try again, or contact the alumni association."* |
| Any other provider error (on the login form, `?error=signin`) | *"Sign-in didn't work. Please try again."* |

### 13d. Unblock `/admin/blocked`
- A list of blocked emails with reason, date and admin. **Unblock** (with a reason) lets the email sign in again. A deleted profile doesn't come back; they start fresh (unblocking detaches the deleted profile from their account, so onboarding lets them create a new football ID).

### 13e. Edit and merge people (step 5.2, decided 2026-12-07) [A6]
- **Edit** (`/admin/people` row menu → `/admin/people/[id]/edit`): full name, nickname, batch, position and bio (when the person has a football ID), phone (admins see it), and a **reason**; **Save** returns to `/admin/people` with "Saved". Not on the admin's own row (he uses `/me`). Photos stay a moderation action.
- **Merge** (row menu → `/admin/people/merge?drop={id}`): the person from the row is one side; the admin searches for the other (`PersonSearch`, deleted people never shown). The two show side by side (photo, name, batch, position, claimed by, current team, apps); the admin picks **which one to keep** (the claimed one is suggested; with neither claimed, the one with more match history). Below: **what moves** (sheet lines, events, awards, teams, reports …; "his login moves to the kept profile" when it does) and **what is kept** (the kept profile's details; empty nickname, batch or phone filled from the other; the other's photo is deleted). Blockers show in red and disable the button: both claimed ("unlink one first"), on a sheet of the same match, or in two different squads right now ("remove one from his team first"). **Merge** needs a reason and typing `MERGE`; afterwards the kept profile opens (`/players/{id}`, or `/admin/people` for a person without a football ID) and the dropped one is gone everywhere.
- Merging is how a player who created a second ID while his claim was pending ends up with one profile (section 2).

### 13f. Admins and the audit log (step 5.4, decided 2026-12-07)
- **Admins** (`/admin/admins`): the current admins (name, login email, "Blocked" when the account is) with **Remove admin**; **Grant admin** searches claimed profiles by name (`PersonSearch`, claimed only) and shows the login email before confirming. Both need a **reason**. Removing the last active admin is refused; removing yourself warns that you lose access right away, then sends you to `/me`. A new admin sees Admin in the menu on his next page load.
- **Log** (`/admin/audit`): newest first, 50 at a time with **Older entries**. Each entry: a readable action ("Reopened match"), the admin (or player) who did it, the time (Bangladesh), the reason, a link to what it's about (a match opens its console, a person his profile, a team its page, a tournament its builder) and the before/after details folded away. Filters in the URL: **Admin** (a select of today's admins, plus the chosen account if it no longer is one), and **Match** / **Person**, reached from **History** in the `/admin/people` row menu and on the match console's finished summary; an active match or person filter shows its name with **Clear**.
