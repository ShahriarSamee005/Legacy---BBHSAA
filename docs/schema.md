# Schema — Alumni Football Tournament App

> Database: **Supabase Postgres**. Companion to `prd.md` and `appflow.md`.
> Rule numbers like (6.3) point to `prd.md` section 6.

---

## 1. Design principles

1. **Sport-neutral core, sport-specific edges.** `people`, `teams`, `tournaments` and `matches` carry a `sport` column. Football-only data lives in `football_*` tables. Cricket adds `cricket_*` tables later.
2. **Person ≠ account.** A `person` is a real human (player or owner). An `account` is a login. `people.account_id` is null for **unclaimed** profiles.
3. **Events are the truth.** Totals are never stored by hand. Stats, scores, standings and ratings come from lineups, events, full-time entries and awards.
4. **Never lose history.** Memberships end (`left_at`) instead of being deleted. Lineups and events store the team, jersey number and position used on the day.
5. **Permissions live in the database.** Row-level security (RLS) on every table. Multi-step writes go through Postgres functions so they're all-or-nothing.
6. **Users never update rows directly.** RLS can't limit *which columns* change, so self-edits (profile, phone) go through functions (`update_my_profile`), and `update` is revoked from `authenticated` on `accounts`, `people`, `people_private` and `football_profiles`. Locked columns (`account_id`, `deleted_at`, `is_admin`, `status`, `card_version`, …) can only change inside functions.
7. **One organisation, one timezone.** All "today" logic uses `app_timezone()` (returns `'Asia/Dhaka'`); the app uses the same constant.
8. **Internal functions stay out of the API.** Trigger functions (sign-up, `updated_at`, `card_version` bumps, audit) live in a `private` schema that the Data API doesn't expose. Functions meant to be called by the app (`update_my_profile`, …) and the RLS helpers (`is_admin()`, …) live in `public`; `execute` is revoked from `anon` on every write function.

---

## 2. Entity overview

```mermaid
erDiagram
    accounts ||--o| people : "claims / is"
    people ||--o| football_profiles : has
    people ||--o{ claims : "claimed by"
    people ||--o{ team_members : "member of"
    teams ||--o{ team_members : has
    people ||--o{ teams : "owns (owner_person_id)"
    teams ||--o{ invites : sends
    tournaments ||--o{ tournament_teams : includes
    teams ||--o{ tournament_teams : "enters"
    tournaments ||--o{ stages : has
    stages ||--o{ groups : has
    groups ||--o{ group_teams : has
    stages ||--o{ matches : has
    matches ||--o{ match_lineups : has
    matches ||--o{ match_events : has
    matches ||--o{ match_player_stats : has
    matches ||--o{ match_awards : has
    matches ||--o{ match_team_sheets : has
    tournaments ||--o{ tournament_awards : has
```

---

## 3. Enums

Each enum is created in the migration of the step that first needs it (identity enums in 1.3, team enums in 2.1, …).

```sql
create type sport              as enum ('football', 'cricket');
create type football_position  as enum ('GK', 'DEF', 'MID', 'FWD');
create type team_status        as enum ('pending', 'active', 'rejected', 'archived');
create type claim_status       as enum ('pending', 'approved', 'rejected', 'cancelled');
create type invite_status      as enum ('pending', 'accepted', 'declined', 'cancelled');
create type membership_end     as enum ('left', 'removed', 'merged');
create type tournament_status  as enum ('draft', 'upcoming', 'live', 'completed');
create type stage_type         as enum ('league', 'knockout');
create type match_status       as enum ('scheduled', 'live', 'finished', 'cancelled');
create type match_side         as enum ('home', 'away');
create type football_event     as enum ('goal', 'own_goal', 'yellow_card', 'red_card');
create type match_award_type   as enum ('motm', 'best_defender');
create type account_status     as enum ('active', 'blocked');
create type card_photo_mode    as enum ('cutout', 'original');
create type report_reason      as enum ('fake_or_impersonation', 'inappropriate_photo', 'other');
create type report_status      as enum ('open', 'dismissed', 'actioned');
```

---

## 4. Tables

Types: `uuid` PKs default `gen_random_uuid()`; `timestamptz` defaults `now()`.

### 4.1 Identity

#### `accounts`
One row per login. Created by a trigger on `auth.users` insert.
| Column | Type | Notes |
|---|---|---|
| id | uuid PK → auth.users.id on delete cascade | = `auth.users.id`; deleting the login deletes the account row |
| email | text null | from auth provider; **null = provider gave none → account starts `blocked`**. Set at sign-up only, never synced afterwards (known limitation, `plan.md` risks) |
| display_name | text | from auth provider |
| is_admin | boolean not null default false | global admin |
| status | account_status not null default 'active' | |
| blocked_reason | text null | `no_email`, `blocklisted`, `duplicate_email`, or the admin's reason |
| blocked_at / blocked_by | timestamptz / uuid null | |
| created_at | timestamptz | |

```sql
create unique index accounts_email_unique on accounts (lower(email)) where email is not null;
```

**Sign-up trigger** (`on auth.users insert`, `security definer`, fixed `search_path`): creates the `accounts` row. If the email is null → `status = 'blocked'`, `blocked_reason = 'no_email'`. If the email is in `blocked_emails` → `status = 'blocked'`, `blocked_reason = 'blocklisted'`. If another account already has the same email (identity linking didn't merge them) → the row is inserted with `email = null`, `status = 'blocked'`, `blocked_reason = 'duplicate_email'` (so the unique index can't fail). The trigger never raises an error (that would break Supabase sign-up); the app checks `status` on every session and signs blocked users out with a message. If something unexpected fails inside the trigger, it catches the error, logs a warning and lets sign-up finish **without** an `accounts` row; the app treats a login with **no `accounts` row as blocked** (step 1.4).

