import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";

import {
  createTestUser,
  deleteTestUser,
  generatedCardFiles,
  localRead,
  makeAdmin,
  removeGeneratedCards,
  runLocalSql,
  runLocalSqlFile,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Gate 4 dress rehearsal (plan.md "Gate 4"; run sheet docs/gate-4.md), at 360 px against local
// Supabase. It sets up the Gate 3 Cup (gate-3-setup.sql) and plays it exactly as docs/gate-3.md
// recorded it, through the real match functions called as an admin (the UI replay is
// gate-3.spec.ts). Then it checks every number against the HAND SHEET in docs/gate-4.md, which was
// worked out by hand from the rules (prd.md 6.2–6.4, the default rating_config) and not from the
// views: if this test and the views disagree, the finding is reported, the sheet is not changed.
// The reopen (change a goal scorer, then change it back) is done in the console UI, as on the phone.
//
// It REPLACES any local Gate 3 data and removes it at the end (gate-3-cleanup.sql), along with the
// Gate 4 free agents (gate-4-setup.sql / -cleanup.sql) and their generated-cards files.

test.describe.configure({ mode: "serial", timeout: 300_000 });

const id = (suffix: string) => `6a7e3000-0000-4000-8000-0000000000${suffix}`;
const TOURNAMENT_SLUG = "gate-3-cup";
const M = { groupA: id("a1"), groupB: id("a2"), sf1: id("a3"), sf2: id("a4"), final: id("a5") };
const GROUP_A = id("f1");
const GROUP_B = id("f2");

type Team = { n: number; id: string; name: string; short: string; player: string };
const KES: Team = { n: 1, id: id("c1"), name: "Gate Kestrels", short: "KES", player: "Kestrel" };
const FAL: Team = { n: 2, id: id("c2"), name: "Gate Falcons", short: "FAL", player: "Falcon" };
const HER: Team = { n: 3, id: id("c3"), name: "Gate Herons", short: "HER", player: "Heron" };
const WRN: Team = { n: 4, id: id("c4"), name: "Gate Wrens", short: "WRN", player: "Wren" };
const TEAMS = [KES, FAL, HER, WRN];

const ROLES = [
  "",
  "Keeper",
  "Left Back",
  "Right Back",
  "Playmaker",
  "Striker",
  "Super Sub",
  "Bench Sub",
];
/** Person ids from gate-3-setup.sql: 6a7e3000-0000-4000-8000-0000000t00nn. */
const pid = (team: Team, jersey: number) =>
  `6a7e3000-0000-4000-8000-0000000${team.n}00${String(jersey).padStart(2, "0")}`;
const who = (team: Team, jersey: number) => `${team.player} ${ROLES[jersey]}`;
const NAMES = new Map(
  TEAMS.flatMap((team) => [1, 2, 3, 4, 5, 6, 7].map((n) => [pid(team, n), who(team, n)] as const)),
);
const ALL_GATE_PEOPLE = [...NAMES.keys()];

const FREE_AGENTS = [
  { id: "6a7e4000-0000-4000-8000-000000000001", name: "Mohammed Shahriar Kabir Khan" },
  { id: "6a7e4000-0000-4000-8000-000000000002", name: "Muhammad Abdur Rahman Chowdhury" },
  { id: "6a7e4000-0000-4000-8000-000000000003", name: "Abdulmuhaiminulislamchowdhurykhan" },
];

// ---------------------------------------------------------------------------------------------
// The hand sheet (docs/gate-4.md "Hand sheet"). Per player:
// apps, starts, goals, assists, clean sheets, saves, wins, MOM, Best Defender, yellows, reds,
// rating points, rating (null = NEW, under 3 apps).
// ---------------------------------------------------------------------------------------------
type Line = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number | null,
];
const HAND: Record<string, Line> = {
  // Kestrels: M1, SF1, Final
  [pid(KES, 1)]: [3, 3, 0, 0, 1, 6, 3, 1, 0, 0, 0, 15, 58],
  [pid(KES, 2)]: [3, 3, 0, 0, 1, 0, 3, 0, 2, 0, 0, 16, 58],
  [pid(KES, 3)]: [3, 3, 0, 0, 0, 0, 3, 0, 0, 0, 0, 6, 53],
  [pid(KES, 4)]: [3, 3, 2, 1, 0, 0, 3, 1, 0, 0, 0, 22, 61],
  [pid(KES, 5)]: [3, 3, 2, 2, 0, 0, 3, 1, 0, 0, 0, 23, 62],
  [pid(KES, 6)]: [3, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 3, 52],
  [pid(KES, 7)]: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, null],
  // Falcons: M1, SF2
  [pid(FAL, 1)]: [2, 2, 0, 0, 0, 8, 0, 0, 0, 0, 0, 7, null],
  [pid(FAL, 2)]: [2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, null],
  [pid(FAL, 3)]: [2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, null],
  [pid(FAL, 4)]: [2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4, null],
  [pid(FAL, 5)]: [2, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 8, null],
  [pid(FAL, 6)]: [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, null],
  [pid(FAL, 7)]: [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, null],
  // Herons: M2, SF2, Final
  [pid(HER, 1)]: [3, 3, 0, 0, 0, 5, 1, 0, 0, 0, 0, 8, 54],
  [pid(HER, 2)]: [3, 3, 0, 0, 0, 0, 1, 0, 1, 0, 0, 9, 55],
  [pid(HER, 3)]: [3, 3, 0, 0, 0, 0, 1, 0, 1, 1, 0, 8, 54],
  [pid(HER, 4)]: [3, 3, 0, 1, 0, 0, 1, 0, 0, 0, 0, 9, 55],
  [pid(HER, 5)]: [3, 3, 2, 0, 0, 0, 1, 1, 0, 0, 0, 17, 59],
  [pid(HER, 6)]: [3, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 11, 56],
  [pid(HER, 7)]: [3, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 3, 52],
  // Wrens: M2, SF1
  [pid(WRN, 1)]: [2, 2, 0, 0, 0, 6, 0, 0, 0, 0, 0, 7, null],
  [pid(WRN, 2)]: [2, 2, 0, 0, 0, 0, 0, 0, 1, 1, 0, 6, null],
  [pid(WRN, 3)]: [2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4, null],
  [pid(WRN, 4)]: [2, 2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 7, null],
  [pid(WRN, 5)]: [2, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 8, null],
  [pid(WRN, 6)]: [2, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 9, null],
  [pid(WRN, 7)]: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, null],
};

