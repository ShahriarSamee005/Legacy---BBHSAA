# Gate 3 run sheet — simulated mini tournament

The script for `plan.md` "Gate 3", played by hand on phones against the live site. Print it, or keep it open on a laptop, and write what the app shows in the **Seen** boxes. `e2e/gate-3.spec.ts` plays exactly this script locally (the dress rehearsal); it passed before this sheet was handed over.

## Before the run

- [ ] `main` (with steps 3.5 and 3.6) is pushed and deployed on Vercel.
- [ ] The step 3.6 migration is on the cloud database (`pnpm supabase db push` applies `20261210100000_realtime_matches.sql`: matches and match events in the Realtime publication).
- [ ] **Phone A** (the admin): signed in with an admin account, console at 360–390 px.
- [ ] **Phone B** (the watcher): any browser, not signed in.
- [ ] Run `supabase/snippets/gate-3-setup.sql` in the Supabase dashboard → SQL editor. The last result reads `Gate 3 Cup · upcoming · 4 teams · 28 players · 5 fixtures`. (It refuses to run twice; `gate-3-cleanup.sql` starts again.)

## The cast

Four teams of seven, all owned by "Gate Three Owner" (an unclaimed profile). Every team has the same numbers, so **every team sheet is `1, 2, 3, 4, 5, 6, 7`**: the first five start, 6 and 7 are subs.

| # | Player | Position |
|---|---|---|
| 1 | Keeper | GK |
| 2 | Left Back | DEF |
| 3 | Right Back | DEF |
| 4 | Playmaker | MID |
| 5 | Striker | FWD |
| 6 | Super Sub | FWD (sub) |
| 7 | Bench Sub | MID (sub) |

Players are named after their team: "Kestrel Striker", "Wren Super Sub", …

| Team | Short | Colour | Group |
|---|---|---|---|
| Gate Kestrels | KES | royal blue | A |
| Gate Falcons | FAL | red | A |
| Gate Herons | HER | very dark navy (outline rule) | B |
| Gate Wrens | WRN | very light yellow (navy text) | B |

Tournament **Gate 3 Cup**: 5 a side, squads of 7, 20 minutes. Fixtures: M1 Group A, M2 Group B, M3 Semi-final 1 and M4 Semi-final 2 (both TBD v TBD), M5 Final (TBD v TBD). SF1's winner goes to the final as the **home** team, SF2's as the **away** team.

How to enter an event: in the team's column tap **Goal / Own goal / Yellow / Red** → the player (→ for a goal, the assist or **No assist**) → type the **minute** below → **Save**. An own goal is entered in the column of the team whose player put it in his own net.

---

## M1 · Group A · Kestrels v Falcons

Open it from **Admin → Today's matches** (or the builder's Fixtures → Open console).

1. Both sheets `1, 2, 3, 4, 5, 6, 7` → **Save** each → **Start match**.
2. Events:

| Min | Column | Event | Player | Assist |
|---|---|---|---|---|
| 4 | KES | Goal | 5 Kestrel Striker | 4 Kestrel Playmaker |
| 9 | FAL | Own goal | 2 Falcon Left Back | — |
| 13 | FAL | Red | 3 Falcon Right Back | — |