> One account per email: turn on Supabase **automatic identity linking** (verified emails), so Google and Facebook with the same email become one `auth.users` row. The unique index above is the safety net. Verify with real accounts: Google sign-up in step 1.4; Google + Facebook linking and the Facebook "no email" case in step 1.9 (Facebook emails may not count as verified; Supabase itself rejects a provider login with no email at the callback, before this trigger runs, while the provider's `email_optional` setting stays off).

#### `blocked_emails`
| Column | Type | Notes |
|---|---|---|
| email | text PK | stored lower-case |
| reason | text not null | |
| person_id | uuid null → people.id | the profile that caused the block, if any |
| blocked_by | uuid → accounts.id | |
| blocked_at | timestamptz | |

#### `people`
A real human: player, owner, or both. **Sport-neutral.**
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| account_id | uuid null unique → accounts.id | **null = unclaimed** |
| full_name | text not null | English |
| nickname | text null | |
| batch_year | smallint null | school batch, e.g. 2019 (card shows the last two digits) |
| photo_path | text null | **original** photo, Storage path in `avatars` |
| created_by | uuid → accounts.id | who made the record |
| created_at / updated_at | timestamptz | |
| deleted_at | timestamptz null | **set = profile deleted by an admin**; hidden from every public read |
| deleted_by | uuid null → accounts.id | |
| delete_reason | text null | |

Index: `people (batch_year)`, trigram index on `full_name` for search (`pg_trgm`).
Every public view and RLS read policy filters `deleted_at is null`.

**Field rules** (checked in the database, so every write path obeys them; text is trimmed first):
| Field | Rule |
|---|---|
| `full_name` | required, 2–80 characters |
| `nickname` | optional, up to 30 characters |
| `batch_year` | optional, 1961 to the current year (table check: 1961–2100; the current-year limit is checked in the write functions) |
| `football_profiles.bio` | optional, up to 300 characters |
| `people_private.phone` | optional, 7–20 characters of digits, spaces, `-`, `(`, `)` and a leading `+`; stored as typed |

**When things are deleted:** `people.account_id` → on delete **set null** (deleting a login turns its profile back into unclaimed, keeping name and stats; `prd.md` 6.5 rule 7). `claims.account_id` → on delete cascade. Every "done by" column (`created_by`, `deleted_by`, `blocked_by`, `reviewed_by`, `audit_log.actor`, …) → on delete set null, so history rows are kept.

#### `people_private`
Kept separate so RLS can hide it completely from the public.
| Column | Type | Notes |
|---|---|---|
| person_id | uuid PK → people.id on delete cascade | |
| phone | text null | entered by the person (`create_football_id`, `update_my_profile`) or by an admin for unclaimed people (`admin_create_person`); readable by admins + the person only |

#### `football_profiles`
The **footballer's ID**. Every account creates one at onboarding (owners too), so every claimed person has one; unclaimed owners created by an admin may not.
| Column | Type | Notes |
|---|---|---|
| person_id | uuid PK → people.id | |
| position | football_position not null | current main position |
| bio | text null | |
| card_cutout_path | text null | background-removed PNG in `avatars` |
| card_photo_mode | card_photo_mode not null default 'cutout' | `original` = player chose "Keep original background" |
| card_crop | jsonb null | `{ "x": 0.12, "y": 0.05, "zoom": 1.35 }`: position of the photo in the card frame, as fractions, so it can be re-framed later |
| card_version | integer not null default 1 | bumped on any change that affects the card image; part of the cache key (see "card_version bumps" below) |
| created_at / updated_at | timestamptz | |

**card_version bumps** (triggers, so no code path can forget):
- `people`: `full_name`, `batch_year`, `photo_path` change → that person
- `football_profiles`: `position`, `card_cutout_path`, `card_photo_mode`, `card_crop` change → that person
- `team_members`: insert, `left_at` change → that person (team on the card changes)
- `teams`: `name`, `short_name`, `logo_path`, `primary_color` change → every current member
- `finish_match` / `reopen_match` → every player in that match's lineups (stats change even when the rating doesn't); a trigger on the match status, step 4.1 (section 4.6)

#### `claims`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| person_id | uuid → people.id | the unclaimed profile |
| account_id | uuid → accounts.id | who is claiming |
| status | claim_status default 'pending' | |
| message | text null | "I'm Rahim from batch 2012"; up to 500 characters |
| position | football_position null | set **only** when the claimed person has no football profile (an unclaimed owner an admin created); approval creates the football profile with it (added 2026-12-01, step 2.6) |
| reviewed_by | uuid null → accounts.id | |
| reviewed_at | timestamptz null | |
| reject_reason | text null | |
| created_at | timestamptz | |

Constraints:
```sql
create unique index one_pending_claim_per_person
  on claims (person_id) where status = 'pending';
create unique index one_pending_claim_per_account
  on claims (account_id) where status = 'pending';
```

---

### 4.2 Teams

#### `teams`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| sport | sport not null default 'football' | |
| name | text not null | |
| short_name | text not null | 3–4 letters, for scoreboards and the no-logo shield. **Required** (decided 2026-12-01). Letters only, stored **upper-case**: `check (short_name ~ '^[A-Z]{3,4}$')`; the functions upper-case it (decided 2026-12-01, step 2.1) |
| logo_path | text null | Storage path in `team-logos`; **optional** everywhere, can be added later |
| jersey_path | text null | Storage path in `team-jerseys`; optional |
| primary_color | text not null default '#2460A8' | hex, `check (primary_color ~ '^#[0-9A-Fa-f]{6}$')`; optional in forms (default used); readable text colour is computed in the app |
| status | team_status not null default 'pending' | |
| owner_person_id | uuid not null → people.id | owner can be unclaimed |
| captain_person_id | uuid null → people.id | must be a current member (trigger) |
| requested_by | uuid null → accounts.id | null if admin-created |
| reviewed_by | uuid null → accounts.id | |
| reviewed_at | timestamptz null | |
| reject_reason | text null | |
| created_at / updated_at | timestamptz | |

```sql
create unique index team_name_unique
  on teams (sport, lower(name)) where status in ('pending', 'active');
```

#### `team_members`
Current squad **and** history in one table.
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| team_id | uuid → teams.id | |
| person_id | uuid → people.id | |
| sport | sport not null | copied from team (trigger), used for the one-team rule |
| jersey_number | smallint null | 0–99 |
| joined_at | timestamptz default now() | |
| left_at | timestamptz null | **null = current member** |
| end_reason | membership_end null | |
| added_by | uuid → accounts.id | |

```sql
-- Rule 6.1.1: one team per sport at a time
create unique index one_current_team_per_sport
  on team_members (person_id, sport) where left_at is null;

-- Jersey numbers unique within the current squad
create unique index jersey_unique_in_squad
  on team_members (team_id, jersey_number)
  where left_at is null and jersey_number is not null;
```

#### `invites`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| team_id | uuid → teams.id | |
| person_id | uuid → people.id | must have `account_id` (check in function) |
| invited_by | uuid → accounts.id | |
| status | invite_status default 'pending' | |
| created_at / responded_at | timestamptz | |

```sql
create unique index one_pending_invite
  on invites (team_id, person_id) where status = 'pending';
```

---

### 4.3 Tournaments

#### `tournaments`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| sport | sport not null default 'football' | |
| name | text not null | |
| slug | text unique not null | for URLs |
| season_year | smallint not null | |
| status | tournament_status default 'draft' | |
| start_date / end_date | date null | |
| logo_path | text null | optional, Storage path in `tournament-media` |
| banner_path | text null | optional, Storage path in `tournament-media` |
| players_on_field | smallint not null default 6 | starters = first N sheet lines |
| squad_size | smallint not null default 10 | max lines on a team sheet |
| match_minutes | smallint not null default 30 | |
| points_win / points_draw / points_loss | smallint default 3 / 1 / 0 | |
| tiebreakers | jsonb default `'["points","goal_diff","goals_for","head_to_head"]'` | order of tiebreak rules |
| created_by | uuid → accounts.id | |
| created_at / updated_at | timestamptz | |

#### `tournament_teams`
| Column | Type | Notes |
|---|---|---|
| tournament_id | uuid → tournaments.id | PK part |
| team_id | uuid → teams.id | PK part; team must be `active` and play the tournament's sport (trigger) |

#### `stages`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| tournament_id | uuid → tournaments.id | |
| name | text not null | "Group stage", "Knockouts" |
| type | stage_type not null | |
| order_no | smallint not null | 1, 2, 3… |

#### `groups`
Only for `league` stages. A plain league = one group.
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| stage_id | uuid → stages.id | |
| name | text not null | "Group A" |

#### `group_teams`
| Column | Type | Notes |
|---|---|---|
| group_id | uuid → groups.id | PK part |
| team_id | uuid → teams.id | PK part; must be in the tournament's `tournament_teams`; one group per team per stage (trigger) |

