# PRD — Alumni Football Tournament App

> App name: **Legacy** (decided 2026-11-30; internal identifiers stay `bbhsaaft`) · School: **Blue Bird High School, Sylhet** · Run by: **Blue Bird High School Alumni Association, Sylhet**
> Status: Phase 0 (spec) · Last updated: 2026-11-29
> Companion files: `appflow.md` (screens + flows), `schema.md` (database), `design.md` (UI), `teckstack.md` (technology); build order in `../plan.md`
> Language: **English only** for now.
> Scope: **one school, one organisation** running many tournaments (no multi-tenancy). **Global admins only** (no per-tournament roles). **One sport for now: football** (futsal is the same sport here; `players_on_field` covers the difference).
> Hosting: **free plans only** (Supabase Free, Vercel Hobby, Sentry Developer).

---

## 1. Problem statement

Every year the school's alumni run a football tournament, plus smaller tournaments after it. Right now:

- **Fixtures and results are scattered.** They live in Facebook posts, group chats and paper team sheets. Nobody can find last year's results.
- **Player stats aren't kept anywhere.** A player who has scored 20 goals over five tournaments has nothing to show for it.
- **Squads are managed by phone calls.** Owners and captains track who plays for whom in their heads.
- **No lasting record.** When a tournament ends, its history is gone.

**The product:** one place where every alumni player has a permanent football ID with real stats and a shareable card. Every team has a page. Every tournament has its fixtures, results, tables and leaderboards, recorded match by match by the admins.

---

## 2. Target users

| User | Who they are | What they need | Tech comfort |
|---|---|---|---|
| **Player** | Alumni from any batch (old and recent) who play in the tournaments | A profile with their stats, team history and a card to share | Medium to high |
| **Captain** | A player appointed by the team owner | Add and remove players and keep the squad current, without admin help | High |
| **Owner** | Usually a senior alumnus who funds or runs a team | His teams listed under his name. Often won't use the app himself | Low |
| **Admin** | Tournament organizing committee | Run tournaments, enter match data fast at the pitch, approve teams and claims | High |
| **Visitor** | Alumni community, families, fans (no login) | See fixtures, live scores, results, tables, player and team pages | Any |

**Design implication:** most people will use the app on a **phone**, often on mobile data. Public pages need no login. Owners must be able to take part without ever logging in.

---

## 3. Goals and non-goals

### Goals
1. Every player has one permanent football ID across all tournaments.
2. Stats are calculated from match events, so they're consistent everywhere and easy to correct.
3. Admins can enter a full match (team sheets, goals, cards, full-time details) from a phone at the pitch.
4. Teams stay permanent; squads are edited as they change, not rebuilt each tournament.
5. Tournament formats are flexible: league, groups + knockout, or straight knockout.
6. A player card that looks good enough to share on Instagram and Facebook stories.
7. A sport-neutral core, so cricket can be added later without a rewrite.

### Non-goals (for now)
- Cricket (later phase, same core)
- Importing past years' data
- Payments, registration fees, sponsorships
- Minute-by-minute tracking (rolling subs make it unreliable)
- Detailed defensive stats (tackles, interceptions)
- Native mobile apps (responsive web only)
- Push notifications
- Bangla interface or Bangla text on cards (English only for now)
- Card tiers (Bronze / Silver / Gold): every card uses the same design for now

---

## 4. Roles and permissions

There are no account types, just accounts. **Every account creates a football ID** at sign-up and starts with zero stats. A person's powers come from:
- **Admin**: a global flag on the account.
- **Owner**: registered (or was given) a team. May also be in his own squad, or not.
- **Captain**: a current squad member picked by the owner.
- **Player**: anyone with a football profile; stats grow once he plays in matches.

One person can hold several of these: an owner who also plays, a captain who is a player, and so on.

