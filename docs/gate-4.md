# Gate 4 run sheet: stats, cards and sharing

This is the script for `plan.md` "Gate 4", played on the live site (`legacy-bbhsaa.vercel.app`) with the **Gate 3 Cup** that Gate 3 left in production. Keep it open on a laptop and write what the app shows in the **Seen** boxes. `e2e/gate-4.spec.ts` plays the checks locally (the dress rehearsal). It plays Gate 3 as `docs/gate-3.md` recorded it, then checks every number in the hand sheet below against the database and the pages.

The **hand sheet** was worked out by hand from the Gate 3 script (`docs/gate-3.md`), the rules in `prd.md` 6.2–6.4 and R6, and the default weights in `rating_config` (`schema.md` 4.6). It was not read from the app. If the app shows something else, record it as a finding. Don't change the sheet to match the app.

## Before the run

- [ ] `main` with steps 4.1–4.5 (and 4.6 if merged) is pushed and deployed on Vercel. Vercel has `SUPABASE_SECRET_KEY` set: the card images need it (`teckstack.md` 7).
- [ ] **The Phase 4 migrations are on the cloud database.** They aren't yet. Run `pnpm supabase db push --remote` with the deploy (`plan.md` "Still open after Gate 3"). It applies `20261211100000_stats_views`, `20261211100001_ratings` (which also works out ratings for the matches already played, i.e. Gate 3), `20261212100000_generated_cards_storage`, plus 4.6's migration if merged. Without them the profile, standings, leaderboards and card return errors.
- [ ] **Gate 3's airplane-mode item is finished first** (`plan.md` "Still open after Gate 3": reopen the Final, record 3 events offline, delete them, confirm full time again). It reopens the Final, so do it before this run, not during it. Afterwards the Final must be back to **KES 2 – 1 HER** with the same four events and full-time entries (saves 3 and 2, Kestrel Bench Sub off, MOM Kestrel Playmaker, Best Defender Kestrel Left Back).
- [ ] If 4.6 is deployed: **Admin → Settings** shows the default weights (start 2, sub 1, goal GK/DEF 6 · MID 5 · FWD 4, assist 3, clean sheet 4, saves per point 2, MOM 3, Best Defender 3, yellow −1, red −3, own goal −2, base 50, scale 4, confidence 5, min apps 3, floor 40, cap 99). The sheet is worked out with these. Don't change them during the run.
- [ ] Run `supabase/snippets/gate-4-setup.sql` in the Supabase dashboard → SQL editor. It adds three free agents with long names, no photo and no matches, for the card line. The last result lists all three with `no_photo` and `free_agent` true.
- [ ] **Devices:** an Android phone with Chrome, an iPhone with Safari, a desktop browser, and WhatsApp and Facebook on a phone. Sign in with the admin account on one phone, or on the laptop at phone width, for the reopen.

**First check the matches are as recorded.** The sheet relies on them. On `/tournaments/gate-3-cup?tab=results`, open each match and compare:

| Match | Score | Timeline | Lineups: "Didn't come on" |
|---|---|---|---|
| M1 Group A | KES 2 – 0 FAL | 4' Kestrel Striker (assist Playmaker) · 9' own goal Falcon Left Back · 13' red Falcon Right Back | Kestrel Bench Sub only |
| M2 Group B | HER 1 – 1 WRN | 6' Heron Striker · 14' Wren Super Sub (assist Playmaker) · 17' yellow Wren Left Back | Wren Bench Sub only |
| SF1 | KES 1 – 1 WRN, 4 – 3 on penalties | 5' Wren Striker · 12' Kestrel Playmaker (assist Striker) | nobody |
| SF2 | HER 2 – 1 FAL | 3' Falcon Striker · 15' Heron Striker · 18' Heron Super Sub (assist Playmaker) | nobody |
| Final | KES 2 – 1 HER | 2' Kestrel Striker · 6' yellow Heron Right Back · 9' Heron Super Sub · 16' Kestrel Playmaker (assist Striker) | Kestrel Bench Sub only |