/** After the reopen: M1's 4' goal goes from Kestrel Striker to Kestrel Super Sub. */
const AFTER_CHANGE: Record<string, Line> = {
  [pid(KES, 5)]: [3, 3, 1, 2, 0, 0, 3, 1, 0, 0, 0, 19, 60],
  [pid(KES, 6)]: [3, 0, 1, 0, 0, 0, 3, 0, 0, 0, 0, 7, 54],
};

/** Standings: [team, rank, sort, P, W, D, L, GF, GA, GD, Pts]. */
type Row = [Team, number, number, number, number, number, number, number, number, number, number];
const STANDINGS: Record<string, Row[]> = {
  [GROUP_A]: [
    [KES, 1, 1, 1, 1, 0, 0, 2, 0, 2, 3],
    [FAL, 2, 2, 1, 0, 0, 1, 0, 2, -2, 0],
  ],
  // level on points, goal difference, goals scored and head-to-head: they share 1st, by name
  [GROUP_B]: [
    [HER, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1],
    [WRN, 1, 2, 1, 0, 1, 0, 1, 1, 0, 1],
  ],
};

/** Leaderboards in sort order: [player, value, rank]. */
type Leader = [string, number, number];
const LEADERS: Record<string, Leader[]> = {
  goals: [
    ["Heron Striker", 2, 1],
    ["Heron Super Sub", 2, 1],
    ["Kestrel Playmaker", 2, 1],
    ["Kestrel Striker", 2, 1],
    ["Falcon Striker", 1, 5],
    ["Wren Striker", 1, 5],
    ["Wren Super Sub", 1, 5],
  ],
  assists: [
    ["Kestrel Striker", 2, 1],
    ["Heron Playmaker", 1, 2],
    ["Kestrel Playmaker", 1, 2],
    ["Wren Playmaker", 1, 2],
  ],
  saves: [
    ["Falcon Keeper", 8, 1],
    ["Kestrel Keeper", 6, 2],
    ["Wren Keeper", 6, 2],
    ["Heron Keeper", 5, 4],
  ],
  clean_sheets: [
    ["Kestrel Keeper", 1, 1],
    ["Kestrel Left Back", 1, 1],
  ],
  motm: [
    ["Heron Striker", 1, 1],
    ["Kestrel Keeper", 1, 1],
    ["Kestrel Playmaker", 1, 1],
    ["Kestrel Striker", 1, 1],
    ["Wren Super Sub", 1, 1],
  ],
  best_defender: [
    ["Kestrel Left Back", 2, 1],
    ["Heron Left Back", 1, 2],
    ["Heron Right Back", 1, 2],
    ["Wren Left Back", 1, 2],
  ],
};
const GOALS_AFTER_CHANGE: Leader[] = [
  ["Heron Striker", 2, 1],
  ["Heron Super Sub", 2, 1],
  ["Kestrel Playmaker", 2, 1],
  ["Falcon Striker", 1, 4],
  ["Kestrel Striker", 1, 4],
  ["Kestrel Super Sub", 1, 4],
  ["Wren Striker", 1, 4],
  ["Wren Super Sub", 1, 4],
];