| Action | Visitor | Player | Captain (own team) | Owner (own team) | Admin |
|---|:-:|:-:|:-:|:-:|:-:|
| View public pages (players, teams, tournaments, matches) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Create own football ID | | ✓ | ✓ | ✓ | ✓ |
| Edit own profile (photo, name, nickname, batch, position, bio, phone) | | ✓ | ✓ | ✓ | ✓ |
| Claim an unclaimed profile | | ✓ | ✓ | ✓ | ✓ |
| Accept or decline a team invite | | ✓ | ✓ | ✓ | ✓ |
| Leave own team | | ✓ | ✓ | ✓ | ✓ |
| Register a new team (becomes pending) | | ✓ | ✓ | ✓ | ✓ |
| Edit team details (name, short name, logo, jersey photo, team colour) | | | | ✓ | ✓ |
| Appoint or change captain | | | | ✓ | ✓ |
| Invite players to team | | | ✓ | ✓ | ✓ |
| Add an unclaimed player to team | | | ✓ | ✓ | ✓ |
| Remove a player from team | | | ✓ | ✓ | ✓ |
| Set jersey numbers | | | ✓ | ✓ | ✓ |
| Change a squad player's position (the player can also change his own) | | | ✓ | ✓ | ✓ |
| Approve claims for profiles on own team | | | ✓ | ✓ | ✓ |
| Approve or reject team registrations | | | | | ✓ |
| Create a team on behalf of an owner | | | | | ✓ |
| Create and edit tournaments, stages, fixtures | | | | | ✓ |
| Enter team sheets, events, results, awards | | | | | ✓ |
| Reopen and correct a finished match | | | | | ✓ |
| Edit or merge any person / profile | | | | | ✓ |
| Report a profile | | ✓ | ✓ | ✓ | ✓ |
| Review reports; remove photo; delete profile + block email; unblock email | | | | | ✓ |
| Grant admin to an account | | | | | ✓ |

> Decided: **an owner can do everything a captain can on his own team**, and also appoints the captain and edits the team details. **A captain can't do those two owner-only things.**

---

## 5. Core features

Priorities: **P0** = needed at launch · **P1** = launch if possible · **P2** = after launch.

### 5.1 Accounts and identity
| ID | Requirement | Priority |
|---|---|---|
| A1 | Sign in with **Google** or **Facebook** (no passwords) | P0 |
| A2 | On first login, the user either **creates a new football ID** or **finds and claims** an existing unclaimed profile. Everyone does this, owners included (position required for now). A football ID is needed before registering a team | P0 |
| A3 | **Unclaimed profiles**: admins and captains can create a player or owner record (name, batch, position) for someone who hasn't signed up | P0 |
| A4 | **Claims**: a user requests to link an unclaimed profile to his account. An **admin**, or the **captain/owner of the team the profile is on**, approves it. If he creates his own football ID while the claim is pending, the claim is cancelled | P0 |
| A5 | **Phone number**: the player enters it himself (optional) when creating his football ID or later on `/me`; admins can enter one for unclaimed people. Private: visible only to admins and the person himself | P0 |
| A6 | Admin can **merge** duplicate people (moves all memberships, lineups, events and awards to the kept record) | P1 |
| A7 | Phone OTP login | P2 |
| A8 | **One account per email, one profile per account.** Google and Facebook logins with the same email become the same account. An account can create or claim only one profile | P0 |
| A9 | **Email required.** If the login provider doesn't share an email (some Facebook accounts), sign-up stops and asks the user to use Google instead | P0 |
| A10 | **Report a profile**: any logged-in user can report a profile as fake / impersonation, inappropriate photo, or other, with an optional note | P1 |
| A11 | **Admin moderation**: remove a profile photo; or delete a profile and **block its email**, so that email can never create or claim a profile again (section 6.5) | P0 |