**Rules enforced in the database (step 3.1, decided 2026-12-07).** There are no tournament functions: `schema.md` 7 gives admins direct insert, update and delete on these five tables (the 3.3 builder writes them), so every rule is a constraint or trigger and binds admins too:
- `tournaments`: name trimmed, 2–80 characters; slug 2–80 characters of `a-z`, `0-9` and single hyphens; `season_year` 1990–2100; `end_date` ≥ `start_date`; `players_on_field` 1–11, `squad_size` 1–30, `players_on_field` ≤ `squad_size`; `match_minutes` 1–180; points ≥ 0; `tiebreakers` is a JSON array; `created_by` defaults to the caller; `updated_at` moves on update. The sport can't change once teams have entered.
- `tournament_teams`: only an `active` team of the tournament's sport; a team can't leave the tournament while it sits in one of its groups ("Remove the team from its group first").
- `stages`: `order_no` ≥ 1, unique per tournament; a stage with groups can't become a knockout stage.
- `groups`: only on `league` stages; names unique within a stage, ignoring case.
- `group_teams`: the team must be entered in the tournament, and may sit in one group per stage. The same team may be grouped again in another league stage.
- Deleting a tournament cascades to its stages, groups, group teams and entries (teams are untouched). Only a **draft** can be deleted (step 3.3, below); its fixtures go with it.
- RLS helpers `tournament_visible(tournament_id)`, `stage_visible(stage_id)`, `group_visible(group_id)`: true when the tournament isn't a draft or the caller is an admin.

**Builder rules (step 3.3, decided 2026-12-07)**, also triggers:
- **Status** moves only draft ⇄ upcoming → live → completed. Through the API a tournament is created as a `draft`. **Publishing** (draft → upcoming) needs at least 2 teams, at least one stage, a group in every league stage, at least 2 teams in every group, and at least one fixture; the refusal lists what's missing. **Unpublishing** (upcoming → draft) works until a match has started. Upcoming → live happens when the first match starts (`start_match`); live → completed needs no live match (the completion screen is step 5.3; scheduled fixtures may be left unplayed, decided 2026-12-07). **Completed is final** (step 5.3): a match of a completed tournament can't go from `finished` back to `live` (a trigger on `matches`, so `reopen_match` refuses), and the status can't move back. Completing writes the audit entry `tournament.complete`.
- `tournament_publish_problems(tournament_id)` returns that list (null when ready); admins only, for the builder's Publish step.
- The **slug** is fixed once the tournament is published (shared links keep working).
- **Players on field** and **squad size** are fixed once a match has started (team sheets depend on them). Points, dates, name and the media can always change.
- Only a **draft** can be deleted; its fixtures and group entries are removed with it.
- A team can't leave a tournament while it has a fixture in it, nor a group while it has a fixture in that group.
- `logo_path` and `banner_path` must be `{tournament_id}/{uuid}.webp`.

---

### 4.4 Matches

#### `matches`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| tournament_id | uuid → tournaments.id | |
| stage_id | uuid → stages.id | |
| group_id | uuid null → groups.id | league matches only |
| round_label | text null | "Matchday 1", "Semi-final 1" |
| round_no | smallint null | knockout round order (1 = first knockout round); used to draw the bracket |
| match_no | smallint null | display order |
| home_team_id | uuid null → teams.id | null = TBD (knockout) |
| away_team_id | uuid null → teams.id | null = TBD |
| kickoff_at | timestamptz null | |
| venue | text null | |
| status | match_status default 'scheduled' | |
| started_at | timestamptz null | for the live clock |
| home_score / away_score | smallint default 0 | **cache**, recalculated from events by trigger |
| home_pens / away_pens | smallint null | shootout, knockout only |
| winner_team_id | uuid null → teams.id | set at full time (knockout: may come from pens) |
| next_match_id | uuid null → matches.id | knockout link: winner goes to… |
| next_match_side | match_side null | …as home or away |
| finished_at | timestamptz null | |
| finished_by | uuid null → accounts.id | |
| created_at / updated_at | timestamptz | |

Checks:
```sql
check (home_team_id is null or away_team_id is null or home_team_id <> away_team_id)
check ((next_match_id is null) = (next_match_side is null))
```

#### `match_team_sheets`
Proof photo of the paper sheet.
| Column | Type | Notes |
|---|---|---|
| match_id | uuid → matches.id | PK part |
| team_id | uuid → teams.id | PK part |
| photo_path | text null | Storage path in `team-sheets` |
| entered_by | uuid → accounts.id | |
| entered_at | timestamptz | |

#### `match_lineups`
One row per player on a team sheet.
| Column | Type | Notes |
|---|---|---|
| match_id | uuid → matches.id | PK part |
| person_id | uuid → people.id | PK part |
| team_id | uuid → teams.id | team **on that day** |
| sheet_order | smallint not null | 1…squad_size |
| jersey_number | smallint null | snapshot |
| position | football_position not null | snapshot of profile position, editable per match |
| is_starter | boolean not null | `sheet_order <= players_on_field` (set by function) |
| appeared | boolean not null default true | subs unticked at full time → false |

```sql
unique (match_id, team_id, sheet_order)
check  (is_starter = false or appeared = true)   -- starters always appear
```

#### `match_events`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| match_id | uuid → matches.id | |
| team_id | uuid → teams.id | **the player's team** (for own goal too) |
| type | football_event not null | |
| person_id | uuid → people.id | must be in that match's lineup for `team_id` |
| assist_person_id | uuid null → people.id | goals only; same team, ≠ scorer |
| minute | smallint null | optional |
| created_by | uuid → accounts.id | |
| created_at | timestamptz | |

Score rule (used by the score trigger and views):
- `goal` by team X → X scores.
- `own_goal` by a player of team X → **the other team** scores.

```sql
check (assist_person_id is null or type = 'goal')
check (assist_person_id is null or assist_person_id <> person_id)
```

#### `match_player_stats`
Full-time entries that aren't events.
| Column | Type | Notes |
|---|---|---|
| match_id | uuid → matches.id | PK part |
| person_id | uuid → people.id | PK part |
| saves | smallint not null default 0 | GKs |
| clean_sheet_override | boolean null | **null = use the rule**, true/false = admin override |

#### `match_awards`
| Column | Type | Notes |
|---|---|---|
| match_id | uuid → matches.id | PK part |
| type | match_award_type | PK part, so one MOTM and one Best Defender per match |
| person_id | uuid → people.id | must have appeared in the match |

#### `tournament_awards`
| Column | Type | Notes |
|---|---|---|
| tournament_id | uuid → tournaments.id | PK part |
| award | text | PK part: `best_player`, `golden_boot`, `best_goalkeeper` or `best_defender` (the list decided in step 5.3; a `not valid` check, so only new and changed rows are held to it) |
| person_id | uuid → people.id | must have appeared in a finished match of the tournament (trigger) |
| note | text null | max 200 chars |

