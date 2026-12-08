# Design — Legacy

> App name: **Legacy** (wordmark **LEGACY**), decided 2026-11-30. Internal identifiers stay `bbhsaaft`.
> Companion to `prd.md`, `appflow.md`, `schema.md`, `teckstack.md`. Screen names and routes match `appflow.md`.
> Stack: Next.js (App Router) + Tailwind CSS 4 + shadcn/ui + Motion. **English only.**
> **Locked card:** `card-mock.html` is the reference. **The mock wins for card CSS** (sizes, positions, gradients); **this file wins for card behaviour** (states, photo modes, motion, data). More card references may be added later.
> **Brand assets:** `../assets/brand/` (crest PNG now; SVGs, bird mark and football icons to come).

---

## 1. Design direction

**Clean sports app everywhere, game-style only on the player card.**

- App pages (fixtures, tables, profiles, admin) are clean, data-first and quick to scan, like FotMob or OneFootball.
- The **player card** is the one place that goes full game style: a cut-corner glass frame, sparkles, diagonal stripes, a cut-out player.
- **Dark by default**, with a light mode. Dark navy makes the card and live scores stand out.
- **Brand comes from the school**: navy + sky blue from the alumni crest, royal blue from the school seal; the crest, bird and laurels as motifs.

**Personality:** proud, community, a bit of matchday energy. Not corporate, not childish.

---

## 2. Brand assets

| Asset | Source | Use |
|---|---|---|
| **Alumni crest** (shield, book, bird, laurels, "EST 1961") | Alumni Association logo | Card bottom-right, login screen, footer, admin header, app icon base |
| **School seal** (round, globe + bird) | Blue Bird High School logo | About page and footer only. Too detailed for small sizes |
| **Bird mark** | The flying bird from the crest | Top nav logo, loading spinner, empty states |
| **Laurel** | The crest's laurel branches | Batch medal on the card, award badges (MOM, Best Defender, tournament awards) |

Rules:
- For now we use the **PNG** crest (`assets/brand/crest.png`, 309×360, extracted from `card-mock.html`), with its white background removed (outer area transparent, inner white band kept). Swap in **SVG** versions when the alumni association provides them. The **bird mark** is cut from the crest for now (`assets/brand/bird.png`, 107×89; sharp up to ~64 px tall), until the SVG arrives.
- Leave clear space around a logo of at least the height of the bird's wing.
- Never stretch, recolour or place a logo on a busy photo.
- **Wordmark**: "LEGACY" in the display font, uppercase, letter-spacing `0.04em`.

---

## 3. Colour

### 3.1 Brand palette (taken from the logos)
| Token | Hex | From |
|---|---|---|
| `navy-950` | `#070E22` | app background (darker than the crest navy) |
| `navy-900` | `#0C183C` | **crest navy** |
| `navy-800` | `#13224D` | raised surfaces |
| `navy-700` | `#1D2F63` | borders, hover |
| `navy-600` | `#2A3F7A` | strong borders, pressed |
| `royal-500` | `#2460A8` | **school seal blue** |
| `royal-400` | `#3A78C2` | hover on royal |
| `sky-500` | `#0BA8E4` | **bird blue**, the main accent |
| `sky-400` | `#3DBDF0` | hover on sky |
| `sky-200` | `#A8DFF7` | soft highlights |
| `ice-50` | `#EEF6FC` | light-mode background |
| `white` | `#FFFFFF` | |

### 3.2 Semantic tokens
| Token | Dark mode | Light mode | Used for |
|---|---|---|---|
| `--background` | `navy-950` | `ice-50` | page |
| `--surface` | `navy-900` | `#FFFFFF` | cards, sheets, table rows |
| `--surface-raised` | `navy-800` | `#FFFFFF` + shadow | popovers, dialogs, sticky headers |
| `--border` | `navy-700` | `#D5E2EF` | dividers, inputs |
| `--text` | `#F3F7FC` | `navy-900` | main text |
| `--text-muted` | `#A3B1CC` | `#4A5B7C` | labels, meta |
| `--text-subtle` | `#6E7FA3` | `#7A89A6` | large text and icons only |
| `--primary` | `sky-500` | `royal-500` | primary buttons, active tab, links |
| `--primary-foreground` | `navy-900` | `#FFFFFF` | text on primary |
| `--accent` | `royal-500` | `sky-500` | secondary highlights, chips |
| `--ring` | `sky-400` | `royal-400` | focus ring |

> **Contrast rule:** white text on sky blue fails contrast (≈2.7:1). In dark mode, **sky buttons get navy text** (≈6.3:1). In light mode, primary switches to **royal blue with white text** (≈6.5:1), and links use royal blue, never sky.

### 3.3 Status colours
| Token | Dark | Light | Use |
|---|---|---|---|
| `--live` | `#F04438` | `#D92D20` | LIVE badge, pulsing dot |
| `--win` | `#22C55E` | `#15803D` | W in form guide |
| `--draw` | `#A3B1CC` | `#6B7A99` | D |
| `--loss` | `#F97066` | `#B42318` | L, destructive buttons |
| `--yellow-card` | `#FACC15` | `#CA8A04` | card icon |
| `--red-card` | `#EF4444` | `#DC2626` | card icon |
| `--warning` | `#F79009` | `#B54708` | pending, warnings, "Pending sync" |
| `--success` | `#22C55E` | `#15803D` | saved, approved |

### 3.4 Team colours
Each team sets its **own colour** at registration (`teams.primary_color`, any hex, picked from its jersey or logo). The app uses it for:
- scoreboard and match-card accents (a 3 px bar beside the team name)
- the two columns of the admin match console
- the team page header accent
- the logo fallback (short name on a shield in the team colour)

**Readable text on a team colour** is worked out automatically: white if white has contrast ≥ 4.5:1 on the colour, otherwise `navy-900`.
**Dark team colours on navy:** if the colour's contrast against `navy-900` is < 3:1, add a 1 px `rgba(255,255,255,.35)` outline wherever it's drawn as a shape.
The **player card does not use team colours**. It's one fixed design for everyone (section 8).

---

## 4. Typography

### 4.1 Fonts (English only)
| Role | Font | Weights | Load via |
|---|---|---|---|
| **Display / numbers** (headlines, scores, ratings, jersey numbers, stats, the whole card) | **Barlow Condensed** | 600, 700, 800 (+ italics for the card) | `next/font/google` |
| **Body / UI** | **Inter** | 400, 500, 600 | `next/font/google` |

```css
--font-display: "Barlow Condensed", system-ui, sans-serif;
--font-body: "Inter", system-ui, sans-serif;
```
- Numbers always use `font-variant-numeric: tabular-nums` so scores and tables line up.
- The card server render loads the same font files, so screen and PNG match exactly.

### 4.2 Type scale (mobile → desktop)
| Token | Font | Size / line | Weight | Use |
|---|---|---|---|---|
| `display-xl` | display | 56/56 → 72/72 | 800 | big score |
| `display-lg` | display | 40/44 → 48/52 | 700 | page hero (tournament name) |
| `display-md` | display | 28/32 → 32/36 | 700 | section titles, scoreboard score |
| `title` | body | 18/26 | 600 | card titles, dialog titles |
| `body` | body | 15/22 → 16/24 | 400 | default |
| `body-strong` | body | 15/22 | 600 | names in lists |
| `label` | body | 13/18 | 500 | form labels, meta, table headers (uppercase + `0.04em` tracking) |
| `caption` | body | 12/16 | 400 | timestamps, footnotes |
| `stat` | display | 24/24 | 700 | stat tiles in the app (not the card) |

---