// ---------------------------------------------------------------------------------------------
// Gate 3, played as docs/gate-3.md recorded it (functions called as the admin, one transaction
// per step, so each finish has its own time).
// ---------------------------------------------------------------------------------------------
function playGate3(admin: TestUser) {
  const as = (body: string) => `begin;
set local role authenticated;
select set_config('request.jwt.claims', '${JSON.stringify({ sub: admin.id, role: "authenticated" })}', true);
${body}
commit;
`;
  const sheets = (match: string, home: Team, away: Team) =>
    [home, away]
      .map(
        (team) => `select public.save_team_sheet('${match}', '${team.id}', array[1,2,3,4,5,6,7]);`,
      )
      .join("\n") + `\nselect public.start_match('${match}');`;
  const ev = (
    match: string,
    team: Team,
    type: string,
    jersey: number,
    minute: number,
    assist?: number,
  ) =>
    `select public.record_event('${match}', '${team.id}', '${type}', '${pid(team, jersey)}', ${
      assist ? `'${pid(team, assist)}'` : "null"
    }, ${minute});`;
  const finish = (
    match: string,
    p: {
      saves: [Team, number][];
      notAppeared?: [Team, number][];
      overrides?: [Team, number, boolean][];
      motm: [Team, number];
      bd: [Team, number];
      pens?: [number, number];
    },
  ) => {
    const payload = {
      not_appeared: (p.notAppeared ?? []).map(([t, n]) => pid(t, n)),
      saves: p.saves.map(([t, saves]) => ({ person_id: pid(t, 1), saves })),
      clean_sheet_overrides: (p.overrides ?? []).map(([t, n, value]) => ({
        person_id: pid(t, n),
        value,
      })),
      motm: pid(...p.motm),
      best_defender: pid(...p.bd),
      ...(p.pens ? { home_pens: p.pens[0], away_pens: p.pens[1] } : {}),
    };
    return `select public.finish_match('${match}', '${JSON.stringify(payload)}'::jsonb);`;
  };
  const place = (match: string, home: Team, away: Team) =>
    `select public.update_match(id, stage_id, group_id, round_label, round_no, match_no, '${home.id}', '${away.id}', kickoff_at, venue, next_match_id, next_match_side) from public.matches where id = '${match}';`;

  runLocalSql(
    [
      // M1 Group A · KES 2–0 FAL
      as(
        [
          sheets(M.groupA, KES, FAL),
          ev(M.groupA, KES, "goal", 5, 4, 4),
          ev(M.groupA, FAL, "own_goal", 2, 9),
          ev(M.groupA, FAL, "red_card", 3, 13),
        ].join("\n"),
      ),
      as(
        finish(M.groupA, {
          saves: [
            [KES, 2],
            [FAL, 5],
          ],
          notAppeared: [[KES, 7]],
          overrides: [[KES, 3, false]],
          motm: [KES, 5],
          bd: [KES, 2],
        }),
      ),
      // M2 Group B · HER 1–1 WRN
      as(
        [
          sheets(M.groupB, HER, WRN),
          ev(M.groupB, HER, "goal", 5, 6),
          ev(M.groupB, WRN, "goal", 6, 14, 4),
          ev(M.groupB, WRN, "yellow_card", 2, 17),
        ].join("\n"),
      ),
      as(
        finish(M.groupB, {
          saves: [
            [HER, 3],
            [WRN, 4],
          ],
          notAppeared: [[WRN, 7]],
          motm: [WRN, 6],
          bd: [HER, 3],
        }),
      ),
      // the semi-finals placed by hand
      as([place(M.sf1, KES, WRN), place(M.sf2, HER, FAL)].join("\n")),
      // SF1 · KES 1–1 WRN, 4–3 on penalties
      as(
        [
          sheets(M.sf1, KES, WRN),
          ev(M.sf1, WRN, "goal", 5, 5),
          ev(M.sf1, KES, "goal", 4, 12, 5),
        ].join("\n"),
      ),
      as(
        finish(M.sf1, {
          saves: [
            [KES, 1],
            [WRN, 2],
          ],
          motm: [KES, 1],
          bd: [WRN, 2],
          pens: [4, 3],
        }),
      ),
      // SF2 · HER 0–2 FAL, then reopened: HER 2–1 FAL
      as(
        [
          sheets(M.sf2, HER, FAL),
          ev(M.sf2, FAL, "goal", 5, 3),
          ev(M.sf2, FAL, "goal", 6, 11, 5),
        ].join("\n"),
      ),
      as(
        finish(M.sf2, {
          saves: [
            [HER, 0],
            [FAL, 3],
          ],
          motm: [FAL, 5],
          bd: [FAL, 2],
        }),
      ),
      as(
        [
          `select public.reopen_match('${M.sf2}', 'The second Falcons goal was offside');`,
          `select public.delete_event(id) from public.match_events where match_id = '${M.sf2}' and minute = 11;`,
          ev(M.sf2, HER, "goal", 5, 15),
          ev(M.sf2, HER, "goal", 6, 18, 4),
        ].join("\n"),
      ),
      as(
        finish(M.sf2, {
          saves: [
            [HER, 0],
            [FAL, 3],
          ],
          motm: [HER, 5],
          bd: [HER, 2],
        }),
      ),
      // Final · KES 2–1 HER
      as(
        [
          sheets(M.final, KES, HER),
          ev(M.final, KES, "goal", 5, 2),
          ev(M.final, HER, "yellow_card", 3, 6),
          ev(M.final, HER, "goal", 6, 9),
          ev(M.final, KES, "goal", 4, 16, 5),
        ].join("\n"),
      ),
      as(
        finish(M.final, {
          saves: [
            [KES, 3],
            [HER, 2],
          ],
          notAppeared: [[KES, 7]],
          motm: [KES, 4],
          bd: [KES, 2],
        }),
      ),
    ].join("\n"),
  );
}