Info tab (awards, saves): M1 MOM Kestrel Striker, BD Kestrel Left Back, saves 2 / 5 · M2 MOM Wren Super Sub, BD Heron Right Back, saves 3 / 4 · SF1 MOM Kestrel Keeper, BD Wren Left Back, saves 1 / 2 · SF2 MOM Heron Striker, BD Heron Left Back, saves 0 / 3 · Final MOM Kestrel Playmaker, BD Kestrel Left Back, saves 3 / 2.

- [ ] All five match. Seen: ________

**Player pages:** `/players/6a7e3000-0000-4000-8000-0000000T00NN`, where `T` is the team (1 Kestrels, 2 Falcons, 3 Herons, 4 Wrens) and `NN` the shirt number (`01` Keeper … `07` Bench Sub). For example, Kestrel Striker is `/players/6a7e3000-0000-4000-8000-000000010005`. A team page (Squad) links to all seven.

---

## Line 1 · Every player's numbers match the hand calculation

For each player, open the profile (Profile view: **Career stats**) and the **Card** view, and compare with the hand sheet below: appearances, goals, assists, clean sheets, saves, wins (WIN on the card), MOM, Best Defender, cards, and the card's **rating** (or **NEW**). The card shows six of these by position (`prd.md` P5).

- [ ] Kestrels (7) match. Seen: ________
- [ ] Falcons (7) match. Seen: ________
- [ ] Herons (7) match. Seen: ________
- [ ] Wrens (7) match. Seen: ________

## Line 2 · Standings (with a tie) and leaderboards

`/tournaments/gate-3-cup?tab=standings`, then `?tab=leaderboards` and each category chip. Compare with the hand sheet below.

- [ ] Group A: Kestrels 1st, Falcons 2nd, the numbers as in the sheet. Seen: ________
- [ ] **Group B, the tie:** Herons and Wrens **both ranked 1**, Herons listed first (by name), and the line under it says teams level on everything share a place. Seen: ________
- [ ] All six leaderboards match: order, values, shared ranks. Seen: ________

## Line 4 · Shootout goals aren't goals; WIN counts the shootout winner

SF1 was 1 – 1 and Kestrels won 4 – 3 on penalties.

- [ ] No player gets a goal from the shootout: Kestrel Playmaker has 2 goals in total, not more, and the Goals leaderboard has no one above 2.
- [ ] Every Kestrel who played SF1 has it as a **win**. **Kestrel Bench Sub** is the cleanest check: SF1 was his only appearance, and his card says APP **1**, WIN **1**. His Recent matches shows SF1 as **D** with "Won 4–3 on penalties".
- [ ] No Wren has a win (WIN 0 on all seven cards). SF1 isn't in the standings, since knockouts don't count there.
- [ ] Kestrel Keeper has no clean sheet from SF1 (he conceded once). He has only M1's.

Seen: ________

## Line 3 · Reopen a match, change a goal scorer: everything updates; the old card image is never served again

The match is **M1** (Group A has no knockout link, so it can still be reopened after the Final). The change: the **4' goal goes to Kestrel Super Sub** instead of Kestrel Striker, with the assist staying with Kestrel Playmaker. The score stays 2 – 0, so the **standings must not change**. A scorer change can't move a table, because the goal stays with the same team (`update_event` keeps the team). Afterwards you change it back, so production matches Gate 3 again and the card cache gets tested a second time.

Watch **Kestrel Striker** (`…000000010005`) and **Kestrel Super Sub** (`…000000010006`).

**Before:**
1. On the **desktop**, open Kestrel Striker → Card → **Share to story** (downloads `legacy-kestrel-card.png`). Keep the file as **before.png**: rating **62**, GLS **2**, G+A **4**.
2. Supabase dashboard → Storage → `generated-cards` → folder `6a7e3000-0000-4000-8000-000000010005`: two files, `N-og.png` and `N-story.png`. Note **N**: ____
3. Open Kestrel Super Sub → Card: rating **52**, GLS **0**. Share to story once too (so he has a cached image).