## 5. Layout, spacing, shape

| Item | Value |
|---|---|
| Spacing scale | 4-px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 |
| Page padding | 16 mobile · 24 tablet · 32 desktop |
| Max content width | 1120 px (tables and brackets can go full width) |
| Breakpoints | `sm 640` · `md 768` · `lg 1024` · `xl 1280` (Tailwind defaults) |
| Radius | `sm 6` (chips, inputs) · `md 10` (buttons) · `lg 14` (cards, sheets) · `full` (avatars, badges) |
| Elevation (dark) | no shadows: separate layers with surface colour + 1 px border |
| Elevation (light) | `0 1px 2px rgba(12,24,60,.06), 0 4px 12px rgba(12,24,60,.06)` |
| Touch targets | ≥ 44 px everywhere · **≥ 56 px in the admin match console** |
| Mobile nav height | 64 px bottom bar + safe-area inset |

**Grid:** single column on mobile. On `lg`+: profile and team pages become two columns (main 2/3, side 1/3), and the tournament page keeps tabs at the top.

---

## 6. Icons and imagery

- **UI icons:** `lucide-react`, 20 px in UI and 24 px in nav, stroke 1.75.
- **Football icons** (custom SVG, same 1.75 stroke style, in `components/brand/icons`): ball (goal), boot (assist), ball-plus (G+A), glove (save), shield (clean sheet), award ribbon (Best Defender), star (MOM), trophy (win), shirt (appearance), yellow/red card rectangles, whistle (full time), laurel (awards).
- **Player photos in the app:** circle avatars use the **original** photo, cropped square. Fallback: initials on a `navy-700` circle.
- **Player photo on the card:** the cut-out (or original) positioned by `card_crop` (section 8.5).
- **Team logos:** shown in a circle (card) or rounded square (app). Fallback: short name (3–4 letters, e.g. "BFC") on a shield in the team colour.
- **Jersey photos:** shown on the team page header and the team register/manage screens, never on the card.
- No stock photos.

---

## 7. Motion

Library: **Motion** (`teckstack.md` 3.4). GSAP only for a future landing-page sequence.

| Token | Value | Use |
|---|---|---|
| `duration-fast` | 120 ms | hover, press |
| `duration-base` | 200 ms | tabs, sheets, toasts |
| `duration-slow` | 400 ms | page transitions, card flip |
| `ease-standard` | `cubic-bezier(.2,.8,.2,1)` | most things |
| `ease-emphasis` | `cubic-bezier(.3,1.3,.5,1)` | card reveal (slight overshoot) |

**Signature moments:**
1. **Card reveal**: after onboarding and after a photo change, the card rises, scales 0.9 → 1, the sparkles fade in one by one, and a light sweep crosses the frame once (~900 ms).
2. **Card flip**: tap the card to flip to the back (full stat list). 3D Y-axis rotation, 400 ms.
3. **Card tilt**: desktop hover, max 6° 3D tilt; the frame highlight follows the cursor.
4. **Sparkle twinkle**: the card's glints scale 0.8 ↔ 1 and fade 70% ↔ 100%, each on its own 2–3 s loop, out of sync.
5. **Live dot**: red dot pulses every 1.6 s on LIVE badges.
6. **Score bump**: when a live score changes, the number scales 1 → 1.25 → 1 and the row flashes sky for 600 ms.
7. **Tab underline** slides between tabs.

Everything respects `prefers-reduced-motion`: no tilt, no twinkle, flip becomes a cross-fade.

---

## 8. The player card (LOCKED)

**Reference:** `card-mock.html` (static mock at base size; port it into the `PlayerCard` component rather than redrawing). Where the mock and this section differ on CSS, **the mock wins**, with one exception, decided 2026-11-30: **the team plate's bottom line**. The mock's CSS defines a `.tmline` gradient under the plate that its HTML never places; the card draws it, and drops the plate's own 2 px `#cfe6f6` bottom border that would cover it (8.4). The mock's photo uses the `original` mask only because its placeholder is a drawing; the default mode is still `cutout` (8.5). **One design for every player**: no tiers, and no team colours except the no-logo fallback shield (8.8).

### 8.1 Coordinate system
- Base size **600 × 944** px (ratio ≈ 0.636). Everything below is in base pixels; the component scales the whole card with a single `transform: scale()` (or by setting a `--card-scale` variable), so positions never drift.
- Layers, back to front: **frame → body (stripes) → photo → gloss → header → stats → footer → sparkles**.

### 8.2 Shape and frame
**Outline** (clip-path polygon, clockwise from top-left):
`(62,0) (538,0) (600,56) (600,880) (430,936) (300,944) (170,936) (0,880) (0,56)`
Cut top corners; the bottom slopes gently to a centre point.

Each frame layer is the same polygon, inset by *d* (x moves toward the centre, y moves toward the vertical middle):
| Layer | Inset *d* | Fill |
|---|---|---|
| Outer chrome | 0 | icy chrome: `linear-gradient(150deg,#fff,#9fc3de 12%,#e8f3fb 22%,#4d6f96 34%,#dcecf8 46%,#fff 52%,#6f93b8 64%,#eaf5fc 76%,#5b7fa6 88%,#fff)` + thin white diagonal streaks (`repeating-linear-gradient(125deg, transparent 0 38px, rgba(255,255,255,.75) 38px 41px, transparent 41px 95px)`) |
| Dark groove | 10 | `linear-gradient(150deg,#0C183C,#1D2F63 40%,#0C183C 60%,#2A3F7A)` |
| Inner bevel | 16 | `linear-gradient(150deg,#fff,#A8DFF7 30%,#fff 55%,#7fa6c8 80%,#fff)` |
| Body | 20 | see 8.3 |

**Card shadow:** `drop-shadow(0 0 24px rgba(168,223,247,.28)) drop-shadow(0 24px 40px rgba(0,0,0,.7))` on the card wrapper.

**Sparkles:** 7 four-point stars (white, `drop-shadow(0 0 6px #fff) drop-shadow(0 0 16px rgba(168,223,247,.95))`), on the frame at roughly: top-left corner, left side ~27% down, top centre, top-right corner, right side ~64% down, bottom-left corner, bottom-right. Sizes 25–54 px.

### 8.3 Body
- Base: `linear-gradient(160deg,#13224D,#0C183C 45%,#070E22)`.
- **Diagonal stripes:** `repeating-linear-gradient(135deg, transparent 0 70px, rgba(168,223,247,.07) 70px 140px)`.
- **Gloss bands** (above the photo): `linear-gradient(135deg, transparent 58%, rgba(255,255,255,.07) 58% 66%, transparent 66%)`, `linear-gradient(135deg, transparent 20%, rgba(255,255,255,.04) 20% 26%, transparent 26%)`.