// ---------------------------------------------------------------------------------------------
// Reads (secret key, local only)
// ---------------------------------------------------------------------------------------------
type Career = {
  person_id: string;
  appearances: number;
  starts: number;
  goals: number;
  assists: number;
  clean_sheets: number;
  saves: number;
  wins: number;
  motm: number;
  best_defender: number;
  yellows: number;
  reds: number;
};
type Rating = {
  person_id: string;
  appearances: number;
  total_points: number;
  rating: number | null;
};

const inList = (ids: string[]) => `in.(${ids.join(",")})`;

/** Every Gate player's line as the database has it, in HAND's shape. */
async function databaseLines(ids: string[]): Promise<Record<string, Line>> {
  const careers = await localRead<Career[]>(`v_player_career_stats?person_id=${inList(ids)}`);
  const ratings = await localRead<Rating[]>(`football_ratings?person_id=${inList(ids)}`);
  const lines: Record<string, Line> = {};
  for (const personId of ids) {
    const c = careers.find((row) => row.person_id === personId);
    const r = ratings.find((row) => row.person_id === personId);
    if (!c || !r) continue;
    expect(r.appearances, `${NAMES.get(personId)}: rating appearances`).toBe(c.appearances);
    lines[personId] = [
      c.appearances,
      c.starts,
      c.goals,
      c.assists,
      c.clean_sheets,
      c.saves,
      c.wins,
      c.motm,
      c.best_defender,
      c.yellows,
      c.reds,
      Number(r.total_points),
      r.rating,
    ];
  }
  return lines;
}