### 5.2 Player profile and card
| ID | Requirement | Priority |
|---|---|---|
| P1 | Profile shows photo, name, nickname, batch, position, **current team**, **previous teams** (team names only, no dates) | P0 |
| P2 | Career stats: appearances, starts, goals, assists, clean sheets, saves, Man of the Match, Best Defender awards, yellow and red cards | P0 |
| P3 | Stats broken down by tournament | P1 |
| P4 | Recent matches list (opponent, result, what he did) | P1 |
| P5 | **Card view**: the locked card design (`design.md` section 8, reference `card-mock.html`). It shows team logo, name, team name, position, rating, player photo, **6 stats chosen by position**, batch medal and the alumni crest. **One design for every player**, with no tiers | P0 |
| P6 | **Story export**: a server-rendered 1080×1920 PNG of the card. On mobile, opens the phone's share sheet (Web Share API with a file) so the player can post to Instagram or Facebook stories. On desktop, it downloads | P0 |
| P7 | Link-preview image (1200×630) so profile links look good when shared | P1 |
| P8 | **Photo auto-fit**: when a photo is picked, the phone detects the face and shoulders and frames the photo so the head sits in the same place on every card. The player can drag or zoom to adjust before saving | P0 |
| P9 | **Background removal**: the phone cuts the person out of the photo so they sit on the card's striped background. If the cut-out looks wrong, the player can switch to **"Keep original background"** (the photo's edges fade into the card) | P0 |
| P10 | Photo checks: warn if the photo is under 600 px wide; if no face is found, start from a centred crop; if there are several faces, pick the largest and let the player switch | P1 |

**Card stats by position** (all calculated; WIN and G+A come from data we already record):
| Position | Stat 1 | Stat 2 | Stat 3 | Stat 4 | Stat 5 | Stat 6 |
|---|---|---|---|---|---|---|
| GK | APP | CS | SAV | MOM | WIN | BDF |
| DEF | APP | CS | BDF | GLS | WIN | MOM |
| MID | APP | AST | GLS | G+A | MOM | WIN |
| FWD | APP | GLS | AST | G+A | MOM | WIN |

`APP` appearances · `GLS` goals · `AST` assists · `G+A` goals + assists · `CS` clean sheets · `SAV` saves · `MOM` Man of the Match · `BDF` Best Defender of the Match awards · `WIN` matches won (normal-time win, or a shootout win in knockouts).

### 5.3 Teams
| ID | Requirement | Priority |
|---|---|---|
| T1 | **Register a team**: name and short name, plus **logo**, **jersey photo** and **team colour** (colour picker), all three **optional**: the owner can add or change them later. The requester (who must have a football ID) becomes owner. The team stays **pending** until an admin approves | P0 |
| T2 | **Admin creates a team for an owner** who won't use the app. The owner can be an unclaimed person | P0 |
| T3 | Owner (or admin) **appoints a captain** from the team's current players. The owner may add himself to the squad (and be captain) or stay off it | P0 |
| T4 | Teams are **permanent**. The squad is edited as it changes; nothing is rebuilt per tournament | P0 |
| T5 | **Invite players**: captain or owner searches for free agents with accounts and sends an invite. The player accepts or declines | P0 |
| T6 | **Add unclaimed player** directly to the squad (no invite needed, since nobody can accept) | P0 |
| T7 | **Remove player** or **player leaves**: membership is ended, not deleted, so it shows under "Previous teams" | P0 |
| T8 | **Jersey numbers**: fixed per player per team, unique within the team's current squad, editable between tournaments | P0 |
| T9 | Team page: logo, jersey, team colour accent, owner, captain, current squad with jersey numbers and positions, tournament record, recent results | P0 |
| T10 | Owner profile: lists the teams he owns, with their squads | P0 |
| T11 | Soft warning when a player leaves a team while a tournament he's playing in is live (informational only, never blocks) | P2 |