### 8.4 Header
| Element | Position (base px) | Style |
|---|---|---|
| **Team logo ring** | left 34, top 40, 118 × 118 circle | 4 px chrome ring `linear-gradient(150deg,#fff,#7fa6c8 40%,#eaf5fc 65%,#4d6f96)`; inside `radial-gradient(circle at 40% 35%,#1D2F63,#0C183C 70%)`; logo fitted at ~70% of the circle; shadow `0 6px 16px rgba(0,0,0,.6)` |
| **Player name** | left 168, top 52 | Barlow Condensed 700 italic **32 px**, white, one line |
| Name underline | left 150, top 94, 270 × 2 | `linear-gradient(90deg, rgba(255,255,255,.2), #fff 30%, rgba(255,255,255,.15))` |
| **Team plate** | left 152, top 100, 262 × 32 | right end cut at 92% (`clip-path: polygon(0 0,100% 0,92% 100%,0 100%)`); fill `linear-gradient(90deg, rgba(29,47,99,.95), rgba(29,47,99,.55))`; **no bottom border** (the mock's 2 px `#cfe6f6` border is dropped); text 600 italic **20 px** `#DCE6F2`, 16 px left padding |
| **Plate line** (`.tmline`) | left 152, top 130, 262 × 2 | `linear-gradient(90deg, #fff, #a8dff7 70%, transparent)`, drawn over the plate's bottom edge and fading out past its cut |
| **Position + rating** | right 42, top 44, baseline-aligned, gap 12 | position 700 italic **30 px** `#DCE6F2` · rating 800 italic **76 px** white, `text-shadow 0 2px 10px rgba(0,0,0,.6)` |

### 8.5 Player photo
- **Photo box:** left 14, top 40, 572 × 650 (sits under the header and runs behind the stats panel).
- **Head zone** (what auto-fit aims for): centre x = 300; top of head at y ≈ 165; head (crown to chin) ≈ 190 px tall; shoulders reach the stats line at y ≈ 626.
- `card_crop` (`schema.md`) stores `x`, `y`, `zoom` as fractions of the source image, so the same crop fits any render size.
- **`card_crop` meaning** (decided in step 1.7): `zoom` (1–3) is the scale on top of "the photo fills the photo box"; `x` and `y` (0–1) are where the photo is anchored, as fractions (0 = left/top edge of the photo at the left/top of the box, 1 = right/bottom edge at the right/bottom). The card draws it as `object-fit: cover; object-position: x·100% y·100%; transform: scale(zoom); transform-origin: x·100% y·100%`, clipped to the photo box. No image size is needed at render time, and the same numbers fit the original and the cut-out (same shape). From a crop window of the photo with left edge `L` and width `W` (fractions of the photo): `zoom = W₀ / W`, where `W₀` is the visible width at zoom 1 (this is `react-easy-crop`'s own zoom value), and `x = L / (1 − W)` (0.5 when `W = 1`); the same for `y` with top and height.
- **No crop yet** (`card_crop` null): the photo fills the photo box, centred (`object-fit: cover; object-position: center`), like the mock — the same as `{ x: 0.5, y: 0.5, zoom: 1 }`.
- **Mode `cutout`** (default): the transparent PNG sits straight on the striped body. Only the bottom fades: `mask-image: linear-gradient(180deg, #000 78%, transparent 96%)`.
- **Mode `original`** ("Keep original background"): the full photo, with all four edges faded into the body:
  `mask-image: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent), linear-gradient(180deg, transparent, #000 16%, #000 78%, transparent 96%)` with `mask-composite: intersect`.
- The mock shows the `original` mask; `cutout` is described above (a visual reference for both may be added later).

### 8.6 Stats panel
- **Box:** left 30, right 30, top 626, height 160. Top line 1.5 px `rgba(220,236,248,.6)`, bottom line 1.5 px `rgba(220,236,248,.35)`, fill `linear-gradient(180deg, rgba(7,14,34,.55), rgba(7,14,34,.75))`. No rounded corners.
- **Two columns, three rows each**, with a 2 px divider `linear-gradient(180deg, transparent, rgba(220,236,248,.65), transparent)`.
- **Row:** `grid-template-columns: 32px 1fr auto; gap: 18px; padding: 0 34px 0 36px`.
  - icon 28 px, colour `#E9EEF6`, stroke 1.9
  - label Barlow Condensed 700 italic **31 px** `#B9C6DA`
  - value Barlow Condensed 800 italic **40 px** white, right-aligned
- **Stats by position** (left column top→bottom, then right column):

| Position | Left column | Right column |
|---|---|---|
| GK | APP · CS · SAV | MOM · WIN · BDF |
| DEF | APP · CS · BDF | GLS · WIN · MOM |
| MID | APP · AST · GLS | G+A · MOM · WIN |
| FWD | APP · GLS · AST | G+A · MOM · WIN |

Icons: APP shirt · GLS ball · AST boot · G+A ball-plus · CS shield · SAV glove · MOM star · BDF award ribbon · WIN trophy.

### 8.7 Footer
| Element | Position | Style |
|---|---|---|
| **Batch medal** | left 44, top 774, 104 × 104, fully inside the body | chrome ring `linear-gradient(#fff, #8fb6d6 35%, #e9f4fb 60%, #4d6f96)`; inner disc `radial-gradient(#1D2F63, #070E22)`; **laurel** of 14 leaves (7 each side, from the bottom up) in `linear-gradient(#A8DFF7, #0BA8E4)`; batch as two digits ("19") 800 italic 34 px white; "Batch" 700 italic 14 px `#A8DFF7`; small sky star at the bottom; shadow `0 4px 10px rgba(0,0,0,.6)` |
| **Alumni crest** | right 56, top 786, height 84 | the crest PNG with its outer background removed |
| Centre | empty | nothing between the medal and the crest |

### 8.8 States
| Situation | What the card shows |
|---|---|
| Fewer than 3 appearances | **"NEW"** in place of the rating (800 italic 52 px) |
| No photo | a navy-700 head-and-shoulders silhouette in the head zone |
| No team (free agent) | logo ring shows the bird mark; team plate reads **"Free agent"** |
| Team has no logo | short name on a shield in the team colour inside the ring (the mock's shield: white 3 px outline; text white or `navy-900` by the 3.4 rule). Team with no colour either: the shield uses `royal-500` `#2460A8` |
| Team has no logo and no short name | (shouldn't happen: the short name is required, `schema.md` `teams`; kept as a safety net) the shield shows **initials from the team name**: the first letter of each word, at most 3 ("Green Valley Rovers" → "GVR"); a one-word name uses its first 3 letters ("Phoenix" → "PHO"). Shared helper `teamInitials()` in `lib/utilities/team-initials.ts`, also for `TeamBadge` and scoreboards |
| No stats yet (Phase 1 placeholder) | all six values show **0**, and the rating shows "NEW" |
| Long name | shrink from 32 → 24 px; still too long → first + last name; then ellipsis. Width limit: 300 px (must not reach the rating) |
| Long team name | shrink 20 → 16 px, then ellipsis where the plate's cut starts (≈ 225 px of text) |
| No batch | medal shows "—" |
| Back of card (flip) | same frame and body; full career stats in two columns, previous teams as small logos, "Member since" year |

**Back of the card (decided 2026-12-07, step 4.4; no mock, so it follows the front's styles):** the same frame, body, gloss and sparkles; no photo. Top: the player name as on the front (8.4 name and underline), with **CAREER** in the plate's place. Middle: the 10 `prd.md` P2 stats plus **WIN** in two columns of the front's stat rows (8.6: icon, label, value), on the stats panel's fill and lines, labels as short codes (APP, STA, GLS, AST, CS, SAV, MOM, BDF, YC, RC, WIN). Below: **Previous teams** as up to 5 small logo rings (the 8.4 ring at 64 px, same fallbacks), "None yet" when there are none. Footer: the batch medal (8.7) and the crest where they sit on the front, with "MEMBER SINCE" and the year centred between them (the front leaves that space empty).

### 8.9 Sizes and exports
| Context | Size | Notes |
|---|---|---|
| Profile card view | `min(360px, 100%)` wide on mobile (328 px on a 360 px screen after page padding), 420 px (desktop) | reveal, flip, tilt, twinkle |
| Mini card | 120 px wide | squads (desktop), leaderboard top 3, search results |
| **Story PNG** | 1080 × 1920 canvas | background: `radial-gradient(circle at 50% 45%, #13224D, #070E22 70%)` + the card's stripe pattern at 50% strength + a soft sky glow behind the card. Card **860 px wide**, centred horizontally, its centre at y ≈ 900 (stories put UI at the top and bottom). **No other text.** |
| **Link preview** | 1200 × 630 | same background; card 560 px tall on the left (x 80), crest + "LEGACY" wordmark image on the right |

**Built in step 4.5 (decided 2026-12-07):** the link preview is a Chromium screenshot too (`/card-render/[personId]?format=og`): the story background, the static card 560 px tall with its left edge at x 80, and on the right the crest (200 px tall) over the **LEGACY** wordmark (display font, 88 px, letter-spacing 0.04em) and the line "Alumni football ID" in `#A8DFF7`. **`ShareCardButton`** sits under the card in Card view on every profile: "Share to story" (share icon); while the image loads it reads **"Making your card…"** and is disabled; with Web Share and file support it opens the share sheet with the PNG, otherwise it downloads `legacy-{first-name}-card.png`; a failure shows "Couldn't make the card. Try again." with **Retry**; cancelling the share sheet is not an error.

**Rendering** (`teckstack.md` section 7): one `PlayerCard` React component. The story PNG is a Playwright screenshot of `/card-render/[personId]`, cached in `generated-cards` by `card_version`. Fonts, crest and icons are loaded from local files on that page, never from a CDN. Wait for `document.fonts.ready` and image `decode()` before the screenshot.

---

## 9. Card photo step (onboarding, edit profile, add unclaimed player)

Full-screen sheet (mobile) / dialog (desktop). Flow in `appflow.md` 2a.

1. **Pick**: two big buttons, **Take photo** and **Choose from gallery**. Tip below: *"Face the camera, shoulders in view, good light."*
2. **Working**: the card preview with a shimmer over the photo area and the status text *"Finding you…"* → *"Removing background…"* (≈1–2 s on a mid-range phone).
3. **Preview**: the **real card** (with the player's name, team and stats) at 320 px wide.
   - Drag to move, pinch or use the zoom slider (1×–3×). A faint head-zone outline shows while dragging.
   - Toggle: **Keep original background** (switches mode `cutout` ↔ `original`).
   - Several faces found: small face thumbnails above the card, left to right as people stand in the photo, the largest face picked first; tap to switch (the crop re-fits and the cut-out is remade around that person). Faces are searched in the whole photo first; the card shows as soon as that and the background removal are done. Unless it's a close-up (a face taller than 30% of the photo), the photo is then searched **in the background** in overlapping square tiles (50%, 30% and 20% of the photo's short side, 40% overlap), because the face model sees its input at 128 px and misses small faces such as people in the back of a group. A tile hit counts only if it scores ≥ 0.7, its key points look like a face (eyes level, nose below the eyes, mouth below the nose), it doesn't sit on a bigger person's shoulders or chest, and the detector finds it again (score ≥ 0.6) on a close crop around it. Faces under a fifth of the biggest face's height are dropped; duplicates are merged. Faces found in the background add thumbnails a moment later without changing the chosen face or crop; Save works while it runs. If the quick search found no face and the player hasn't moved the photo yet, the first face found in the background is fitted (and the cut-out remade around it) as if it had been found at once.
   - **Cut-out edge:** the selfie model's mask is 256 px, so the area around the chosen face gets a second, sharper pass blended over the first; the mask is then snapped to the photo's own edges with a guided filter (brightness as the guide), tightened (confidence 0.6 → 0.9 becomes transparent → opaque) and feathered 2 px, so little background is left around the person.
   - Warnings as an amber inline note: *"Small photo, your card may look blurry."* / *"We couldn't find a face, position it yourself."*
   - **Photo tools didn't load** (old phone, blocked network): no face finding or background removal; the photo starts centred in mode `original` with no cut-out, and the note reads *"We couldn't remove the background on this phone. Position your photo yourself."* The background toggle is hidden.
   - **Wrong file type** (only JPEG, PNG and WebP are accepted; iPhone Safari converts HEIC to JPEG by itself): *"Use a JPG or PNG photo."*
4. **Save** (primary) · **Choose another photo** (secondary). In onboarding also **Skip for now** (the card then shows the silhouette).

**Editing on the real card:** the card shows the photo exactly as it will be saved. An invisible `react-easy-crop` layer over the photo box takes the drag, pinch and slider input (aspect 572:650, `objectFit: cover`, zoom 1–3) and its result is turned into `card_crop` (8.5) on every change.
**Auto-fit:** the face box's height × 1.6 is taken as the head (crown to chin); the crop puts the head centred on card x 300, crown at y ≈ 165, ≈ 190 px tall, with zoom kept within 1–3 (a face too big at zoom 1 stays bigger). No face → centred at zoom 1.

---

## 10. Components

Built on **shadcn/ui** primitives (Button, Card, Tabs, Dialog, Sheet, DropdownMenu, Command, Input, Select, Switch, RadioGroup, Slider, Sonner, Table, Avatar, Badge, Skeleton, Tooltip). Custom components live in the feature folders listed in `teckstack.md` 3.6.

### 10.1 Shell and navigation
| Component | Notes |
|---|---|
| `AppShell` | top nav (desktop) or bottom tab bar (mobile) + content |
| `TopNav` | bird mark + wordmark · Home, Tournaments, Teams, Players · search · avatar menu |
| `BottomNav` | Home · Tournaments · Teams · Players · Me. Active tab in `--primary` with a 2 px top bar. Badge dot on Me for invites |
| `PageHeader` | title, optional subtitle, actions; hero variant with the card's stripe pattern at 50% |
| `ThemeToggle` | system / dark / light |
| `BlockedScreen` | full-page message for blocked accounts (appflow 13c), crest + text + one action. Five states, one per reason: `no_email` (action: Continue with Google), `blocklisted`, admin block, `duplicate_email`, missing account row (action: Back to home). The user is already signed out when it shows |

### 10.2 Identity bits
| Component | Notes |
|---|---|
| `PlayerAvatar` | sizes 24/32/40/56/96; original photo or initials; optional jersey-number badge |
| `TeamBadge` | logo or short-name shield in the team colour; sizes 20/28/40/64 |
| `TeamColorBar` | 3 px vertical bar in the team colour (with outline rule from 3.4) |
| `PositionChip` | GK / DEF / MID / FWD: GK amber, DEF sky, MID royal, FWD red-orange, each on a navy tint |
| `BatchTag` | `B'19` style, outlined (app pages; the card uses the medal) |
| `ClaimedBadge` | small check for claimed profiles; "Unclaimed" muted text otherwise |

### 10.3 Player card
| Component | Notes |
|---|---|
| `PlayerCard` | the locked card (section 8). Props: `name, teamName, teamLogoUrl, teamShortName, teamColor, position, rating \| null, batchYear, photo { url, mode, crop } \| null, stats[6] \| null, width`. `stats` are the six values in the order of the 8.6 table for that position (labels and icons come from `position`); `null` shows the placeholder (8.8). `width` is the rendered width in px (default 360); the card scales its 600 × 944 base by `--card-scale = width / 600`. Pure and presentational: no data fetching. `variant: 'interactive' \| 'static'` (static for the render page) arrives in 4.4 with the motion |
| `PlayerCardBack` | flip side (8.8 "Back of the card"); props: `name, batchYear, career (P2 totals + wins) \| null, previousTeams[] (name, shortName, logoUrl, color; at most 5), memberSince` |
| `CardPhotoStep` | section 9; wraps MediaPipe + `react-easy-crop` |
| `ShareCardButton` | fetches `/api/card/[id]/story.png` → Web Share API with file → download fallback; loading state "Making your card…" |

### 10.4 Stats and data
| Component | Notes |
|---|---|
| `StatTile` | icon + big value + label; grids of 2 (mobile) or 4 (desktop) |
| `StatGrid` | the career stats block |
| `FormGuide` | last 5 results as W/D/L pills |
| `StandingsTable` | sticky team column; `# · Team · P · W · D · L · GD · Pts` (GF/GA hidden on mobile); team colour bar beside each name |
| `Bracket` | custom SVG/CSS; horizontal scroll on mobile, rounds as columns, connectors in `--border`, winner path in `--primary` |
| `LeaderboardList` | rank, avatar, name, team badge, value; top 3 as mini cards on desktop. Step 4.3: the top 3 are larger podium tiles from `lg` (rank, avatar 56, name, team, value) until the card is live; mini cards replace them in 4.4 (decided 2026-12-07). One list either way |
| `EmptyState` | bird mark + one line + one action |

Built in step 4.3 (decided 2026-12-07):
- **`StandingsTable`**: rank and team columns stick while the numbers scroll; short names on phones, full names from `sm`; GD signed (+2); Pts in display type. Shared ranks shown as given (1, 1). Under each league stage, a muted line explains the tournament's tiebreaker order (`lib/utilities/standings.ts`).
- **`Bracket`**: boxes of 188 × 80 px (status line, then home and away rows with badge, name and score, penalties in brackets); the winner bold, the loser muted. Each match sits next to the match its winner goes to (`lib/utilities/bracket.ts`); rounds are columns by `round_no` (missing: one after its latest feeder), titled by their shared label ("Semi-final 1/2" → "Semi-final") or "Round n". An empty slot reads "Winner of Semi-final 1" (from the link) or "TBD". Links are 1.5 px `--border`, 2 px `--primary` once the feeding match has a winner. The bracket scrolls sideways inside its own region; screen readers get each round as a headed list of match links.
- Each tab has its own skeleton (`StandingsTableSkeleton`, `BracketSkeleton`, `LeaderboardSkeleton`).

### 10.5 Matches
| Component | Notes |
|---|---|
| `MatchCard` | row: time or status · team colour bar + badge + name · score · name + badge + bar. States: **scheduled**, **live** (LIVE dot + minute, score in `--primary`), **finished** (FT, winner bold), **cancelled** (struck through) |
| `LiveBadge` | red pill + pulsing dot + "LIVE" |
| `Scoreboard` | match page hero: big badges with team colour glow, `display-xl` score, status, penalties line |
| `EventTimeline` | centre line; home events left, away right; icon + minute + player (+ assist) |
| `LineupList` | two columns; starters, then "Subs" divider; jersey number, name, position, event icons |
| `AwardRow` | laurel icon + MOM / Best Defender + player |

### 10.6 Forms, flows, moderation
| Component | Notes |
|---|---|
| `PersonSearch` | shadcn Command; avatar, name, batch, team, claimed state; deleted profiles never shown |
| `ImageUpload` | for team logo and jersey: pick → square crop → preview → upload with progress. Submitting the form while a crop is still open **uses the square on screen** (as if "Use this square" was tapped), so a picked picture is never dropped (step 2.9). Also the **tournament logo** (square) and **banner** (16:9 crop, 1600×900; step 3.3) |
| `TeamColorPicker` | hex input + swatch + **eyedropper** over the uploaded logo/jersey preview; shows the computed text colour on a sample chip |
| `ConfirmDialog` | destructive actions use a `--loss` button and need typed confirmation for delete |
| `ApprovalItem` | admin queue row: what, who, side-by-side compare (claims), Approve / Reject |
| `ReportProfileDialog` | RadioGroup (Fake or pretending to be someone · Inappropriate photo · Other) + optional note (500 chars, with a counter) + **Send report**; ends on "Thanks, an admin will review this." with **Done**. Opened from the ⋯ menu on someone else's profile (step 5.1) |
| `ModerationActions` | admin: Remove photo · Delete profile + block email · Unlink + block email · Dismiss. Each opens a dialog that lists exactly what will happen and needs a reason. Delete is disabled with a tooltip when the profile has match history. Step 5.1: **Dismiss** shows only where the profile has open reports (the reports drawer); on an admin's profile only Dismiss shows; Remove photo only when there is a photo, Unlink only for a claimed profile |
| `SaveStatus` | `Saving…` · `Saved ✓` · `Pending sync` (amber, count of queued items) · `Failed — Retry` (red); fixed in the console header. Built in step 3.5: Saving… while anything is being sent, then Failed — Retry if anything was refused or got no answer, then Pending sync, else Saved ✓. Tapping Pending sync tries to send now; tapping Failed — Retry sends the failed writes again |

### 10.7 Admin match console
| Component | Notes |
|---|---|
| `JerseySheetInput` | numeric keypad field; each number becomes a row (photo on wider screens + name, green · "Not in the squad · Quick add" amber · "Typed twice" red), under **Starters** (first N) and **Subs** headings (step 3.4: headings instead of a label on every row, so names fit at 360 px). Tap a position chip to change it for the match. Same as last match, Attach sheet photo, Save |
| `EventPad` | two columns in the **team colours** (text colour per 3.4): **Goal**, **Own goal**, **Yellow**, **Red**; ≥ 56 px; **Undo** below. Each column acts on that team's players (Own goal = by a player of that team) |
| `PlayerPicker` | bottom sheet of that team's lineup as big jersey-number tiles |
| `MatchClock` | minute since `started_at` (the first minute is 1), red pill with the live dot; tap for −1 / +1 / Reset, kept on this device only (step 3.4) |
| `FullTimeChecklist` | steps from appflow 8d with done states; **Confirm full time** disabled until the required steps are done. Required: score check, penalties when needed, MOM, Best Defender; the rest start filled in |
| Pending events | queued events show a small clock icon and amber left border until confirmed |

---

## 11. Screen layouts

Mobile first. "Desktop" notes say what changes at `lg`.

### 11.1 Public

**Home `/`**
1. Live tournament banner (hero, stripe pattern).
2. **Live now** (hidden if none) · 3. **Upcoming** (next 5, by day) · 4. **Recent results** · 5. **Top scorers** (top 5).
6. Logged out: a CTA with a mini card, "Create your football ID".
7. **Footer** (decided 2026-12-08, after the Phase 5 production test): a muted, centred block at the end of the page, for everyone: *"Legacy is the Blue Bird High School Alumni Association's football app: tournaments, results, stats and a player card for every alumnus."* and the links **Privacy policy** · **Data deletion**, so visitors can find both without signing in.
Desktop: sections 2–4 on the left; banner, scorers and CTA on the right; the footer spans both columns.

**Tournaments `/tournaments`**: segmented control (Live · Upcoming · Completed) → tiles (name, season, dates, team count, status).

**Tournament `/tournaments/[slug]`**: hero header; sticky scrollable tabs **Overview · Fixtures · Results · Standings · Leaderboards · Teams**. Fixtures and Results grouped by stage → round; Standings = one table per group, then the bracket; Leaderboards = category chips (Goals · Assists · Saves · Clean sheets · MOM · Best Defender); Overview = format, teams grid, tournament awards (laurel style) when completed.

**Match `/matches/[id]`**: `Scoreboard` hero; tabs **Timeline · Lineups · Info**; live score bump.

Built in step 3.6 (decided 2026-12-07):
- **Home**: on phones the live-tournament banner comes first, then Live now, Upcoming (day headings), Recent results, then All tournaments and the visitor CTA (no mini card until the card is live, 4.4); from `lg` the banner, All tournaments and the CTA sit in the right column.
- **`MatchCard`**: short names and 20 px badges on phones, full names from `sm`; penalties as "(4–3 p)" under the score; an optional context line (tournament · round) under the row. **`TabLinks`**: underline tabs as links (`?tab=`), sticky under the top nav, scrolling sideways when they don't fit.
- **Match page**: the `Scoreboard` badge glow is a soft shadow in the team colour; the score bumps in (tw-animate zoom) when it changes, not on load. The timeline (`MatchTimeline`, the public `EventTimeline`) is latest-first like the console, with FULL TIME / KICK-OFF markers; **an own goal sits on the side of the team it counts for**, named after the player who scored it. `LineupList` stacks the two teams on phones (two columns from `sm`) so names fit at 360 px; a sub who didn't come on is dimmed with "Didn't come on". `AwardRow` uses the MOM star and BDF award icons (no laurel asset yet, 14.2). While Realtime is refused a small muted line says the page refreshes every 15 seconds.
- **Tournament page**: hero with the banner (30% over the surface) or the stripe pattern, logo, name, status pill, season and dates.

**Teams `/teams`**: search + grid of tiles (badge, name, colour bar, owner, squad count).

**Team `/teams/[id]`**: header with large badge, name, jersey photo, owner, captain, team colour accent; **Manage** for owner/captain. Squad grouped GK / DEF / MID / FWD (desktop: mini cards grid). Record: W/D/L, `FormGuide`, recent results.

**Players `/players`**: search + filter chips (batch, position, team) → list (avatar, name, team badge, position).

**Player `/players/[id]`**
- Header: avatar 96, name, nickname, `PositionChip`, `BatchTag`.
- Segmented toggle **Profile | Card**. Profile: current team, previous teams (badge chips), `StatGrid`, per-tournament stats (accordion), recent matches. Card: `PlayerCard` large + **Share to story** + "Tap card to flip".
- Own profile overflow: **Edit**, **Change card photo**, **Leave team**. Others (logged in): **Report profile** (step 5.1: a ⋯ icon button, 44 px, at the end of the header, with a menu of one item; "Reported. An admin will review it." disabled while the user has an open report on the profile).
- Desktop: two columns, card always visible on the right.

Built in step 4.2 (decided 2026-12-07; flow in appflow.md 9 and 10):
- **`FormGuide`**: up to 5 square pills, **latest first** (left), each with its letter. W and L are filled `--win` / `--loss` (navy letter in dark mode, white in light, both ≥ 4.5:1); D is a `--draw` outline on a 15% `--draw` tint (neither white nor navy reaches 4.5:1 on light `--draw`). The group's label reads "Form, latest first: Win, Draw, …".
- **`StatGrid`**: `StatTile`s for the `prd.md` P2 stats in its order (appearances, starts, goals, assists, clean sheets, saves, MOM, Best Defender, yellow cards, red cards); 2 columns on phones, 4 from `lg`. Icons from section 6 (shirt, ball, boot, shield, glove, star, award; starts use lucide `CirclePlay`; cards are the yellow/red rectangles).
- **By tournament**: native `<details>` rows (name, season, "N apps · G goals · A assists" in the summary); open, the same stats as a compact list (one column on phones, two from `sm`) and a **Tournament page** link. A name that already contains the season ("Alumni Cup 2026") doesn't repeat it.
- **Recent matches**: rows with the result pill, "v" + opponent badge and name (short name on phones), the score from the player's team's side, a line with tournament · round · date, and what he did as small chips (goals, assists, own goal, cards, clean sheet, saves, MOM, Best Defender; "Started" / "Came on" when nothing else).
- **Team page Record**: `StatTile`s for Tournaments and Played (two per row on phones), then Won, Drawn and Lost (three per row, each with its result pill as the icon; all five in one row from `sm`), the `FormGuide`, then the last 5 `MatchCard`s.

Built in step 5.3 (decided 2026-12-07): **Awards** on the player page, below Teams and above Form, only when he has any: a row per tournament award (award icon, "Best Player", the tournament name and season linking to its page), newest season first.

Built in step 4.4 (decided 2026-12-07; flow in appflow.md 9):
- **Player page**: below `lg`, a segmented **Profile | Card** control under the header (links, `?view=card`; Profile by default). Card view: the interactive card at `min(360px, 100%)` (328 px on a 360 px screen), centred, with "Tap card to flip" under it (Share to story joins in 4.5). From `lg`: two columns, the profile on the left and the card (420 px, sticky) on the right; the control is hidden.
- **Interactive card** (`variant="interactive"`): a button-like figure ("Flip card", Enter or Space) that flips to `PlayerCardBack`; tilt follows the pointer on devices with a fine pointer and hover; the sparkles twinkle; `?reveal=1` plays the reveal once. Mini cards and the render page use `variant="static"` (no motion, no flip).
- **Mini cards (120 px)**: the team page squad grid from `lg` (now with rating and stats) and the leaderboard's top 3 from `lg` (in place of the 4.3 podium tiles), each linking to the player. Home CTA and search results keep their current look.

**Owner `/owners/[id]`**: avatar, name, "Owner of N teams"; a section per team (badge, name, squad avatars); link to his player profile if he plays.

### 11.2 Auth and account
- **Login `/login`**: navy background with stripes, crest centred, wordmark, line "Your alumni football ID", **Continue with Google** (primary), **Continue with Facebook**. Small print: *"We use your email to keep one profile per person."*
- **Blocked / no-email**: `BlockedScreen` with the matching message (appflow 2 and 13c).
- **Onboarding `/onboarding`**: its own header (no app nav): bird mark + wordmark on the left, **Sign out** (outline button) on the right, and a muted line under it, *"Signed in as {email}"* (truncated with … on narrow screens), on every onboarding screen (step 2.9). Step 1 "Has someone already added you?" + `PersonSearch` → **This is me** → claim message. Step 2 form: full name, nickname, batch, position (4 big tiles). Step 3 `CardPhotoStep` (skippable). Finish with the **card reveal**.
- **Me `/me`**: profile form; links to Invites, Claims, My teams, My card, Change card photo; theme toggle; sign out.
- **Invites**, **Claims**: status cards (pending amber, approved green, rejected red + reason, cancelled muted).
- **Create ID with a pending claim**: `ConfirmDialog` (non-destructive style) *"This cancels your claim for {name}."* before saving.

### 11.3 Team management
- **Register `/teams/register`**: name, short name, **logo** (`ImageUpload`), **jersey photo** (`ImageUpload`), **team colour** (`TeamColorPicker` with eyedropper on the two uploads), live preview of a `MatchCard` row and `TeamBadge` in that colour; note "An admin will review this"; submitted state shows **Pending**.
- **Manage `/teams/[id]/manage`**: tabs **Squad · Invites · Claims · Team** (Team tab: owner and admin only, same fields as register). Squad: inline jersey edit, captain crown, row menu (Make captain (owner), Change position, Remove, Add card photo for unclaimed players). Buttons **Invite player**, **Add player not on app**.

### 11.4 Admin
- **Admin home `/admin`**: count tiles (Pending teams · Pending claims · **Open reports** · Today's matches) → queue lists. **Today's matches** (step 3.4): rows with kickoff time, LIVE or FT, both teams with badges and the score once played, tournament and round; each opens the console.
- **Teams `/admin/teams`**: table with status filter; **Create team** (same fields; owner search or create unclaimed owner).
- **People `/admin/people`**: search table; row menu Edit, Merge, **Moderate** (`ModerationActions`).
  - Built in step 5.2 (decided 2026-12-07; flow in appflow.md 13e): the row menu gains **Edit** and **Merge…** above the moderation items (Edit hidden on the admin's own row; other admins' rows get a menu with Edit and Merge only). **Edit `/admin/people/[id]/edit`**: `PageHeader` "Edit {name}" with a back link, the same fields and hints as the `/me` form (position tiles only with a football ID), phone, **Reason** ("Kept in the audit log"), **Save** (primary). **Merge `/admin/people/merge`**: two `PersonCompareCard`s (stacked on phones, side by side from `sm`; avatar 56, name, batch, position, "Claimed by {email}" or "Unclaimed", current team badge, apps), each with a **Keep this one** radio (the kept card gets the primary border and a "Kept" tag, the other "Merged in, then removed"); the second slot starts as a `PersonSearch`, with **Change** to pick again. Then **What moves** (a list of counts, zero lines left out), **What's kept**, red blocker boxes, Reason, "Type MERGE to confirm" and **Merge** (primary; disabled while blocked).
- **Reports `/admin/reports`**: list of open reports grouped by profile (photo, name, reasons count, latest note, has match history yes/no) → detail drawer with all reports on that profile + `ModerationActions`.
  - Built in step 5.1 (decided 2026-12-07; flow in appflow.md 13b): a **Reports** tab in the admin nav after People. Rows (most recent report first): avatar, name, batch, a pill per reason with its count ("Fake ×2"), the latest note (one line, truncated), "Match history" or "No matches", and when the latest report came in. Tapping a row opens a right `Sheet` (bottom sheet below `sm`): the profile header (avatar 56, name, batch, "Claimed by {email}" or "Unclaimed", a link to the public profile), the reports newest first (reason, note, "{name} · {email} · {date}"), then the actions as full-width buttons (not a ⋯ menu). No open report: an `EmptyState` ("No open reports"). The admin home's **Open reports** tile links here.
- **Blocked `/admin/blocked`**: table (email, reason, date, admin, linked profile) + **Unblock** (reason required).
- **Tournaments `/admin/tournaments/[id]`**: stepper (Details → Settings → Teams → Stages → Fixtures → Publish), then management tabs; fixture editor table.
  - Built in step 3.3. **List `/admin/tournaments`**: status chips (All · Drafts · Upcoming · Live · Completed) and rows (logo or trophy tile, name, status pill, season · dates · teams · fixtures); **Create tournament** opens a bottom sheet (name, season, dates).
  - **Builder**: header with the status pill and "All tournaments". A draft shows the **stepper** as pills with a number (a tick once done) that scroll sideways inside their strip, the current one scrolled into view; Details and Settings save with **Save and continue**, the other steps save as you go and end with **Back / Next**. Published: underline **tabs**, the last one **Status**.
  - **Stages**: a card per stage (number, name, League/Knockout, ↑ ↓, edit, delete); a league card holds its groups, each with its teams as toggle chips (a team in another group of the stage shows that group and is disabled). **Fixtures**: grouped by stage, then group or round; each row has match number, round, kickoff (Bangladesh time) and venue, both teams (TBD when empty), the score once played, "Winner goes to …", and Edit · Cancel (with a reason) · Delete. The fixture form is a bottom sheet.
  - **Publish**: a checklist (green done, amber missing with **Fix**), then **Publish tournament**; "Delete draft" below with a typed `DELETE` confirmation. Status pill colours: Draft muted, Upcoming primary, Live `--live` with the pulsing dot, Completed quiet.
- **Match console `/admin/matches/[id]`**: full-screen, no app nav. Header: back · compact `Scoreboard` · `MatchClock` · `SaveStatus`. Body by state: Scheduled (two `JerseySheetInput` panels + Same as last match + photo + Start), Live (`EventPad` + editable events + End), Full time (`FullTimeChecklist`), Finished (summary + Reopen with reason).
  - Built in step 3.4. The header is sticky: back to the fixtures, tournament and round, short names with badges either side of the score (full names from `sm`), the clock while live. Live adds the event timeline, latest minute first (tap an event to edit or delete it in a bottom sheet) and a collapsed **Correct a team sheet**. Finished shows the result, awards, saves, clean sheets and who didn't come on, then **Reopen match** (dialog with a reason; disabled with a note once the next match has started, or, since step 5.3, once the tournament is completed: "{tournament} is completed, so its matches can't be reopened.").
  - Step 3.5: `SaveStatus` sits between the context line and the clock. Queued writes show in the timeline as in "Pending events" below: **Waiting to save** with the clock icon and the amber left border (a queued delete is struck through), or **Not saved: reason** with a red left border; tapping one opens a bottom sheet with Try again / Discard, or Remove it / Cancel it while it hasn't been sent. While offline the amber bar sits on top of the sticky header.
  - Built in step 5.3 (decided 2026-12-07; flow in appflow.md 7): the **Status** tab of a live tournament shows **Awards** first: four rows (laurel-style award icon, the award name, a native select of eligible players "Name · Team · N apps", Golden Boot's hint "Top scorer: Name, 6 goals", an optional note, **Save** per row with "Saved"), then **Mark complete** (primary) opening a `ConfirmDialog`-style dialog (no reason, no typed word) that lists what happens and the unplayed-fixtures warning in amber. Completed: "Completed. Matches can't be reopened." and the same award rows.
- **Admins**, **Settings** (rating weights form with a live preview of 3 sample `PlayerCard`s).
  - Built in step 5.4 (decided 2026-12-07; flow in appflow.md 13f). Admin tabs: Overview · Teams · Tournaments · People · Reports · Blocked emails · **Admins** · **Log** · Settings (they scroll sideways on phones). **Admins `/admin/admins`**: a list (avatar, name, email, "You" / "Blocked" tags, **Remove admin** as an outline `--loss` button) and **Grant admin** (a `PersonSearch` of claimed profiles, then a card with the person and email, Reason, **Grant admin**). Both use the `ConfirmDialog` pattern (what happens, reason). **Log `/admin/audit`**: a filter row (Admin select of today's admins; Match / Person chips with ✕ when set), then entries as rows: action label (semibold) + target link, a muted line "{actor} · {time}", the reason in quotes when there is one, and a native `<details>` "Details" with before / after as small monospace key–value lists. An empty filter result is an `EmptyState` with Clear filters. The `/admin/people` row menu gains **History**; the console's finished summary a **History** link.
  - Built in step 4.6 (decided 2026-12-07). **Settings `/admin/settings`** (a Settings tab in the admin nav): the weights form in groups (**Appearances**: start, sub · **Goals by position**: GK, DEF, MID, FWD · **Contributions**: assist, clean sheet, saves per point, MOM, Best Defender · **Cards and own goals**: yellow, red, own goal · **Formula**: base, scale, confidence k, minimum appearances, floor, cap), number inputs with a one-line hint each; the same checks as the database shown inline. Below or beside it (`lg`: right column, sticky): the **preview**: three real players, the ones with the most appearances, one goalkeeper or defender and one midfielder or forward where possible, as 200 px static cards whose rating follows the form as you type, each captioned "was 62" (or "NEW") with the current stored rating. No rated player yet: an empty state. Buttons: **Save weights** (primary; then "Saved. N ratings changed.") and **Back to the starting formula** (fills the form with the prd 6.4 weights; still needs Save). The last change ("Changed {date} by {admin}") shows under the title.

### 11.5 System states (every screen)
- **Loading**: skeletons shaped like the content (never spinners for lists); the card skeleton is the frame outline with a shimmer.
  - Step 5.5: the detail pages `/players/[id]`, `/teams/[id]`, `/matches/[id]` and `/tournaments/[slug]` have **no page skeleton**: their content arrives with the page (largest paint at once, metadata in the head for link previews and Lighthouse, a real 404 for an unknown id or slug). The previous page stays until the next is ready. The tournament tabs that read the stats views (Standings, Leaderboards) still stream in behind their own skeletons. Home, `/me` and the admin overview gained skeletons (home and the overview sit in `(home)` / `(overview)` route groups so their skeletons don't wrap pages that need real 404s).
- **Empty**: `EmptyState` with one clear action.
- **Error**: inline message + Retry; full-page errors keep the nav. Step 5.5: the `(public)` group and the admin pages have a catch-all `error.tsx`, so every screen has one.
- **Offline**: thin amber bar at the top (the match console's says "Offline. Events wait on this phone and send when you're back."; step 3.5). Step 5.5: every app-shell screen has it (`OfflineBar`, sticky above the nav): "You're offline. What you see may be out of date."
- **Not found / app failure** (step 5.5): an unknown URL gets the app's own not-found page (nav kept, "We couldn't find that page." + Go to the home page); if the root layout itself fails, `global-error` shows a plain dark page with LEGACY, Try again and Home.
- **Filters** (URL-based: chips, selects, search; decided 2026-12-02, step 2.8): the tapped choice shows as active on the same frame, and the results dim (50% opacity) until the new list arrives; no skeleton swap. Built with `useOptimistic` + a transition around the navigation (Next 16 guide "Interactive apps", step 3).
- **Header actions** wrap onto more rows instead of widening the page; no page may scroll sideways at 360 px.

---

## 12. Accessibility

- Text contrast ≥ 4.5:1 (≥ 3:1 for text ≥ 24 px). Section 3 already follows this.
- Visible focus ring: 2 px `--ring` + 2 px offset.
- Never colour alone: W/D/L pills have letters; yellow/red cards have labels; LIVE has text; team colour bars sit beside names.
- Touch targets ≥ 44 px (56 px in the console).
- `prefers-reduced-motion` honoured (section 7).
- Alt text: avatar = player name; team logo = team name; the card has `aria-label="Player card: {name}, {position}, rating {rating}"` and its stats are also readable as text (visually hidden list).
- **Links are named by what's on them** (WCAG 2.5.3, step 5.5): match rows, bracket boxes and recent-match rows carry no `aria-label` override; hidden words fill in what the screen alone says too tersely ("Kickoff" before a time, "(cancelled)" after "Off"); a team badge beside its written name is decorative. An initials avatar is an image named by the person (`role="img"`, `aria-label`), with the initials hidden from screen readers (step 5.6 settled this form: hidden name text made every name appear twice on the page).
- **Checked automatically** (step 5.5): `e2e/accessibility.spec.ts` runs axe (WCAG 2.1 A/AA) on the main public, account and admin pages at 360 px in dark and light; `pnpm lighthouse` scores the public pages (90+ in every category). Focus order and screen-reader wording stay manual checks.

---

## 13. Implementation notes

### 13.1 Tailwind v4 theme (`styles/globals.css`)
```css
@import "tailwindcss";

/* dark mode follows the .dark class set by next-themes, not the OS setting */
@custom-variant dark (&:where(.dark, .dark *));

/* note: these sky-* tokens replace Tailwind's built-in sky-500/400/200.
   Use only the brand tokens below; don't mix in other Tailwind sky shades. */
@theme {
  --color-navy-950: #070E22;  --color-navy-900: #0C183C;
  --color-navy-800: #13224D;  --color-navy-700: #1D2F63;
  --color-navy-600: #2A3F7A;
  --color-royal-500: #2460A8; --color-royal-400: #3A78C2;
  --color-sky-500: #0BA8E4;   --color-sky-400: #3DBDF0;  --color-sky-200: #A8DFF7;
  --color-ice-50: #EEF6FC;

  --font-display: "Barlow Condensed", system-ui, sans-serif;
  --font-body: "Inter", system-ui, sans-serif;

  --radius-sm: 6px; --radius-md: 10px; --radius-lg: 14px;
  --ease-standard: cubic-bezier(.2,.8,.2,1);
  --ease-emphasis: cubic-bezier(.3,1.3,.5,1);
}

:root {                     /* light */
  --background: #EEF6FC; --surface: #FFFFFF; --surface-raised: #FFFFFF;
  --border: #D5E2EF; --text: #0C183C; --text-muted: #4A5B7C; --text-subtle: #7A89A6;
  --primary: #2460A8; --primary-foreground: #FFFFFF;
  --accent: #0BA8E4; --ring: #3A78C2;
  --live: #D92D20; --win: #15803D; --draw: #6B7A99; --loss: #B42318; --warning: #B54708;
  --success: #15803D; --yellow-card: #CA8A04; --red-card: #DC2626;
}
.dark {                     /* default */
  --background: #070E22; --surface: #0C183C; --surface-raised: #13224D;
  --border: #1D2F63; --text: #F3F7FC; --text-muted: #A3B1CC; --text-subtle: #6E7FA3;
  --primary: #0BA8E4; --primary-foreground: #0C183C;
  --accent: #2460A8; --ring: #3DBDF0;
  --live: #F04438; --win: #22C55E; --draw: #A3B1CC; --loss: #F97066; --warning: #F79009;
  --success: #22C55E; --yellow-card: #FACC15; --red-card: #EF4444;
}
```
Map these to shadcn's variable names (`--card` = `--surface`, `--popover` = `--surface-raised`, `--foreground` = `--text`, `--muted-foreground` = `--text-muted`, `--destructive` = `--loss`). Use `next-themes` with `defaultTheme="dark"`.

**Card tokens** live in `features/player-cards/card.css`, scoped to `.player-card`. They are **not** themed: the card looks the same in light and dark mode.

### 13.2 Where design code lives
Follows `teckstack.md` 3.6:
- `components/ui/`: shadcn primitives (generated)
- `components/brand/`: Logo, BirdMark, Laurel, Wordmark, StripePattern, football icons
- `features/player-cards/`: PlayerCard, PlayerCardBack, card.css, CardPhotoStep, ShareCardButton, render page helpers
- `features/moderation/`: ReportProfileDialog, ModerationActions, BlockedScreen
- other features as listed in `teckstack.md`

### 13.3 Visual checks
- A **`/dev/design`** page (development only; 404 in production) lists every component in every state, including `PlayerCard` in all 4 positions, NEW, no photo, free agent, long name, and both photo modes.
- A Playwright **visual snapshot test** compares `/card-render/[fixture]` (fixture data = the mock's player) against a baseline screenshot of `card-mock.html` (small pixel tolerance). Baselines are made and checked inside the official Playwright Docker image so fonts render the same everywhere. It runs in CI and fails on unintended card changes.

---

## 14. Open items

1. **SVG logos**: the alumni crest and bird as vectors (the PNG crest in `assets/brand/` works for now; the bird mark will be provided).
2. **Custom football icons**: to be provided (ball, boot, ball-plus, glove, award ribbon, whistle, in one consistent style) before Phase 4. The mock uses stand-in icons. Until they arrive, the card uses **Tabler Icons** (MIT) stand-ins in `components/brand/icons/football-icons.tsx`: the mock's six (shirt APP, shield CS, award BDF, ball-football GLS, trophy WIN, star MOM) plus shoe (AST), hand-stop (SAV) and ball-football with a small plus (G+A).
3. **App name: Legacy.** Done in the code (step `phase-1/1.2a-rename`); the OG image uses it when it's built in step 4.5.