async function expectLines(expected: Record<string, Line>) {
  const ids = Object.keys(expected);
  const actual = await databaseLines(ids);
  // keyed by name, so a mismatch reads "Kestrel Striker: …"
  const byName = (lines: Record<string, Line>) =>
    Object.fromEntries(ids.map((personId) => [NAMES.get(personId)!, lines[personId] ?? null]));
  expect(byName(actual)).toEqual(byName(expected));
}

async function leaderboard(category: string): Promise<Leader[]> {
  const rows = await localRead<{ person_id: string; value: number; rank: number }[]>(
    `v_leaderboards?category=eq.${category}&person_id=${inList(ALL_GATE_PEOPLE)}&order=sort_order`,
  );
  return rows.map((row) => [NAMES.get(row.person_id)!, row.value, row.rank]);
}

async function standings(groupId: string): Promise<Row[]> {
  const rows = await localRead<
    {
      team_id: string;
      rank: number;
      sort_order: number;
      played: number;
      won: number;
      drawn: number;
      lost: number;
      goals_for: number;
      goals_against: number;
      goal_diff: number;
      points: number;
    }[]
  >(`v_standings?group_id=eq.${groupId}&order=sort_order`);
  return rows.map((r) => [
    TEAMS.find((team) => team.id === r.team_id)!,
    r.rank,
    r.sort_order,
    r.played,
    r.won,
    r.drawn,
    r.lost,
    r.goals_for,
    r.goals_against,
    r.goal_diff,
    r.points,
  ]);
}

async function cardVersion(personId: string) {
  const [row] = await localRead<{ card_version: number }[]>(
    `football_profiles?person_id=eq.${personId}&select=card_version`,
  );
  return row!.card_version;
}

// ---------------------------------------------------------------------------------------------
// Page helpers
// ---------------------------------------------------------------------------------------------
function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow, `no sideways scroll on ${page.url()}`).toBe(false);
}

/** The card's front on the player page (Card view at 360 px). */
async function openCard(page: Page, personId: string, name: string) {
  await page.goto(`/players/${personId}?view=card`);
  const card = page.getByRole("figure", { name: new RegExp(`^Player card: ${name},`) });
  await expect(card).toBeVisible();
  return card;
}

async function expectCard(
  page: Page,
  personId: string,
  rating: string,
  labels: string[],
  values: string[],
) {
  const card = await openCard(page, personId, NAMES.get(personId)!);
  await expect(card).toHaveAttribute("aria-label", new RegExp(`, rating ${rating}$`));
  await expect(card.locator(".pc-lb")).toHaveText(labels);
  await expect(card.locator(".pc-v")).toHaveText(values);
}

/** The story PNG (renders on the first request for a card_version). */
async function story(request: APIRequestContext, personId: string) {
  const started = Date.now();
  const response = await request.get(`/api/card/${personId}/story.png`, { timeout: 90_000 });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  return { bytes: await response.body(), ms: Date.now() - started };
}

/** In the console: reopen M1, set the 4' goal's scorer, confirm full time with the same entries. */
async function changeM1Scorer(browser: Browser, admin: TestUser, scorer: number, reason: string) {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await signInAs(context, admin);
  const page = await context.newPage();
  const errors = collectErrors(page);
  await page.goto(`/admin/matches/${M.groupA}`);
  await page.getByRole("button", { name: "Reopen match" }).click();
  await page.getByLabel("Reason").fill(reason);
  await page.getByRole("dialog").getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByRole("button", { name: "End match" })).toBeVisible();

  await page.getByRole("button", { name: /^Edit: 4' Goal/ }).click();
  await page
    .locator("#edit-event-player")
    .selectOption({ label: `${scorer} · ${who(KES, scorer)}` });
  // the assist stays Kestrel Playmaker
  await expect(page.locator("#edit-event-assist")).toHaveValue(pid(KES, 4));
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: /^Edit: 4' Goal/ })).toContainText(
    who(KES, scorer),
  );
  await expect(page.getByRole("banner").getByText("Saved")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel("Score")).toContainText("2 – 0");

  // full time: the earlier entries are still filled in (saves, Bench Sub off, Right Back's clean
  // sheet off, MOM, Best Defender); only the score check is ticked again
  await page.getByRole("button", { name: "End match" }).click();
  await expect(page).toHaveURL(/view=fulltime/);
  await page.getByLabel("The score matches the paper sheet").check();
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Confirm full time" }).click();
  await expect(page.getByRole("button", { name: "Reopen match" })).toBeVisible();
  expect(errors).toEqual([]);
  await context.close();
}