### 5.4 Tournaments
| ID | Requirement | Priority |
|---|---|---|
| R1 | Admin creates a tournament: name, season, dates, and **settings** (players on field, squad size, match length, points for win/draw/loss) | P0 |
| R2 | Admin adds participating teams | P0 |
| R3 | **Stages**: a tournament has one or more stages, each either **league** (with one or more groups) or **knockout**. This covers league-only, groups + knockout, and straight knockout | P0 |
| R4 | Admin creates fixtures by hand (teams, date and time, venue, round label) | P0 |
| R5 | Knockout matches can be **linked** so the winner moves on to the next match automatically. Teams going from a group into the knockout stage are placed **by hand** | P1 |
| R6 | **Standings** calculated for every league group (P, W, D, L, GF, GA, GD, Pts). Order: points → goal difference → goals scored → **head-to-head** (points from the matches between the teams still level) → teams still level **share the rank** and are listed by name | P0 |
| R7 | **Bracket view** for knockout stages | P1 |
| R8 | **Leaderboards**: top scorers, top assists, most saves, most clean sheets, most MOTM, most Best Defender awards | P0 |
| R9 | **End-of-tournament awards** picked by admins (Best Player, Best Defender, Best Goalkeeper, etc.) | P1 |
| R10 | Tournament page tabs: Overview · Fixtures · Results · Standings / Bracket · Leaderboards · Teams | P0 |
| R11 | Automatic fixture generation (round-robin) | P2 |

### 5.5 Match day (admin)
| ID | Requirement | Priority |
|---|---|---|
| M1 | **Mobile-first match console** for admins | P0 |
| M2 | **Team sheet entry by jersey number** in sheet order. The first *N* lines are starters (N = players on field, e.g. 6); the rest are subs | P0 |
| M3 | **"Same as last match"** fills in the previous lineup | P0 |
| M4 | **Quick-add** an unclaimed player for a jersey number not in the squad | P0 |
| M5 | **Team sheet photo** attached to the match as proof | P1 |
| M6 | **Live events**: goal (scorer + optional assist), own goal, yellow card, red card; optional minute. **Undo** last event | P0 |
| M7 | **Live score** on the public match page updates in real time | P1 |
| M8 | **Full-time screen**: confirm score, saves per goalkeeper, untick subs who didn't play, review auto clean sheets with override toggles, pick **Man of the Match** and **Best Defender of the Match**, penalties for drawn knockout matches | P0 |
| M9 | Finishing a match recalculates stats, standings, leaderboards, ratings and the bracket | P0 |
| M10 | **Reopen** a finished match to correct it. Every change is logged. A knockout match can't be reopened once the match its winner went to has started | P0 |
| M11 | **Scan team sheet** with AI (photo → jersey numbers and names → admin confirms) | P2 |

### 5.6 Dashboard (home)
| ID | Requirement | Priority |
|---|---|---|
| D1 | Banner for any **live** tournament | P0 |
| D2 | Live matches, upcoming matches, recent results | P0 |
| D3 | Top scorers snippet for the current tournament | P1 |

---

## 6. Business rules

### 6.1 Teams and squads
1. A person can be in **one team per sport at a time**.
2. Only **free agents** (not in a team) can be invited or added.
3. Players can be added to a team **at any time**, including during a tournament. Tournament rules, not the app, stop players switching teams mid-tournament.
4. A captain must be a **current member** of the team.
5. A team is **pending** until approved. Pending teams can't be added to tournaments.
6. Every event and lineup records the **team the player was on that day**, so moving teams never moves old stats.