**Change:**
4. Admin: **Admin → Tournaments → Gate 3 Cup → Fixtures → M1 → Result** (or `/admin/matches/6a7e3000-0000-4000-8000-0000000000a1`) → **Reopen match** → reason "Gate 4: the 4th-minute goal was the Super Sub's" → Reopen.
5. Tap the **4' goal** in Events → Scorer **6 · Kestrel Super Sub** (Assist stays **4 · Kestrel Playmaker**) → **Save changes**. The header says **Saved** and the score is still **2 – 0**.
6. **End match** → tick the score check → leave everything else as it is (saves 2 and 5, Kestrel Bench Sub off, Kestrel Right Back's clean sheet off, MOM Kestrel Striker, Best Defender Kestrel Left Back) → **Confirm full time**.

**After** (expected numbers are in "After the reopen" below):
7. **Render timing, first share** (Line 8): straight away, before anyone opens his card, time the first render of Kestrel Striker's new card from the laptop in PowerShell:
   ```powershell
   Measure-Command { Invoke-WebRequest https://legacy-bbhsaa.vercel.app/api/card/6a7e3000-0000-4000-8000-000000010005/story.png -OutFile "$env:TEMP\after.png" } | Select-Object TotalSeconds
   ```
   - [ ] Under about 8 s. Seen: ____ s. (It includes a cold start if the function was asleep. If it's over, run step 8 for a second player, Kestrel Super Sub, and note both.)
8. Run the same command again. **Repeat share:**
   - [ ] Under 1–2 s (served from the cache). Seen: ____ s
9. Open `after.png`: rating **60**, GLS **1**, G+A **3**. It is different from before.png.
10. Storage → the same folder: **only** `M-og.png` and `M-story.png`, with M higher than N. The N files are gone. M: ____
11. Kestrel Super Sub → Card: rating **54**, GLS **1**, G+A **1**.
12. Profiles: Kestrel Striker Career stats Goals **1**, Kestrel Super Sub Goals **1**. The M1 match page Timeline shows the 4' goal as Kestrel Super Sub's.
13. Leaderboards → Goals: Heron Striker, Heron Super Sub, Kestrel Playmaker on 2 (rank 1), then five players on 1 (rank 4), including Kestrel Striker and Kestrel Super Sub.
14. Standings: **unchanged** (Group A Kestrels 3 pts, GD +2; Group B still shared 1st).

- [ ] Stats, ratings, cards and leaderboards all updated; standings unchanged. Seen: ________
- [ ] The server never serves the old image: a fresh request (step 7, or a private window) gets the new card, and the old files are gone from Storage. Seen: ________
- [ ] **Known risk, record what happens:** on the **same desktop browser** that downloaded before.png, within 5 minutes of the change, press Share to story on Kestrel Striker again. The image URL doesn't change with the card version and the response may be kept by the browser for 5 minutes (`Cache-Control: public, max-age=300`), so this may still give **before.png**. Old image or new? ________ (If old, the line fails as written; it's a finding for a later step, see "Known issues".)

**Change it back:**
15. Reopen M1 again (reason "Gate 4: back to the Striker, as Gate 3 recorded it") → 4' goal → Scorer **5 · Kestrel Striker** → Save changes → End match → score check → Confirm full time.
16. Kestrel Striker → Card: rating **62**, GLS **2** again (Share to story from a private window: the new file matches the hand sheet). Storage: only a newer version's two files. Kestrel Super Sub: **52**, GLS 0. Goals leaderboard as in the hand sheet.

- [ ] Back to the hand sheet everywhere. Seen: ________

## Line 5 · Card render: visual snapshot, long names, NEW, no photo, free agent

1. **Visual snapshot** (on the laptop, Docker Desktop running): `pnpm test:visual`. It compares the `/dev/design` reference card with the baseline made from `docs/card-mock.html`.
   - [ ] Passes. Seen: ________
2. **The three Gate 4 free agents** (no photo, no matches, no team). Open each card on a phone and download each story (desktop Share to story):
   - `/players/6a7e4000-0000-4000-8000-000000000001` **Mohammed Shahriar Kabir Khan** (DEF): the name shrinks to fit.
   - `/players/6a7e4000-0000-4000-8000-000000000002` **Muhammad Abdur Rahman Chowdhury** (GK): first + last name.
   - `/players/6a7e4000-0000-4000-8000-000000000003` **Abdulmuhaiminulislamchowdhurykhan** (MID): cut off with an ellipsis.
   - [ ] Each card says **NEW**, shows the no-photo placeholder, team "**Free agent**" with the bird mark, nothing overflowing, in the card view and in the story PNG (`design.md` 8.8). Seen: ________
   - [ ] On a phone, each profile page (Profile and Card view) has no sideways scroll; the third name wraps inside the header instead of pushing the "Unclaimed" badge off screen. The rehearsal found this and it was fixed while preparing the gate. Seen: ________
3. **NEW on a played player:** Falcon Keeper's card says **NEW** (2 appearances) with real stats (APP 2, SAV 8).

## Line 6 · Share to story on Android Chrome, iPhone Safari and desktop

Use a player whose card was rendered recently, e.g. Kestrel Striker (`/players/6a7e3000-0000-4000-8000-000000010005?view=card`).

- [ ] **Android Chrome:** Share to story → "Making your card…" → the share sheet opens with the PNG → pick **Instagram** (Story) or **Facebook** (Story). The story shows the 1080 × 1920 card. Seen: ________
- [ ] **iPhone Safari:** the same. If the first tap only shows "**Share now**" (Safari no longer counted the tap after a slow render), tap it: the share sheet opens. Seen: ________
- [ ] **Desktop:** Share to story downloads `legacy-kestrel-card.png` (1080 × 1920). Seen: ________
- [ ] Cancelling the share sheet shows no error.

## Line 7 · A shared profile link shows the card preview in WhatsApp and Facebook

Use a profile link, e.g. `https://legacy-bbhsaa.vercel.app/players/6a7e3000-0000-4000-8000-000000030005` (Heron Striker).

- [ ] **WhatsApp:** paste the link in a chat (to yourself). The preview shows the 1200 × 630 image (card on the left, crest and LEGACY on the right) and the player's name. Seen: ________
- [ ] **Facebook:** paste the link in a post composer (don't post), or use the Sharing Debugger (`developers.facebook.com/tools/debug`) → the same preview. Seen: ________
- [ ] Known limit, record it: WhatsApp and Facebook keep a preview by the image's URL, and the URL doesn't change with the card version. A link previewed **before** a card change keeps the old preview until Facebook scrapes it again ("Scrape Again" in the debugger); WhatsApp keeps it for a while. Not a fail on its own; see "Known issues".

## Line 8 · Render timing

Covered in Line 3 steps 7–8 (first share of a new card version under ~8 s; repeat immediate).

---

## Hand sheet

**Rules used** (`prd.md` 6.2–6.4, R6; `rating_config` defaults):
- Appearance = on the sheet and played (starters always; subs unless switched off at full time). Only finished matches count. A start is shirts 1–5 (5 a side).
- Points per match: start **+2**, sub **+1**, goal **+6** GK/DEF · **+5** MID · **+4** FWD (position for that match), assist **+3**, clean sheet **+4**, saves **+1 per 2 in that match, rounded down**, MOM **+3**, Best Defender **+3**, yellow **−1**, red **−3**, own goal **−2**. A win adds no points.
- Clean sheet: starter, GK or DEF, team conceded 0 in normal time, unless the admin overrode it. Only M1's Kestrels qualify. Kestrel Right Back was switched off.
- WIN: team won in normal time, or won the shootout (SF1 Kestrels). The M2 draw is nobody's win.
- **Rating** = round(50 + 4 × avg × confidence), with avg = points ÷ apps and confidence = apps ÷ (apps + 5). That makes it **round(50 + 4 × points ÷ (apps + 5))**, halves rounded away from zero, between 40 and 99. Shown only from **3** appearances; before that, **NEW**.
- Positions: 1 Keeper GK · 2 Left Back DEF · 3 Right Back DEF · 4 Playmaker MID · 5 Striker FWD · 6 Super Sub FWD · 7 Bench Sub MID.

**Who played:** Kestrels M1, SF1, Final (Bench Sub only SF1). Falcons M1, SF2 (all seven both times). Herons M2, SF2, Final (all seven every time). Wrens M2, SF1 (Bench Sub only SF1).

### Players

| Player | Apps | Starts | G | A | CS | Saves | W | MOM | BD | Y | R | Points | Rating |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Kestrel Keeper | 3 | 3 | 0 | 0 | 1 | 6 | 3 | 1 | 0 | 0 | 0 | 15 | **58** |
| Kestrel Left Back | 3 | 3 | 0 | 0 | 1 | 0 | 3 | 0 | 2 | 0 | 0 | 16 | **58** |
| Kestrel Right Back | 3 | 3 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 6 | **53** |
| Kestrel Playmaker | 3 | 3 | 2 | 1 | 0 | 0 | 3 | 1 | 0 | 0 | 0 | 22 | **61** |
| Kestrel Striker | 3 | 3 | 2 | 2 | 0 | 0 | 3 | 1 | 0 | 0 | 0 | 23 | **62** |
| Kestrel Super Sub | 3 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 3 | **52** |
| Kestrel Bench Sub | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | NEW |
| Falcon Keeper | 2 | 2 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 | 7 | NEW |
| Falcon Left Back | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | NEW |
| Falcon Right Back | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | NEW |
| Falcon Playmaker | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | NEW |
| Falcon Striker | 2 | 2 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 8 | NEW |
| Falcon Super Sub | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | NEW |
| Falcon Bench Sub | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | NEW |
| Heron Keeper | 3 | 3 | 0 | 0 | 0 | 5 | 1 | 0 | 0 | 0 | 0 | 8 | **54** |
| Heron Left Back | 3 | 3 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 9 | **55** |
| Heron Right Back | 3 | 3 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 8 | **54** |
| Heron Playmaker | 3 | 3 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 9 | **55** |
| Heron Striker | 3 | 3 | 2 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 17 | **59** |
| Heron Super Sub | 3 | 0 | 2 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 11 | **56** |
| Heron Bench Sub | 3 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 3 | **52** |
| Wren Keeper | 2 | 2 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 | 7 | NEW |
| Wren Left Back | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 6 | NEW |
| Wren Right Back | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | NEW |
| Wren Playmaker | 2 | 2 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | NEW |
| Wren Striker | 2 | 2 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 8 | NEW |
| Wren Super Sub | 2 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 9 | NEW |
| Wren Bench Sub | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | NEW |

Other counts: own goals, Falcon Left Back 1 (M1). G+A on the card = G + A. Checks: 11 goals in total (the 12 goals scored in the five matches minus M1's own goal); 5 MOM and 5 Best Defender awards; saves 25.

**Card stats** (`prd.md` P5), for the cards checked most:
| Player | Card | Six stats |
|---|---|---|
| Kestrel Striker (FWD) | 62 | APP 3 · GLS 2 · AST 2 · G+A 4 · MOM 1 · WIN 3 |
| Kestrel Keeper (GK) | 58 | APP 3 · CS 1 · SAV 6 · MOM 1 · WIN 3 · BDF 0 |
| Kestrel Left Back (DEF) | 58 | APP 3 · CS 1 · BDF 2 · GLS 0 · WIN 3 · MOM 0 |
| Kestrel Bench Sub (MID) | NEW | APP 1 · AST 0 · GLS 0 · G+A 0 · MOM 0 · WIN 1 |
| Heron Striker (FWD) | 59 | APP 3 · GLS 2 · AST 0 · G+A 2 · MOM 1 · WIN 1 |
| Heron Bench Sub (MID) | 52 | APP 3 · AST 0 · GLS 0 · G+A 0 · MOM 0 · WIN 1 |
| Falcon Keeper (GK) | NEW | APP 2 · CS 0 · SAV 8 · MOM 0 · WIN 0 · BDF 0 |

### Working: points per match and the rating

Columns: M1 · M2 · SF1 · SF2 · Final ("–" = didn't play). Rating = round(50 + 4 × points ÷ (apps + 5)).

**Kestrels** (apps + 5 = 8):
- Keeper: M1 2 start + 4 CS + 1 (2 saves) = **7** · SF1 2 + 0 (1 save) + 3 MOM = **5** · Final 2 + 1 (3 saves) = **3** → 15 → 50 + 60/8 = 57.5 → **58**
- Left Back: M1 2 + 4 CS + 3 BD = **9** · SF1 **2** · Final 2 + 3 BD = **5** → 16 → 50 + 64/8 = **58**
- Right Back: M1 **2** (clean sheet switched off) · SF1 **2** · Final **2** → 6 → 50 + 24/8 = **53**
- Playmaker: M1 2 + 3 A = **5** · SF1 2 + 5 G (MID) = **7** · Final 2 + 5 G + 3 MOM = **10** → 22 → 50 + 88/8 = **61**
- Striker: M1 2 + 4 G (FWD) + 3 MOM = **9** · SF1 2 + 3 A = **5** · Final 2 + 4 G + 3 A = **9** → 23 → 50 + 92/8 = 61.5 → **62**
- Super Sub: M1 **1** · SF1 **1** · Final **1** → 3 → 50 + 12/8 = 51.5 → **52**
- Bench Sub: M1 – (switched off) · SF1 **1** · Final – → 1, 1 app → **NEW**

**Falcons** (2 apps each → NEW; points still stored):
- Keeper: M1 2 + 2 (5 saves) = **4** · SF2 2 + 1 (3 saves) = **3** → 7
- Left Back: M1 2 − 2 own goal = **0** · SF2 **2** → 2
- Right Back: M1 2 − 3 red = **−1** · SF2 **2** → 1
- Playmaker: **2** · **2** → 4
- Striker: M1 **2** · SF2 2 + 4 G = **6** → 8 (the 11' goal he assisted was deleted at the reopen, so no assist)
- Super Sub: **1** · **1** → 2 (his 11' goal was deleted)
- Bench Sub: **1** · **1** → 2

**Herons** (apps + 5 = 8):
- Keeper: M2 2 + 1 (3 saves) = **3** · SF2 2 + 0 (0 saves) = **2** · Final 2 + 1 (2 saves) = **3** → 8 → 50 + 32/8 = **54**
- Left Back: M2 **2** · SF2 2 + 3 BD = **5** · Final **2** → 9 → 50 + 36/8 = 54.5 → **55**
- Right Back: M2 2 + 3 BD = **5** · SF2 **2** · Final 2 − 1 yellow = **1** → 8 → **54**
- Playmaker: M2 **2** · SF2 2 + 3 A = **5** · Final **2** → 9 → 54.5 → **55**
- Striker: M2 2 + 4 G = **6** · SF2 2 + 4 G + 3 MOM = **9** · Final **2** → 17 → 50 + 68/8 = 58.5 → **59**
- Super Sub: M2 **1** · SF2 1 + 4 G = **5** · Final 1 + 4 G = **5** → 11 → 50 + 44/8 = 55.5 → **56**
- Bench Sub: **1** · **1** · **1** → 3 → 51.5 → **52**

**Wrens** (2 apps, Bench Sub 1 → NEW):
- Keeper: M2 2 + 2 (4 saves) = **4** · SF1 2 + 1 (2 saves) = **3** → 7
- Left Back: M2 2 − 1 yellow = **1** · SF1 2 + 3 BD = **5** → 6
- Right Back: **2** · **2** → 4
- Playmaker: M2 2 + 3 A = **5** · SF1 **2** → 7
- Striker: M2 **2** · SF1 2 + 4 G = **6** → 8
- Super Sub: M2 1 + 4 G + 3 MOM = **8** · SF1 **1** → 9
- Bench Sub: M2 – (switched off) · SF1 **1** → 1

### Standings (group stage only; 3 points a win, 1 a draw)

| Group | Rank | Team | P | W | D | L | GF | GA | GD | Pts |
|---|---|---|---|---|---|---|---|---|---|---|
| A | 1 | Gate Kestrels | 1 | 1 | 0 | 0 | 2 | 0 | +2 | 3 |
| A | 2 | Gate Falcons | 1 | 0 | 0 | 1 | 0 | 2 | −2 | 0 |
| B | **1** | Gate Herons | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 1 |
| B | **1** | Gate Wrens | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 1 |

Group B tie: level on points (1), goal difference (0) and goals scored (1). Head-to-head counts only the points from their match against each other, 1 each, so they're still level. Both are ranked **1**, listed by name, Herons first (`prd.md` R6).

### Leaderboards (whole tournament: group stage and knockouts; equal values share a rank; ties listed by name)

| Goals | Assists | Saves | Clean sheets | MOM | Best Defender |
|---|---|---|---|---|---|
| 1 Heron Striker 2 | 1 Kestrel Striker 2 | 1 Falcon Keeper 8 | 1 Kestrel Keeper 1 | 1 Heron Striker 1 | 1 Kestrel Left Back 2 |
| 1 Heron Super Sub 2 | 2 Heron Playmaker 1 | 2 Kestrel Keeper 6 | 1 Kestrel Left Back 1 | 1 Kestrel Keeper 1 | 2 Heron Left Back 1 |
| 1 Kestrel Playmaker 2 | 2 Kestrel Playmaker 1 | 2 Wren Keeper 6 | | 1 Kestrel Playmaker 1 | 2 Heron Right Back 1 |
| 1 Kestrel Striker 2 | 2 Wren Playmaker 1 | 4 Heron Keeper 5 | | 1 Kestrel Striker 1 | 2 Wren Left Back 1 |
| 5 Falcon Striker 1 | | | | 1 Wren Super Sub 1 | |
| 5 Wren Striker 1 | | | | | |
| 5 Wren Super Sub 1 | | | | | |

### After the reopen (Line 3: M1's 4' goal → Kestrel Super Sub), before it's changed back

Only these two players change; everyone else, the standings and the other boards stay as above.

| Player | Apps | G | A | Points | Rating | Card |
|---|---|---|---|---|---|---|
| Kestrel Striker | 3 | **1** | 2 | 23 − 4 = **19** | 50 + 76/8 = 59.5 → **60** | APP 3 · GLS 1 · AST 2 · G+A 3 · MOM 1 · WIN 3 |
| Kestrel Super Sub | 3 | **1** | 0 | 3 + 4 = **7** | 50 + 28/8 = 53.5 → **54** | APP 3 · GLS 1 · AST 0 · G+A 1 · MOM 0 · WIN 3 |

Goals leaderboard: 1 Heron Striker 2 · 1 Heron Super Sub 2 · 1 Kestrel Playmaker 2 · 4 Falcon Striker 1 · 4 Kestrel Striker 1 · 4 Kestrel Super Sub 1 · 4 Wren Striker 1 · 4 Wren Super Sub 1.

---

## Known issues to watch (found while preparing; not fixed here)

1. **The card image URLs don't carry the card version.** `/api/card/{id}/story.png` and `og.png` answer with `Cache-Control: public, max-age=300`. The server always reads the current `card_version` and the old files are deleted, but a **browser** that fetched the image in the last 5 minutes may hand out the old one again (Line 3, the same-browser check).
2. **Link previews are cached by URL** (`og:image` is `/api/card/{id}/og.png` with no version), so WhatsApp and Facebook keep showing the old card for a link previewed before a change (Line 7).

Both need a spec decision first (for example a version in the image URL, and `no-cache` for the share fetch), then a code change in a later step.

## Gate 4 lines, and where the run covers them

| plan.md Gate 4 line | Covered by |
|---|---|
| Every player's goals, assists, clean sheets, saves, wins and rating match a hand calculation | Line 1 + the hand sheet (rehearsed: `gate-4.spec.ts` checks all 28 players in the database and seven cards) |
| Standings (incl. a tie) and leaderboards match the hand sheet | Line 2 (Group B is the tie) |
| Reopen a match, change a goal scorer → stats, standings, ratings and the cached card all update; the old card image is never served again | Line 3 (standings checked unchanged: a scorer change keeps the score) + Known issue 1 |
| Penalty shootout goals don't count as goals; WIN counts the shootout winner | Line 4 (SF1; Kestrel Bench Sub) |
| Card render passes the visual snapshot test; long names, NEW, no photo and free agent all look right | Line 5 (`pnpm test:visual`; the Gate 4 free agents; Falcon Keeper) |
| Share to Instagram/Facebook story works on Android Chrome and iPhone Safari; desktop downloads the PNG | Line 6 |
| A shared profile link shows the card preview in WhatsApp and Facebook | Line 7 + Known issue 2 |
| First share renders in under ~8 s; repeat shares are instant | Line 3 steps 7–8 |

## Afterwards

1. Write the result into `plan.md` "Gate 4" (date, devices, anything found), like Gate 3.
2. Run `supabase/snippets/gate-4-cleanup.sql` in the SQL editor (last result: 0). The Gate 3 tournament stays until `gate-3-cleanup.sql` is run (`plan.md` "Still open after Gate 3").
3. Storage → `generated-cards`: delete the folders of the Gate players whose cards were shared or previewed (`6a7e3000-…` and `6a7e4000-…`). SQL can't reach Storage, so neither cleanup snippet does this.