**Rules enforced in the database (step 3.2, decided 2026-12-07).** The match tables are written only by the functions of section 6 (`tournament_awards` excepted: admins write it directly). The rules that must hold whoever writes are constraints and triggers:
- `matches`: the stage belongs to the tournament. A **league** match needs a group of that stage, both teams in that group, and no knockout link (group winners are placed by hand). A **knockout** match has no group, needs a `round_no`, its teams must be entered in the tournament, and its `next_match` must be a knockout match of the same tournament in a later round; one match per next-match slot (`next_match_id`, `next_match_side` unique). A team can't play itself; the winner is one of the two teams; penalties are entered for both sides or neither. A tournament or stage with matches can't be deleted (no cascade); deleting a match cascades to its sheets, lineups, events, full-time entries and awards.
- `match_team_sheets`, `match_lineups`: the team is one of the match's two teams. One player per sheet line; a starter always appears; a player with events (or an award) can't be marked as not having appeared, and a player with events can't leave the sheet.
- `match_events`: the player, and the assist, must be on that team's sheet for the match; minute 0–200 or null. The score cache (`home_score`, `away_score`) is recounted by trigger on every insert, update or delete.
- `match_player_stats`: the player is on a sheet. `match_awards`: the player appeared. `tournament_awards`: the player appeared in a finished match of the tournament; `award` is a snake_case key.
- RLS helper `match_visible(match_id)`: the match's tournament isn't a draft, or the caller is an admin. Lineups, events, full-time entries and awards are readable with their match.

---

### 4.5 Moderation

#### `profile_reports`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| person_id | uuid → people.id | profile being reported |
| reported_by | uuid → accounts.id | |
| reason | report_reason not null | |
| note | text null | max 500 chars |
| status | report_status not null default 'open' | |
| action_taken | text null | `photo_removed`, `profile_deleted`, `unlinked`, `dismissed` |
| resolved_by | uuid null → accounts.id | |
| resolved_at | timestamptz null | |
| created_at | timestamptz | |

```sql
create unique index one_open_report_per_user
  on profile_reports (person_id, reported_by) where status = 'open';
```

**Step 5.1 (decided 2026-12-07):** `status` is `open` until an admin resolves the report: `dismissed` (`admin_dismiss_reports`, `action_taken = 'dismissed'`) or `actioned` (`admin_remove_photo` → `photo_removed`, `admin_delete_profile` → `profile_deleted`, `admin_unlink_and_block` → `unlinked`); `resolved_by` and `resolved_at` are set with it. `admin_remove_photo` resolves only the open **`inappropriate_photo`** reports; the other actions resolve every open report on the person. `note` is trimmed, an empty note is stored as null. Reports are never deleted.

### 4.6 System

#### `rating_config`
Weights for the rating formula (prd 6.4), one row per sport, so they can be tuned without a deploy.
| Column | Type | Notes |
|---|---|---|
| sport | sport PK | |
| weights | jsonb not null | see below |
| updated_by / updated_at | | |

```json
{
  "start": 2, "sub": 1,
  "goal": { "GK": 6, "DEF": 6, "MID": 5, "FWD": 4 },
  "assist": 3, "clean_sheet": 4, "saves_per_point": 2,
  "motm": 3, "best_defender": 3,
  "yellow": -1, "red": -3, "own_goal": -2,
  "base": 50, "scale": 4, "confidence_k": 5,
  "min_apps": 3, "floor": 40, "cap": 99
}
```

**Rules (step 4.1, decided 2026-12-07):** seeded with one `football` row holding the weights above. A check refuses weights that would break the calculation: every key above present and numeric (`goal` an object with all four positions), `saves_per_point` and `min_apps` whole numbers ≥ 1, `confidence_k` ≥ 0, `floor` ≤ `cap`. Saves count per match, rounded down: `floor(saves / saves_per_point)` (`prd.md` 6.4). Goal points use the player's **position for that match** (lineup snapshot). Admins update `weights` directly (column grant; `updated_by` and `updated_at` set by trigger); nobody inserts or deletes rows. **Changing the weights recalculates every rating (step 4.6, decided 2026-12-07):** an `after update of weights` trigger runs `recalc_ratings` for everyone who has a `football_ratings` row and bumps `card_version` only for players whose rating changed (their cached card images render again); it also writes the audit entry `rating_config.update` with the old and new weights.

#### `football_ratings`
Cached result, recalculated for the affected players whenever a match is finished or reopened.
| Column | Type | Notes |
|---|---|---|
| person_id | uuid PK → people.id | |
| appearances | integer | |
| total_points | numeric | |
| rating | smallint null | null = fewer than `min_apps` → card shows "NEW" |
| updated_at | timestamptz | |

A player with no finished appearance has no row (card shows "NEW"). `rating = clamp(round(base + scale × avg × confidence), floor, cap)`, rounding halves away from zero; the app's copy of the formula (`src/features/statistics/rating.ts`) does the same.

**When ratings and cards update (step 4.1, decided 2026-12-07):** an `after update of status` trigger on `matches` fires when a match becomes `finished` or stops being `finished` (`finish_match`, `reopen_match`). It runs `recalc_ratings` for **everyone on that match's sheets** and bumps their `card_version`. Recalculating at reopen (the match no longer counts while live) also covers a player dropped from the sheet before full time is confirmed again.

No tiers for now: every card uses the same design.

#### `audit_log`
| Column | Type | Notes |
|---|---|---|
| id | bigserial PK | |
| actor | uuid → accounts.id | |
| action | text | e.g. `match.reopen`, `event.delete`, `claim.approve` |
| table_name | text | |
| row_id | text | |
| before / after | jsonb null | |
| reason | text null | required for `match.reopen` |
| created_at | timestamptz | |

Written by triggers on `matches`, `match_lineups`, `match_events`, `match_player_stats`, `match_awards`, `claims`, `teams`, `team_members`, `people` (delete, unlink, photo removal), `accounts` (block / unblock), `blocked_emails`, `profile_reports`.

**How the triggers get the actor and reason** (step 1.8): `actor` is `auth.uid()`. A function that needs a reason stores it for its own transaction with `set_config('app.audit_reason', reason, true)`; the triggers read it with `current_setting('app.audit_reason', true)`. Identity actions (1.8): `person.delete` (`deleted_at` set), `person.unlink` (`account_id` cleared), `person.photo_remove` (`photo_path` cleared by an admin), `account.block` / `account.unblock` (`status` changed), `email.block` / `email.unblock` (`blocked_emails` insert / delete), `claim.<status>` (a claim created or its status changed). `prd.md` 6.5: every admin action is logged with its reason.

**Match actions** (step 3.2): `match.<status>` (a match created or its status changed: `match.scheduled`, `match.live`, `match.finished`, `match.cancelled`; the reason for `cancel_match` / `reopen_match`), `match.update` (fixture fields changed), `match.delete`, `event.create` / `event.update` / `event.delete` (triggers on `match_events`), `lineup.save` (one entry per saved team sheet, with the whole sheet, written by the function) and `fulltime.save` (the `finish_match` payload, written by the function). Full-time entries and awards are covered by `fulltime.save`, so `match_lineups`, `match_player_stats` and `match_awards` have no row triggers.

**Rating weights** (step 4.6): `rating_config.update` (row `football`, before / after = the old and new `weights`), written by the trigger that recalculates the ratings.