3. Header score **KES 2 – 0 FAL**. → **End match**.
4. Full time: tick the score check · saves: Kestrel Keeper **2**, Falcon Keeper **5** · Who played: switch **off Kestrel Bench Sub** (didn't come on) · Clean sheets: Kestrel Keeper, Left Back and Right Back are listed → switch **off Kestrel Right Back** (the clean-sheet override) · MOM **Kestrel Striker** · Best Defender **Kestrel Left Back** → **Confirm full time**.

- [ ] Finished: **KES 2 – 0 FAL**, Kestrels won. Seen: ________

## M2 · Group B · Herons v Wrens

1. Both sheets → Save → Start.

| Min | Column | Event | Player | Assist |
|---|---|---|---|---|
| 6 | HER | Goal | 5 Heron Striker | none |
| 14 | WRN | Goal | 6 Wren Super Sub | 4 Wren Playmaker |
| 17 | WRN | Yellow | 2 Wren Left Back | — |

2. Score **1 – 1**. End match: **no penalties step** (a league draw stands).
3. Saves: Heron Keeper **3**, Wren Keeper **4** · switch **off Wren Bench Sub** · no clean sheets · MOM **Wren Super Sub** · Best Defender **Heron Right Back** → Confirm.

- [ ] Finished: **HER 1 – 1 WRN**, a draw, no winner. Seen: ________

## Group → knockout, by hand

Group A: Kestrels 1st, Falcons 2nd. Group B is level, so it's decided by hand (say a coin toss): **Herons 1st, Wrens 2nd**.

In the builder (**Admin → Tournaments → Gate 3 Cup → Fixtures**):
- Semi-final 1 → **Edit** → home **Gate Kestrels**, away **Gate Wrens** → **Save fixture**.
- Semi-final 2 → **Edit** → home **Gate Herons**, away **Gate Falcons** → **Save fixture**.

- [ ] Both semi-finals show their teams and "Winner goes to Final as the home / away team".

## M3 · Semi-final 1 · Kestrels v Wrens

| Min | Column | Event | Player | Assist |
|---|---|---|---|---|
| 5 | WRN | Goal | 5 Wren Striker | none |
| 12 | KES | Goal | 4 Kestrel Playmaker | 5 Kestrel Striker |

Score **1 – 1** → End match → the **Penalties** step appears: **KES 4, WRN 3** · saves Kestrel Keeper **1**, Wren Keeper **2** · MOM **Kestrel Keeper** · Best Defender **Wren Left Back** → Confirm.

- [ ] "Gate Kestrels won on penalties.", Penalties 4 – 3. Seen: ________
- [ ] The Final now shows **Gate Kestrels** as the home team (builder or `/tournaments/gate-3-cup?tab=fixtures`).

## M4 · Semi-final 2 · Herons v Falcons

| Min | Column | Event | Player | Assist |
|---|---|---|---|---|
| 3 | FAL | Goal | 5 Falcon Striker | none |
| 11 | FAL | Goal | 6 Falcon Super Sub | 5 Falcon Striker |

Score **0 – 2** → saves Heron Keeper **0**, Falcon Keeper **3** · MOM **Falcon Striker** · Best Defender **Falcon Left Back** → Confirm.

- [ ] Falcons won; the Final shows **Gate Falcons** as the away team.

### Reopen SF2 and change the result

1. **Reopen match** → reason "The second Falcons goal was offside" → Reopen.
   - [ ] The match is live again and the Final's away side is **TBD** again.
2. Tap the **11' goal** in Events → **Delete** → Delete.
3. Record: **15'** HER Goal **5 Heron Striker** (no assist) · **18'** HER Goal **6 Heron Super Sub**, assist **4 Heron Playmaker**.
4. Score **2 – 1** to Herons → End match → the earlier entries are still filled in: change MOM to **Heron Striker**, Best Defender to **Heron Left Back** → Confirm.

- [ ] Herons won 2 – 1; the Final's away side is **Gate Herons** (and not the Falcons). Seen: ________

## M5 · Final · Kestrels v Herons

1. **Phone B** opens the final's page: `/tournaments/gate-3-cup?tab=fixtures` → the Final row. Leave it on **Timeline**.
2. Phone A: both sheets → **Start match**.
   - [ ] Phone B shows **LIVE** within a few seconds, without reloading.
3. **Reopen refused**: on phone A open Semi-final 1 (builder → Fixtures → Result).
   - [ ] "Final … has started, so this result can't be reopened." and **Reopen match** is greyed out.
4. **Airplane mode on phone A.** The amber "Offline" bar shows. Record:

| Min | Column | Event | Player | Assist |
|---|---|---|---|---|
| 2 | KES | Goal | 5 Kestrel Striker | none |
| 6 | HER | Yellow | 3 Heron Right Back | — |
| 9 | HER | Goal | 6 Heron Super Sub | none |

   - [ ] Each shows "Waiting to save"; the header says **Pending sync 3**; the score still says 0 – 0.
5. **Airplane mode off.**
   - [ ] Header **Saved ✓**, score **1 – 1**, each event listed **once**.
   - [ ] Phone B shows 1 – 1 and the three events within a few seconds.
6. **Refresh** the console on phone A (pull down / reload).
   - [ ] All three events are still there, score 1 – 1.
7. Record **16'** KES Goal **4 Kestrel Playmaker**, assist **5 Kestrel Striker** → 2 – 1.
   - [ ] Phone B shows 2 – 1 within a few seconds.
8. End match → saves Kestrel Keeper **3**, Heron Keeper **2** · switch **off Kestrel Bench Sub** · MOM **Kestrel Playmaker** · Best Defender **Kestrel Left Back** → Confirm.
   - [ ] Phone B shows **FULL TIME**.

The tournament stays **Live**: completing a tournament is step 5.3.

---

## Hand sheet

| Match | Expected score | Pens | Winner | Seen in the app |
|---|---|---|---|---|
| M1 Group A | KES 2 – 0 FAL | — | Kestrels | |
| M2 Group B | HER 1 – 1 WRN | — | none (draw) | |
| M3 Semi-final 1 | KES 1 – 1 WRN | 4 – 3 | Kestrels | |
| M4 Semi-final 2 (after the reopen) | HER 2 – 1 FAL | — | Herons | |
| M5 Final | KES 2 – 1 HER | — | Kestrels | |
| Final's teams | home Kestrels, away Herons | | | |

Check them on `/tournaments/gate-3-cup?tab=results` and on each match page (Timeline, Lineups: Bench Subs dimmed "Didn't come on"; Info: the awards).

## Gate 3 lines, and where the run covers them

| plan.md Gate 3 line | Covered by |
|---|---|
| 4 teams: 2 groups of 2 → semis → final, with knockout links | the setup + the hand placement |
| Every match on a phone: own goal, red card, a sub who didn't play, a clean-sheet override, a knockout draw on penalties | M1 (own goal, red, Bench Sub, Right Back's clean sheet off), M3 (penalties) |
| Airplane mode: 3 events saved once | M5 steps 4–5 |
| Refresh mid-match: nothing lost | M5 step 6 |
| Knockout winners move exactly once; reopening a semi moves the right team; reopening refused once the final started | M3, M4 and its reopen, M5 step 3 |
| A second phone sees goals live within seconds | M5 steps 2, 5, 7, 8 |
| Every score and winner against a hand-written sheet | the hand sheet |
| Non-admins can't call any match function | pgTAP `033`–`038` and the console's 404 for non-admins (`admin-match-console.spec.ts`); optional on a phone: open `/admin/matches/<id>` signed out or as a non-admin → not found |

## Afterwards

1. Write the result into `plan.md` "Gate 3" (date, phones used, anything found), like Gate 2.
2. Run `supabase/snippets/gate-3-cleanup.sql` in the same SQL editor (last result: all zeros). It also removes players quick-added to the Gate teams during the run.
3. If sheet photos were attached: in the dashboard → Storage → `team-sheets`, delete the folders of the five Gate matches (`6a7e3000-0000-4000-8000-0000000000a1` … `a5`).