### 6.2 Match data
1. Stats are **never typed as totals**. They're calculated from lineups, events, full-time entries and awards.
2. **Starter** = in the first *N* lines of the team sheet (N = the tournament's players on field).
3. **Appearance** = on the team sheet and played (starters always; subs unless unticked at full time).
4. Goals in a **penalty shootout** don't count as player goals or toward clean sheets.
5. An **own goal** counts for the opponent and against the player (−2 rating points).

### 6.3 Clean sheets
Rolling substitutions make minutes impossible to track. So:
- A player gets a **clean sheet** when **all** of these are true:
  - his team conceded **0** goals in normal time,
  - he was a **starter**,
  - his **position for that match** was **GK** or **DEF**.
- At full time the admin can **override** (add or remove) any player's clean sheet. Example: a starting defender injured in minute 2.
- Midfielders and forwards never get clean sheets.

### 6.4 Rating
The rating is calculated, never typed. **Starting formula; tune it after the first tournament** (the weights live in a config table).

**Points per match** (only matches where the player appeared):
| Item | Points |
|---|---|
| Appearance as starter | +2 |
| Appearance as sub | +1 |
| Goal (GK / DEF) | +6 |
| Goal (MID) | +5 |
| Goal (FWD) | +4 |
| Assist | +3 |
| Clean sheet | +4 |
| Every 2 saves | +1 (counted per match, rounded down: 3 saves in a match = +1; 1 save in each of two matches = 0) |
| Man of the Match | +3 |
| Best Defender of the Match | +3 |
| Yellow card | −1 |
| Red card | −3 |
| Own goal | −2 |

**Rating:**
```
avg        = total points / appearances
confidence = appearances / (appearances + 5)
rating     = clamp( round(50 + 4 × avg × confidence), 40, 99 )
```
- Shown only after **3 appearances**. Before that the card shows **"NEW"**.
- `confidence` stops a player with one great match from jumping to 90.
- Example (long-run): a forward averaging 1 goal per match gets about 74, and a defender with clean sheets in half his matches about 66.
- **No tiers for now.** Every card has the same design; only the number changes.

### 6.5 Profile safety and moderation
Profiles are public, so someone could pretend to be another person or upload an abusive photo. The basic protection:

1. **One account per email.** Google and Facebook sign-ins with the same email are the same account.
2. **One profile per account.** An account can create or claim exactly one profile, ever.
3. **Email required.** No email from the provider means no sign-up.
4. **Report.** Logged-in users can report a profile; reports go to the admin queue.
5. **Admin actions** (each logged in the audit log with a reason):

| Action | When | What happens |
|---|---|---|
| **Remove photo** | Bad photo, otherwise real profile | Photo deleted; profile stays |
| **Delete profile + block email** | Fake / impersonation / abuse, profile has **no** match history | Profile hidden everywhere, photos deleted, memberships ended, the account is blocked and its email added to the blocklist |
| **Unlink + block email** | Abuse on a profile that **has** match history (e.g. someone wrongly claimed a real player) | Account detached and blocked, email blocklisted; the profile goes back to **unclaimed** so the real player's stats are kept and he can claim it |

6. **A blocked email can never sign in again, or create or claim a profile.** Only an admin can unblock it. Unblocking an email whose profile was deleted detaches that deleted profile from the account, so the person starts fresh with a new football ID.
7. **Deletion requested by the player.** A player asks by email to the alumni association, from his login email (instructions at `/data-deletion`). An admin handles it by hand; there is no self-service button for now. His email is **not** blocked, so he can come back later.

| Situation | What happens |
|---|---|
| **No match history** | Profile, photos, phone and the login account are deleted |
| **Has match history** | The login account, photos and phone are deleted. The profile goes back to **unclaimed**, keeping his name and stats so tournament results stay correct. He can claim it again if he returns |

---

## 7. Non-functional requirements

| Area | Requirement |
|---|---|
| Devices | Mobile-first; works well at 360 px wide |
| Network | Public pages load fast on mobile data; images resized and compressed |
| Language | English only (interface and cards) for now |
| Privacy | Phone numbers private; no personal data in URLs |
| Security | Every permission enforced in the database (Supabase row-level security), not just the UI |
| Data integrity | Match edits logged (who, what, when); nothing important hard-deleted |
| Availability | Must stay up on match days; the admin console must handle a weak connection (show save status clearly, retry on failure) |
| Extensibility | Sport-neutral core (people, teams, tournaments, matches); football-specific tables kept separate |

---

## 8. Success measures (first tournament)

1. **80%+** of players who appear in matches have a **claimed** profile by the end of the tournament.
2. Every match is fully entered within **15 minutes of full time**.
3. Admins enter a match **without help** after one practice run.
4. **Zero** stat disputes caused by the app (numbers match the paper sheets).
5. Cards shared to stories: tracked, no target yet.

---

## 9. Release phases

> Summary only. **`plan.md` is the reference** for phases, steps and gates.

| Phase | Scope | Check before moving on |
|---|---|---|
| 0 | Spec: this PRD, `appflow.md`, `schema.md`, `design.md` | You sign off on permissions, rules and schema |
| 1 | Setup, design system, login (email required, blocklist), people + football profiles, photo upload with auto-fit + background removal, public player profile, admin remove photo / delete + block | Real Google + Facebook sign-up on a phone; a blocked email can't sign up again; row-level security tests pass (a user can't edit others) |
| 2 | Team registration + approval, owner, captain, invites, unclaimed profiles, claims, jersey numbers, team and owner pages | Scripted scenario passes end to end: register → approve → captain → invite → accept → claim |
| 3 | Tournament builder (stages, groups, fixtures, knockout links), match console, events, full-time flow, reopen | Simulated mini tournament (4 teams, groups + final) with all numbers checked by hand |
| 4 | Derived stats, standings, leaderboards, rating, card design, story export, dashboard | Ratings look sensible on seeded data; card matches `card-mock.html`; sharing works on Android Chrome and iPhone Safari |
| 5 | Polish: empty states, loading, merge people, profile reports, audit log screen, performance; dry run at a friendly match | Admins enter a real match without help |
| Later | AI team sheet scan, past data import, cricket, notifications | — |