**Reports** (step 5.1): `report.open` (a report made; after = person, reason, note) and `report.dismissed` / `report.actioned` (its status changed; after = status and `action_taken`, with the admin's reason), written by a trigger on `profile_reports`.

**Admins** (step 5.4): `account.admin_grant` / `account.admin_remove` (`accounts.is_admin` changed; before / after = `is_admin`), with the reason `admin_set_admin` stores.

**Tournaments** (step 5.3): `tournament.complete` (live → completed; after = the status and how many fixtures were never played), written by a trigger on `tournaments`.

**People** (step 5.2): `person.merge` and `person.update`, written by `merge_people` and `admin_update_person` (see section 6). A merge also leaves the row-level entries of what it changed (`event.update`, `membership.end`, `team.owner`, `person.unlink` when the account moves, `person.delete` for the dropped person, …).

**Team actions** (step 2.1): `team.<status>` (a team created or its status changed: `team.pending`, `team.active`, `team.rejected`, `team.archived`), `team.update` (name, short name, logo, jersey or colour changed), `team.captain` (`captain_person_id` changed), `team.owner` (`owner_person_id` changed, e.g. reassigned by `admin_delete_profile`), `membership.add` / `membership.end` (`team_members` insert / `left_at` set), `invite.<status>` (an invite created or its status changed), `person.position` (`football_profiles.position` changed by someone other than the player, via `set_player_position`).

#### `operation_keys`
Idempotency for the match console's offline queue (see `teckstack.md` 6.2).
| Column | Type | Notes |
|---|---|---|
| key | uuid PK | generated on the device per operation |
| actor | uuid → accounts.id | |
| operation | text | e.g. `record_event` |
| result | jsonb | what the first call returned; a retry gets the same answer |
| created_at | timestamptz | |

---

## 5. Derived views

All read-only and public (except as noted). Only **finished** matches count toward stats.

**How they're built (step 4.1, decided 2026-12-07):** every view is `security_invoker`, so the reader's RLS applies (a draft tournament's matches never show, deleted people drop out with their `people` rows). Counts are `integer`. A player with no finished appearance has **no row** in the stats views; the app shows zeros. Shootout goals are never events, so they never count as goals, against clean sheets or in standings (6.2 rule 4).

### `v_match_conceded`
Per (match, team) of every finished match: `match_id`, `tournament_id`, `team_id`, `opponent_team_id`, `goals_for`, `conceded`. Conceded in normal time = opponent `goal` events + own goals by this team's players; goals for = this team's `goal` events + the opponent's own goals.

### `v_player_match_stats`
One row per player per finished match where `appeared = true`.
| Column | How |
|---|---|
| match_id, person_id, team_id, tournament_id | from lineup + match |
| position, is_starter | lineup snapshot |
| goals, assists, own_goals, yellows, reds | count from `match_events` |
| saves | `match_player_stats.saves` |
| clean_sheet | `coalesce(override, is_starter and position in ('GK','DEF') and conceded = 0)` |
| motm, best_defender | from `match_awards` |
| result | W / D / L for the player's team (normal time) |
| won | true if the player's team won the match (normal time, or `winner_team_id` after a shootout) |
| opponent_team_id, goals_for, goals_against, finished_at | for the recent-matches list (`prd.md` P4) |

### `v_player_career_stats`
Per person: appearances, starts, goals, assists, goals_plus_assists, clean_sheets, saves, motm, best_defender, wins, yellows, reds. Summed from `v_player_match_stats`. These feed the card's 6 stats (`prd.md` P5).

### `v_player_tournament_stats`
Same columns, grouped by (person, tournament), plus `team_id`: the player's team in his latest finished match of that tournament.

### `v_player_teams`
Per person (not deleted): `current_team_id` (football membership with `left_at is null`) and `previous_team_ids` (distinct football teams from ended memberships, excluding the current one, **most recently left first**; `{}` when none). Names only, no dates, per prd P1. Joined to `teams`, so teams hidden by RLS (pending, rejected, archived) drop out.

### `v_standings`
Per (group, team) of every group in a league stage, teams with no match included: `tournament_id`, `stage_id`, `group_id`, `team_id`, `played`, `won`, `drawn`, `lost`, `goals_for`, `goals_against`, `goal_diff`, `points` (the tournament's points settings, finished matches of that group only), `rank` and `sort_order`. Built on **`group_standings(group_id)`** (public, read-only, `security invoker`), which ranks **in the database** by the tournament's `tiebreakers` order (decided 2026-12-07, `prd.md` R6):
- `points`, `goal_diff`, `goals_for`: higher is better.
- `head_to_head`: among the teams still level on every rule before it, the points each earned in the group's finished matches **between those teams only**.
- Unknown keys are ignored. Teams still level after the last rule **share the `rank`** (1, 2, 2, 4); `sort_order` (1…n) lists them by team name. The app never re-sorts standings.

### `v_leaderboards`
Per tournament, from `v_player_tournament_stats`: one row per (tournament, category, player) with `value` > 0, for the categories `goals`, `assists`, `saves`, `clean_sheets`, `motm`, `best_defender`. Columns: `tournament_id`, `category`, `person_id`, `team_id`, `value`, `rank` (equal values share it) and `sort_order` (value, then name). The app takes the top 10 of each (`sort_order <= 10`).

---

## 6. Functions (RPC)

Every write that touches several rows or needs a permission check goes through a `security definer` function that checks the caller first. The Next.js server actions call these.

**Built in phases.** Some functions touch tables that arrive later. Each is written for the tables that exist in its step, then extended:
- `admin_delete_profile`, `admin_unlink_and_block`, `admin_remove_photo`: Phase 1 (1.8) identity only → 2.1 adds ending memberships and clearing captain/owner links → 3.2 adds the "no lineups or events" check → 5.1 adds resolving reports.
- `recalc_ratings` hooks into `finish_match` / `reopen_match` in 4.1, through a trigger on the match status (section 4.6).

| Function | Who | What it does |
|---|---|---|
| `create_football_id(full_name, nickname, batch, position, phone)` | logged in, **active** account, no person yet (a pending claim is allowed) | creates `people` (linked to caller) + `football_profiles` + `people_private` (phone optional) and **returns the new person's id**; same field rules as `update_my_profile`; **sets the caller's pending claim, if any, to `cancelled`** (the app asks him to confirm first) |
| `update_my_profile(full_name, nickname, batch, position, bio, phone)` | the person (active account) | updates own `people`, `football_profiles`, `people_private`; the only way users edit their profile. **Saves every field at once** (the `/me` form sends them all); an empty optional field clears it; full name and position are required |
| `admin_create_person(full_name, batch, phone)` | admin | creates an unclaimed person (e.g. an owner who won't use the app) + its `people_private` row; no football profile; same field rules as `create_football_id`; returns the new person's id |
| `set_card_photo(person_id, photo_path, cutout_path, mode, crop)` | the person; admin for unclaimed players; owner / captain of the team an unclaimed player is a **current** member of (added in 2.1) | saves `people.photo_path` and the `football_profiles` card fields; the triggers bump `card_version`. Refused unless: the caller's account is active; the person exists, isn't deleted and has a football profile; `photo_path` is `{person_id}/{uuid}.webp` and `cutout_path` is null or `{person_id}/{same uuid}-cutout.png`; both files exist in `avatars`; mode `cutout` has a cut-out; `crop` is null or exactly `{x, y, zoom}` with `x`, `y` in 0–1 and `zoom` in 1–3 (`design.md` 8.5) |
| `submit_claim(person_id, message, position)` | logged in, **active** account, no person yet (not even a deleted one) | creates a pending claim and returns its id. The person must exist, not be deleted and be **unclaimed**; one pending claim per person and per account; message optional, up to 500 characters. `position` is **required when the person has no football profile and must be null otherwise** (decided 2026-12-01, step 2.6) |
| `cancel_my_claim()` | the claimant (active account) | sets the caller's own `pending` claim to `cancelled` ("Withdraw claim"); error if there is none (added 2026-12-01, step 2.6) |
| `review_claim(claim_id, approve, reason)` | active admin, or captain/owner of the person's **current** team (`can_manage_team(current_football_team(person_id))`) | claim must be `pending`; **nobody reviews his own claim**. Approve → set `people.account_id` and, if the claim has a `position`, create the football profile with it. Approve is **refused if** the claiming account already has a person (even a deleted one), the claiming account isn't active, or the person was deleted or claimed meanwhile. Reject → reason required (3–500 characters), shown to the claimant |
| `reviewable_claims(team_id)` | logged in | read-only, for the review queues: the `pending` claims the caller may review (`team_id` given → claims on people **currently** on that team, for its managers or an admin; null → every pending claim, admins only, else empty). Returns claim id, message, position, created_at, the person (id, name, batch, photo path, has football profile, current team id) and the claimant's login `display_name`; the login `email` **only for admins** (null otherwise). Needed because captains can't read `accounts` (added 2026-12-01, step 2.6) |
| `tournament_publish_problems(tournament_id)` | admin (null for anyone else) | read-only: what still stops a draft from being published (section 4.3, "Builder rules"), or null when it's ready; the builder's Publish step shows it (added 2026-12-07, step 3.3) |
| `register_team(name, short_name, logo_path, jersey_path, primary_color)` | logged in, active account **with a football ID** | team `pending`, owner = caller's person; name (2–60 characters, unique among pending and active teams) and short name required (short name 3–4 letters); logo, jersey, colour optional; does **not** add the owner to the squad; returns the new team's id. **Images are uploaded after the team exists** (an owner may only write inside `{team_id}/`, section 8), so the server action calls `register_team` with null paths, uploads, then `update_team`; the same for `admin_create_team` (decided 2026-12-01) |
| `admin_create_team(name, short_name, logo_path, jersey_path, primary_color, owner_person_id)` | admin | team `active`; name and short name required; logo, jersey, colour optional |
| `update_team(team_id, name, short_name, logo_path, jersey_path, primary_color)` | owner, admin | edits every team field; **refused unless the team is `pending` or `active`** (decided 2026-12-01) |
| `review_team(team_id, approve, reason)` | admin | pending → active / rejected; a reject needs a reason (3–500 characters), shown to the requester |
| `set_captain(team_id, person_id)` | owner, admin | checks current membership; **`person_id` null clears the captain** (decided 2026-12-01); team must be `active` or `pending` |
| `invite_player(team_id, person_id)` | captain, owner, admin | person must be a **claimed** (has an account), not deleted **free agent** (no current membership in that sport); the team must be `active`; one pending invite per team and person. A blocked invitee is stopped when he tries to accept (`is_active()`) |
| `cancel_invite(invite_id)` | captain, owner, admin | withdraws a `pending` invite → `cancelled` (appflow 6a; added 2026-12-01, step 2.1) |
| `respond_invite(invite_id, accept)` | invited person | accept → create membership, cancel his other pending invites. Refused with an error if he is no longer a free agent (in practice accepting another invite already cancelled this one); refused if the team is no longer `active` |
| `add_unclaimed_player(team_id, full_name, batch, position, jersey)` | captain, owner, admin | creates person + profile + membership; team must be `active`; **jersey optional** (decided 2026-12-01; appflow 6d flags missing numbers); same name and batch rules as `create_football_id`; `created_by` / `added_by` = caller |
| `remove_member(team_id, person_id)` / `leave_team(team_id)` | captain, owner, admin / self | sets `left_at`, `end_reason` (`removed` / `left`); clears captain if needed |
| `set_jersey(team_id, person_id, number)` | captain, owner, admin | number 0–99 or null; must be unique in the current squad |
| `set_player_position(person_id, position)` | admin, or owner/captain of the person's current team | updates `football_profiles.position` (the player changes his own via `update_my_profile`); the trigger bumps `card_version`; audit log |
| `merge_people(keep_id, drop_id, reason)` | admin | merges a duplicate into the kept person (`prd.md` A6; decided 2026-12-07, step 5.2) and returns what moved (jsonb counts). Reason 3–500 characters. **Refused** (`22023`) when `merge_people_preview` lists a blocker: both people are claimed (two logins); both are on a sheet of the **same match**; both are **current** members of **different** teams. Also refused: the same person twice, an unknown or deleted person (`P0002`). **Moves to `keep_id`:** `match_lineups`, `match_events` (scorer and assist), `match_player_stats`, `match_awards`, `tournament_awards`, every `team_members` row (past rows stay past; the dropped person's current place stays current; when both are current members of the **same** team, the dropped person's row is first ended with `end_reason = 'merged'`), `teams.owner_person_id` and `captain_person_id`, `profile_reports` (a reporter's open report on the dropped person that would duplicate his open report on the kept one is closed as `dismissed`), `blocked_emails.person_id`, and the **account** when only the dropped person is claimed. **Details:** the kept person's name, nickname, batch, position, bio, phone and photo stay; an empty nickname, batch or phone is filled from the dropped person; a kept person with no football profile gets one with the dropped person's position and bio (no photo). **The dropped person:** pending invites and pending claims → `cancelled`, photo fields cleared (the server action empties `avatars/{drop_id}/`), soft-deleted with `delete_reason = 'Merged into {kept name}'`. Ratings are recalculated for both (the dropped person's row goes) and the kept person's `card_version` is bumped. Audit: `person.merge` (row = kept person; before = the dropped person's id and name, after = the counts) with the reason, besides the row-level entries the triggers write |
| `merge_people_preview(keep_id, drop_id)` | admin | read-only, for the merge screen: what `merge_people` would move (counts of sheet lines, events, awards, memberships, owned and captained teams, reports, pending invites and claims; whether the current team and the account move) and `blockers` (messages; empty = can merge). Both people must exist and not be deleted (added 2026-12-07, step 5.2) |
| `admin_update_person(person_id, full_name, nickname, batch, position, bio, phone, reason)` | admin | edits any person's details (`/admin/people/[id]/edit`; added 2026-12-07, step 5.2): saves every field at once with the same field rules as `update_my_profile`; an empty optional field clears it. `position` is required when the person has a football profile and must be null when he has none (a football profile isn't created here); `bio` likewise needs a football profile. Works on claimed and unclaimed people, other admins' too; refuses the caller's **own** profile (`42501`, edited on `/me`) and deleted people (`P0002`). Reason 3–500 characters. The photo isn't touched (Remove photo is a moderation action). Audit: `person.update` (before / after = name, nickname, batch, position, bio, and whether the phone changed; the number itself isn't logged) |
| `create_match(tournament_id, stage_id, group_id, round_label, round_no, match_no, home_team_id, away_team_id, kickoff_at, venue, next_match_id, next_match_side)` | admin | a new `scheduled` fixture (teams may be null = TBD in a knockout match); refused in a `completed` tournament; the fixture trigger checks stage, group, teams and link; returns the id (added 2026-12-07, step 3.2) |
| `update_match(match_id, …same fields…)` | admin | edits every fixture field of a **`scheduled`** match (saves them all at once). A team that leaves the fixture (not one that swaps side) loses its saved sheet (added 2026-12-07, step 3.2) |
| `delete_match(match_id)` | admin | removes a `scheduled` or `cancelled` fixture; refused while other matches send their winner to it (added 2026-12-07, step 3.2) |
| `save_team_sheet(match_id, team_id, jersey_numbers[], positions[], photo_path, operation_key)` | admin | match `scheduled` or `live`; 1–`squad_size` distinct numbers, each on the team's **current squad** (an unknown number is an error naming it, code `P0002`, so the console quick-adds the player); `positions[]` optional, parallel, null entries = profile position (**the per-match position**, decided 2026-12-07); `is_starter` = line ≤ `players_on_field`. Replaces the team's lineup, keeping `appeared` for players who stay; a player with events can't be dropped. `photo_path` must be `{match_id}/{team_id}.jpg` and already uploaded; null keeps the saved photo. Logs `lineup.save`. Returns the sheet as jsonb |
| `copy_last_lineup(match_id, team_id, operation_key)` | admin | the team's sheet from its most recent **finished** match, written as above: players who have since left the squad are dropped and listed as `skipped`, jersey numbers are the current ones, positions are kept from that match. Error when there is no previous sheet or nobody is left (decided 2026-12-07) |
| `start_match(match_id, operation_key)` | admin | `scheduled` → `live`, `started_at`; needs both teams known (no TBD), both sheets saved, and the tournament `upcoming` or `live` (a draft must be published first; a completed tournament refuses); sets the tournament `upcoming` → `live` |
| `record_event(match_id, team_id, type, person_id, assist_id, minute, operation_key)` | admin | match must be `live`; the lineup trigger checks scorer and assist; assists on goals only; the score trigger updates the cache. Returns `{event_id, …match state}` |
| `update_event(event_id, type, person_id, assist_id, minute, operation_key)` | admin | same checks as `record_event`; the team stays; audit log |
| `delete_event(event_id, operation_key)` | admin | match must be `live` |
| `cancel_match(match_id, reason, operation_key)` | admin | `scheduled` → `cancelled`; reason 3–500 characters; audit log |
| `finish_match(match_id, payload, operation_key)` | admin | match must be `live`. One transaction, in this order: **who played** (everyone on the sheets, minus `not_appeared`: subs only; a sub with events or an award can't be unticked), **saves** and **clean-sheet overrides** (replace the previous `match_player_stats`), **awards** (replace), **penalties** (a level knockout match needs a shootout with a winner; a decided match or a league match may not have one), **winner** (normal time, else the shootout; a league draw has none), **knockout advance** (the winner takes its side of `next_match`, which must still be `scheduled`; a team it replaces loses its sheet there), status `finished`, `finished_at`, `finished_by`; logs `fulltime.save`. Payload: `{ "not_appeared": [person_id…], "saves": [{person_id, saves}], "clean_sheet_overrides": [{person_id, value}], "motm": person_id, "best_defender": person_id, "home_pens": n, "away_pens": n }`, every key optional. Confirming again after a reopen replaces the entries with the new payload. Ratings and `card_version` bumps hook in here in 4.1 |
| `reopen_match(match_id, reason, operation_key)` | admin | `finished` → `live`; reason 3–500 characters, logged; **refused if `next_match_id` points to a match that is no longer `scheduled`**; clears winner, shootout, `finished_at` / `finished_by` and the winner's slot in the next match (and that team's sheet there). **The full-time entries stay** (saves, appeared flags, overrides, awards) for the admin to correct and confirm again (decided 2026-12-07). Ratings and `card_version` in 4.1 |
| `recalc_ratings(person_ids[])` | internal (`private` schema, not in the API) | rebuilds `football_ratings` rows from `v_player_match_stats` + `rating_config`; deletes the row of a player left with no appearance. Called by the `matches` status trigger (section 4.6) |
| `group_standings(group_id)` | anyone (read-only, `security invoker`) | the ranked table of one group; `v_standings` is built on it (section 5) |
| `admin_set_admin(account_id, is_admin, reason)` | admin | grant / remove admin (`/admin/admins`; rules decided 2026-12-07, step 5.4): caller is an active admin; reason 3–500 characters; the account must exist (`P0002`); granting is refused for a **blocked** account or one that's already an admin, removing for one that isn't (`22023`); removing is refused when it would leave **no active admin** (`22023`). An admin **may remove himself** while another active admin remains. Audit: `account.admin_grant` / `account.admin_remove` (a trigger on `accounts.is_admin`, with the reason) |
| `admin_audit_entries(match_id, person_id, actor_id, before_id, page_size)` | admin | read-only, for `/admin/audit` (added 2026-12-07, step 5.4): `audit_log` entries newest first (`id < before_id` when given; `page_size` 1–100, default 50), each with the actor's name (his football ID's name, else his login name) and email. Filters, all optional and combined with AND: **match** = entries whose row is the match (its status changes, `fulltime.save`), whose row starts with `{match_id}/` (its team sheets) or whose before / after mention the match's id (its events); **person** = entries whose row is the person or his login, whose before / after mention either id (memberships, claims, reports, events, team sheets, merges, edits, blocks) or that his login wrote; **actor** = entries written by that account. Ids are uuids, so "mention" is a plain text search of before / after (the log is small) |
| `report_profile(person_id, reason, note)` | logged in, active account, not own profile | creates an open report and returns its id. The person must exist and not be deleted; note optional, up to 500 characters; a second open report by the same account on the same person is refused (`23505`, the `one_open_report_per_user` index). **Rate limit** (step 5.6): at most **10 reports per account in the last 24 hours** (admins exempt); the 11th is refused with `54000` ("You've sent a lot of reports today. Try again tomorrow.") |
| `admin_dismiss_reports(person_id, reason)` | admin | "not a problem": sets every **open** report on the person to `dismissed` (`action_taken = 'dismissed'`, `resolved_by`, `resolved_at`); reason 3–500 characters, stored in the audit log; error if the person has no open report. The person must exist and not be deleted, and an admin can't dismiss reports on **their own** profile; unlike the other moderation functions it **does** work on another admin's profile (the only action there), since it changes nothing about the person (added 2026-12-07, step 5.1) |
| `admin_remove_photo(person_id, reason)` | admin | clears the photo fields (`photo_path`, cut-out, crop; mode back to `cutout`), bumps `card_version`, resolves the person's open photo reports (5.1). The files are deleted by the calling server action (below) |
| `admin_delete_profile(person_id, reason)` | admin | **only if the person has no lineups or events.** Sets `deleted_at`, deletes the photos, ends memberships (`end_reason = 'removed'`), cancels his pending invites, clears captain links, **reassigns the teams he owned to the acting admin's own person** (`owner_person_id` is not null; the admin then hands them to the right owner; decided 2026-12-01), blocks the linked account and adds its email to `blocked_emails`, resolves the reports. Phase 1: works on unclaimed profiles too (then there's no account to block); clears the photo fields; the files are deleted by the calling server action |
| `admin_unlink_and_block(person_id, reason)` | admin | for a profile **with** match history: sets `people.account_id = null` (back to unclaimed), removes the photo, blocks the account + email, resolves the reports. Needs a claimed profile. **Memberships, captaincy and owned teams stay** with the (now unclaimed) profile, since its history is kept for the real player (decided 2026-12-01). Phase 1 (no match history yet): offered alongside delete |
| `admin_unblock_email(email, reason)` | admin | removes from `blocked_emails`, sets the matching account back to `active`, and **detaches a deleted profile from that account** (`account_id = null`), so the person can start fresh with a new football ID (`create_football_id` refuses while any profile, even a deleted one, is linked) |