// ---------------------------------------------------------------------------------------------

let adminUser: TestUser;

test.beforeAll(async () => {
  runLocalSqlFile("supabase/snippets/gate-3-cleanup.sql");
  runLocalSqlFile("supabase/snippets/gate-4-cleanup.sql");
  await removeGeneratedCards([...ALL_GATE_PEOPLE, ...FREE_AGENTS.map((p) => p.id)]);
  runLocalSqlFile("supabase/snippets/gate-3-setup.sql");
  runLocalSqlFile("supabase/snippets/gate-4-setup.sql");
  adminUser = await createTestUser("E2E Gate Four Admin");
  await makeAdmin(adminUser);
  playGate3(adminUser);
});

test.afterAll(async () => {
  await deleteTestUser(adminUser).catch(() => {});
  await removeGeneratedCards([...ALL_GATE_PEOPLE, ...FREE_AGENTS.map((p) => p.id)]);
  runLocalSqlFile("supabase/snippets/gate-4-cleanup.sql");
  runLocalSqlFile("supabase/snippets/gate-3-cleanup.sql");
});

test("Gate 3 was played as the run sheet recorded it", async () => {
  const matches = await localRead<
    {
      id: string;
      status: string;
      home_score: number;
      away_score: number;
      home_pens: number | null;
      away_pens: number | null;
      winner_team_id: string | null;
    }[]
  >(
    `matches?tournament_id=eq.${id("d1")}&select=id,status,home_score,away_score,home_pens,away_pens,winner_team_id`,
  );
  const state = (matchId: string) => {
    const m = matches.find((row) => row.id === matchId)!;
    return [m.status, m.home_score, m.away_score, m.home_pens, m.away_pens, m.winner_team_id];
  };
  expect(state(M.groupA)).toEqual(["finished", 2, 0, null, null, KES.id]);
  expect(state(M.groupB)).toEqual(["finished", 1, 1, null, null, null]);
  expect(state(M.sf1)).toEqual(["finished", 1, 1, 4, 3, KES.id]);
  expect(state(M.sf2)).toEqual(["finished", 2, 1, null, null, HER.id]);
  expect(state(M.final)).toEqual(["finished", 2, 1, null, null, KES.id]);
});