---

## 10. Open questions

1. **Vector logos**: SVG versions of the alumni crest and the bird mark (PNG crest in `assets/brand/` for now); custom football icons. (Later)
### Decided
- **Tournament awards list** (2026-12-07, step 5.3): **Best Player**, **Golden Boot** (top scorer), **Best Goalkeeper** and **Best Defender**, one player each, picked by admins [R9]. Golden Boot starts filled in with the goals leaderboard's leader. All are optional: a tournament can be completed without them and they can be added or changed afterwards.
- **App name** (2026-11-30): **Legacy**, wordmark **LEGACY**. Internal identifiers (package name, Supabase project id, folders, branches) stay `bbhsaaft`. The code rename was done in step `phase-1/1.2a-rename`. The Google consent screen logo can now be added (it triggers Google's brand verification).

**Decided 2026-11-29:**
- **Owner powers**: an owner has every captain power on his own team, plus appointing the captain and editing team details; a captain has neither of those (section 4).
- **Position**: the player chooses his own position; admins, and the owner or captain of his current team, can change it.
- **First admins**: seeded by hand (SQL) in step 1.8.
- **Pending claim**: a user **can** create a new football ID while his claim is pending. Creating it **cancels the pending claim** (he confirms first). If he really was that unclaimed player, an admin merges the two profiles later (A6).
- One school, one organisation; global admins only; football only (futsal = football).
- One team per sport at a time, as in 6.1 (not per tournament).
- Every account creates a football ID, owners included; position required for now. `/players` lists everyone with a football ID.
- Team logo, jersey photo and colour are optional; owners edit every team field.
- Phone is entered by the player; private to him and admins.
- Group → knockout slots are filled by hand; a knockout match can't be reopened once the next match has started.
- MOM and Best Defender are the fixed match awards; match clock, no extra time, draw in knockout → penalties (as written).
- Free plans only.

**Decided 2026-12-07 (step 4.1, stats):**
- **Head-to-head** (standings, R6) comes after points, goal difference and goals scored: points from the matches between the teams still level only. Teams still level after that share the rank and are listed by name.
- **Saves** (rating, 6.4): +1 per 2 saves **in a match**, rounded down; saves don't carry over between matches.

**Decided 2026-12-01 (step 2.6, claims):**
- **Claim search** shows **unclaimed** profiles only, searched by name with an optional batch filter.
- **Claiming a profile with no football profile** (an unclaimed owner an admin created): the claimant picks a **position** in the claim; approval creates the football profile with it.
- **Withdraw**: the claimant can withdraw his own pending claim (then claim another profile or create his own ID).
- **What reviewers see**: the claimant's login name and message; only admins also see the login email.
- Nobody can review **his own** claim (an admin without a football ID could otherwise approve himself).
- "Notified on next visit" = the claim shows **Approved** on `/me/claims`; there's no separate notification.