| `admin_blocked_list()` | admin | read-only, for `/admin/blocked`: every row of `blocked_emails` with the blocking admin's name and the linked profile's name (also when that profile is deleted, which the `people` RLS hides even from admins) and whether it's deleted |

**Rules for every `admin_*` moderation function above** (step 1.8): caller is an active admin; a reason of 3–500 characters (stored in the audit log and `blocked_reason`, never shown to the blocked person); the person must exist and not be deleted; an admin can't moderate **their own** profile or **another admin's** (admin rights are removed with `admin_set_admin` in 5.4). **Photo files:** a database function can't delete Storage files (Supabase blocks SQL deletes on `storage.objects`), so the server action that calls `admin_remove_photo`, `admin_delete_profile` or `admin_unlink_and_block` then empties the person's `avatars/{person_id}/` folder through the Storage API (admins may delete in any folder, section 8).

Every write function used by the match console (`save_team_sheet`, `copy_last_lineup`, `start_match`, `record_event`, `update_event`, `delete_event`, `cancel_match`, `finish_match`, `reopen_match`) takes an optional `operation_key uuid` and **returns jsonb** (the match state: status, scores, shootout, winner; plus `event_id` or the sheet). If the key was seen before **for the same operation by the same account**, the stored result is returned and nothing is written; a key reused for another operation or by another account is an error (`23505`). A failed call stores no key, so the corrected retry may reuse it (step 3.2).