test("Gate 4 line 1: every player's numbers and rating match the hand sheet", async ({ page }) => {
  await expectLines(HAND);

  // and the pages show them: profile career stats and the card (rating or NEW, the 6 stats)
  const errors = collectErrors(page);
  await page.goto(`/players/${pid(KES, 5)}`);
  const career = page.getByRole("region", { name: "Career stats" });
  await expect(career).toBeVisible();
  for (const [label, value] of [
    ["Appearances", "3"],
    ["Goals", "2"],
    ["Assists", "2"],
    ["Man of the Match", "1"],
  ]) {
    const tile = career
      .getByRole("listitem")
      .filter({ has: page.getByText(label!, { exact: true }) });
    await expect(tile).toContainText(value!);
  }
  await expectCard(
    page,
    pid(KES, 5),
    "62",
    ["APP", "GLS", "AST", "G+A", "MOM", "WIN"],
    ["3", "2", "2", "4", "1", "3"],
  );
  await expectCard(
    page,
    pid(KES, 1),
    "58",
    ["APP", "CS", "SAV", "MOM", "WIN", "BDF"],
    ["3", "1", "6", "1", "3", "0"],
  );
  await expectCard(
    page,
    pid(KES, 2),
    "58",
    ["APP", "CS", "BDF", "GLS", "WIN", "MOM"],
    ["3", "1", "2", "0", "3", "0"],
  );
  await expectCard(
    page,
    pid(HER, 5),
    "59",
    ["APP", "GLS", "AST", "G+A", "MOM", "WIN"],
    ["3", "2", "0", "2", "1", "1"],
  );
  await expectCard(
    page,
    pid(HER, 7),
    "52",
    ["APP", "AST", "GLS", "G+A", "MOM", "WIN"],
    ["3", "0", "0", "0", "0", "1"],
  );
  await expectCard(
    page,
    pid(FAL, 1),
    "NEW",
    ["APP", "CS", "SAV", "MOM", "WIN", "BDF"],
    ["2", "0", "8", "0", "0", "0"],
  );
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

test("Gate 4 line 2: standings (with the tie) and leaderboards match the hand sheet", async ({
  page,
}) => {
  expect(await standings(GROUP_A)).toEqual(STANDINGS[GROUP_A]);
  expect(await standings(GROUP_B)).toEqual(STANDINGS[GROUP_B]);
  for (const [category, expected] of Object.entries(LEADERS)) {
    expect(await leaderboard(category), category).toEqual(expected);
  }

  const errors = collectErrors(page);
  await page.goto(`/tournaments/${TOURNAMENT_SLUG}?tab=standings`);
  const rows = (name: string) =>
    page
      .getByRole("table", { name })
      .locator("tbody tr")
      .evaluateAll((trs) =>
        trs.map(
          (tr) =>
            `${tr.querySelector("td")?.textContent?.trim()} ${tr.querySelector("a")?.getAttribute("href")?.split("/").pop()}`,
        ),
      );
  await expect(page.getByRole("table", { name: "Group B table" })).toBeVisible();
  expect(await rows("Group A table")).toEqual([`1 ${KES.id}`, `2 ${FAL.id}`]);
  expect(await rows("Group B table")).toEqual([`1 ${HER.id}`, `1 ${WRN.id}`]);
  await expectNoSidewaysScroll(page);

  await page.goto(`/tournaments/${TOURNAMENT_SLUG}?tab=leaderboards`);
  const goals = page.getByRole("list", { name: "Goals leaderboard" }).getByRole("listitem");
  await expect(goals).toHaveCount(7);
  for (const [i, [name, value, rank]] of LEADERS.goals!.entries()) {
    await expect(goals.nth(i)).toContainText(name);
    await expect(goals.nth(i)).toContainText(`Rank ${rank}`);
    await expect(goals.nth(i)).toContainText(String(value));
  }
  await page.goto(`/tournaments/${TOURNAMENT_SLUG}?tab=leaderboards&category=saves`);
  const saves = page.getByRole("list", { name: "Saves leaderboard" }).getByRole("listitem");
  await expect(saves).toHaveCount(4);
  await expect(saves.nth(0)).toContainText("Falcon Keeper");
  await expect(saves.nth(0)).toContainText("8");
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

test("Gate 4 line 4: shootout goals don't count as goals; WIN counts the shootout winner", async ({
  page,
}) => {
  // SF1 counts one goal each in normal time; the 4–3 shootout adds none
  const conceded = await localRead<{ team_id: string; goals_for: number; conceded: number }[]>(
    `v_match_conceded?match_id=eq.${M.sf1}`,
  );
  expect(conceded.map((row) => [row.team_id, row.goals_for, row.conceded]).sort()).toEqual(
    [
      [KES.id, 1, 1],
      [WRN.id, 1, 1],
    ].sort(),
  );
  const sf1 = await localRead<{ person_id: string; goals: number; won: boolean; result: string }[]>(
    `v_player_match_stats?match_id=eq.${M.sf1}`,
  );
  expect(sf1).toHaveLength(14); // both Bench Subs played
  expect(sf1.reduce((sum, row) => sum + row.goals, 0)).toBe(2);
  for (const row of sf1) {
    const kestrel = row.person_id.startsWith("6a7e3000-0000-4000-8000-0000000100");
    expect([NAMES.get(row.person_id), row.result, row.won]).toEqual([
      NAMES.get(row.person_id),
      "D",
      kestrel,
    ]);
  }
  // Kestrel Bench Sub's only match was SF1: one appearance, one win, a D in the form
  const errors = collectErrors(page);
  await page.goto(`/players/${pid(KES, 7)}`);
  const recent = page.getByRole("region", { name: "Recent matches" });
  const row = recent.getByRole("link", { name: /won 4–3 on penalties/ });
  await expect(row).toContainText("D");
  await expect(row).toContainText("Won 4–3 on penalties");
  await expectCard(
    page,
    pid(KES, 7),
    "NEW",
    ["APP", "AST", "GLS", "G+A", "MOM", "WIN"],
    ["1", "0", "0", "0", "0", "1"],
  );
  expect(errors).toEqual([]);
});

test("Gate 4 line 3: reopen, change a goal scorer → everything updates; the old card image is never served again", async ({
  browser,
  page,
  request,
}) => {
  const striker = pid(KES, 5);
  const superSub = pid(KES, 6);

  // the cards as Gate 3 left them: render and cache them (the "before" images)
  const v1 = { striker: await cardVersion(striker), superSub: await cardVersion(superSub) };
  const before = await story(request, striker);
  console.log(`first render (story + preview): ${before.ms} ms`);
  expect(await generatedCardFiles(striker)).toEqual([
    `${v1.striker}-og.png`,
    `${v1.striker}-story.png`,
  ]);
  const repeat = await story(request, striker);
  expect(repeat.bytes.equals(before.bytes)).toBe(true);
  expect(repeat.ms).toBeLessThan(3_000);
  await story(request, superSub);

  // ---- change: M1's 4' goal → Kestrel Super Sub
  await changeM1Scorer(browser, adminUser, 6, "Gate 4: the 4th-minute goal was the Super Sub's");
  const v2 = { striker: await cardVersion(striker), superSub: await cardVersion(superSub) };
  expect(v2.striker).toBeGreaterThan(v1.striker);
  expect(v2.superSub).toBeGreaterThan(v1.superSub);
  await expectLines({ ...HAND, ...AFTER_CHANGE });
  expect(await leaderboard("goals")).toEqual(GOALS_AFTER_CHANGE);
  // the score didn't change, so neither did the standings
  expect(await standings(GROUP_A)).toEqual(STANDINGS[GROUP_A]);
  expect(await standings(GROUP_B)).toEqual(STANDINGS[GROUP_B]);

  // the new card everywhere; the cached image is re-rendered and the old file is gone
  const after = await story(request, striker);
  expect(after.bytes.equals(before.bytes)).toBe(false);
  expect(await generatedCardFiles(striker)).toEqual([
    `${v2.striker}-og.png`,
    `${v2.striker}-story.png`,
  ]);
  const again = await story(request, striker);
  expect(again.bytes.equals(after.bytes)).toBe(true);
  await story(request, superSub);
  expect(await generatedCardFiles(superSub)).toEqual([
    `${v2.superSub}-og.png`,
    `${v2.superSub}-story.png`,
  ]);

  const errors = collectErrors(page);
  await expectCard(
    page,
    striker,
    "60",
    ["APP", "GLS", "AST", "G+A", "MOM", "WIN"],
    ["3", "1", "2", "3", "1", "3"],
  );
  await expectCard(
    page,
    superSub,
    "54",
    ["APP", "GLS", "AST", "G+A", "MOM", "WIN"],
    ["3", "1", "0", "1", "0", "3"],
  );
  await page.goto(`/tournaments/${TOURNAMENT_SLUG}?tab=leaderboards`);
  const goals = page.getByRole("list", { name: "Goals leaderboard" }).getByRole("listitem");
  await expect(goals).toHaveCount(8);
  await expect(goals.nth(4)).toContainText("Kestrel Striker");
  await expect(goals.nth(4)).toContainText("Rank 4");
  expect(errors).toEqual([]);

  // ---- change it back: Gate 3's numbers return, through yet another card version
  await changeM1Scorer(browser, adminUser, 5, "Gate 4: back to the Striker, as Gate 3 recorded it");
  const v3 = await cardVersion(striker);
  expect(v3).toBeGreaterThan(v2.striker);
  await expectLines(HAND);
  expect(await leaderboard("goals")).toEqual(LEADERS.goals);
  const restored = await story(request, striker);
  expect(restored.bytes.equals(after.bytes)).toBe(false);
  expect(await generatedCardFiles(striker)).toEqual([`${v3}-og.png`, `${v3}-story.png`]);
  await expectCard(
    page,
    striker,
    "62",
    ["APP", "GLS", "AST", "G+A", "MOM", "WIN"],
    ["3", "2", "2", "4", "1", "3"],
  );
});

test("Gate 4 line 5 (data): long names, NEW, no photo and free agent render", async ({
  page,
  request,
}) => {
  const errors = collectErrors(page);
  for (const agent of FREE_AGENTS) {
    const card = await openCard(page, agent.id, agent.name);
    await expect(card).toHaveAttribute("aria-label", /, rating NEW$/);
    await expect(card.locator(".pc-tm")).toHaveText("Free agent");
    await expectNoSidewaysScroll(page);
    const { bytes } = await story(request, agent.id);
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1080, 1920]);
  }
  expect(errors).toEqual([]);
});