---

## 7. Row-level security summary

Helper functions: `is_admin()`, `my_person_id()`, `is_team_owner(team_id)`, `is_team_captain(team_id)`, `can_manage_team(team_id)` (owner or captain or admin), `current_football_team(person_id)` (the team a person currently plays football for, or null; step 2.1), `tournament_visible(tournament_id)`, `stage_visible(stage_id)`, `group_visible(group_id)` (published, or the caller is an admin; step 3.1), `match_visible(match_id)` (step 3.2).

| Table | Read | Insert / Update / Delete |
|---|---|---|
| accounts | self, admin | functions only (`admin_set_admin`, block / unblock functions) |
| blocked_emails | admin | admin via functions |
| profile_reports | reporter (own reports), admin | functions only |
| people | public (`deleted_at is null`) | functions only (`create_football_id`, `update_my_profile`, `admin_*`, `add_unclaimed_player`, …) |
| people_private | self, admin | functions only |
| football_profiles | public, **except profiles of deleted people** (`deleted_at` set) | functions only (`update_my_profile`, `set_card_photo`, `add_unclaimed_player`, admin functions) |
| claims | claimant, reviewers (admin / managers of that person's **current** team) | functions only (`submit_claim`, `cancel_my_claim`, `review_claim`, `create_football_id`) |
| teams | public: `active`; requester + admin: all | functions only (owner and admin edit every field via `update_team`) |
| team_members | public | functions only |
| invites | invited person, team managers, admin | functions only |
| tournaments, stages, groups, group_teams, tournament_teams | public when status ≠ `draft`; admin all | admin, **directly** (the only tables with write policies; data rules are triggers, 4.3) |
| matches | public when tournament ≠ `draft` | functions only (`create_match`, `update_match`, `delete_match`, the console functions) |
| match_lineups, match_events, match_player_stats, match_awards | public, with their match (`match_visible`) | functions only |
| match_team_sheets | admin, managers of that team | functions only (`save_team_sheet`) |
| tournament_awards | public, with the tournament | admin, directly (the trigger checks the player appeared) |
| rating_config | public | admin updates `weights` directly; no inserts or deletes (4.6) |
| football_ratings | public | functions only |
| audit_log | admin | triggers only |
| operation_keys | none (functions only) | functions only |

**Blocked accounts:** the helper `is_active()` returns false for a blocked account, and every insert/update policy and write function checks it. A blocked user can still read public pages like any visitor.

---

## 8. Storage buckets

| Bucket | Public read | Write | Notes |
|---|---|---|---|
| `avatars` | yes | person himself (only inside his own `{person_id}/` folder); admin (any folder); team managers for unclaimed players on their team (**added in step 2.1**, when teams exist) | original: `avatars/{person_id}/{uuid}.webp` (long side ≤ 1600 px) · cut-out: `avatars/{person_id}/{uuid}-cutout.png` (transparent PNG, ≤ 1200 px) |
| `team-logos` | yes | owner; admin | `team-logos/{team_id}/{uuid}.webp`; 512×512 |
| `team-jerseys` | yes | owner; admin | `team-jerseys/{team_id}/{uuid}.webp`; 800×800 |
| `team-sheets` | no | admin | `team-sheets/{match_id}/{team_id}.jpg`; readable by admin + that team's managers |
| `tournament-media` | yes | active admin, inside an existing tournament's folder (step 3.3) | `tournament-media/{tournament_id}/{uuid}.webp`; logo 512×512 square, banner **1600×900 (16:9)** (decided 2026-12-07); cropped in the browser, re-encoded to WebP with Sharp; replaced and removed files are deleted, and a deleted draft's folder is emptied |
| `generated-cards` | yes | server only (secret key) | `generated-cards/{person_id}/{card_version}-story.png` and `-og.png`; a cache: rendered on first share, re-rendered when `card_version` changes; **older versions for that person are deleted on re-render** (1 GB Free-plan storage) |

Upload limits: images only (`image/jpeg`, `image/png`, `image/webp`), max 10 MB in the bucket policy. **Rate limit** (step 5.6): a non-admin may add at most **10 files per hour to one folder** of `avatars`, `team-logos` or `team-jerseys` (`private.under_upload_limit(bucket, name)` in their insert policies; it counts the folder's files created in the last hour, so an abandoned upload never locks anyone out for longer than that). Admins are exempt; `team-sheets` and `tournament-media` are admin-only anyway. Photos are **resized in the browser before upload** and uploaded straight to Storage (Vercel functions reject bodies over 4.5 MB); the server then re-encodes them with Sharp by storage path (same path, which also strips photo metadata such as location). When a new card photo is saved, the person's **previous** original and cut-out are deleted (1 GB Free-plan storage). Deleted profiles have all their files removed.

---

## 9. Realtime

`matches` and `match_events` are in the `supabase_realtime` publication (migration `20261210100000_realtime_matches.sql`, step 3.6; pgTAP `041`); nothing else is published. Realtime applies each subscriber's RLS (section 7), so draft matches are never broadcast to visitors. Pages use a change only as a signal to refresh from the server.

Supabase Realtime subscriptions:
- `matches` (score, status) filtered by `id`, and `match_events` inserts and updates filtered by `match_id`: public match page live updates. Deletes can't be filtered and carry only the event id, so the page subscribes to all `match_events` deletes and refreshes when the id is one it shows (step 3.6).
- Home dashboard "Live now": **all `matches` changes** (decided 2026-12-07, step 3.6: a filter on `status = 'live'` would never hear a match finishing), and only while the page shows a live match or one due today.
- Free plan allows **200 concurrent connections**. If a subscription is refused, the page falls back to polling every ~15 s.

---

## 10. Adding cricket later

- Add `cricket_profiles`, `cricket_innings`, `cricket_balls` (or summary tables) and `cricket_ratings`.
- `people`, `teams`, `team_members`, `tournaments`, `stages`, `groups` and `matches` are reused as they are, with `sport = 'cricket'`.
- The one-team rule is per sport, so a person can be on a football team and a cricket team at the same time.
- Football tables stay untouched.
