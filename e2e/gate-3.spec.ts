import { expect, test, type Browser, type Page } from "@playwright/test";

import {
  createTestUser,
  deleteTestUser,
  makeAdmin,
  matchEvents,
  matchState,
  runLocalSqlFile,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Gate 3 dress rehearsal (plan.md "Gate 3"): the mini tournament of docs/gate-3.md, played at
// 360 px against local Supabase, step for step as the run sheet says (same teams, events,
// minutes and results). Each block names the Gate 3 line it rehearses. The real gate is still
// played by hand on phones against the live site.
//
// It runs supabase/snippets/gate-3-setup.sql first and gate-3-cleanup.sql last (so the cleanup
// is tested on a played tournament), which REPLACES any local Gate 3 data.

test.describe.configure({ timeout: 420_000 });

const SETUP = "supabase/snippets/gate-3-setup.sql";
const CLEANUP = "supabase/snippets/gate-3-cleanup.sql";

const id = (suffix: string) => `6a7e3000-0000-4000-8000-0000000000${suffix}`;
const TOURNAMENT = id("d1");
const M = { groupA: id("a1"), groupB: id("a2"), sf1: id("a3"), sf2: id("a4"), final: id("a5") };

type Team = { id: string; name: string; short: string; player: string };
const KES: Team = { id: id("c1"), name: "Gate Kestrels", short: "KES", player: "Kestrel" };
const FAL: Team = { id: id("c2"), name: "Gate Falcons", short: "FAL", player: "Falcon" };
const HER: Team = { id: id("c3"), name: "Gate Herons", short: "HER", player: "Heron" };
const WRN: Team = { id: id("c4"), name: "Gate Wrens", short: "WRN", player: "Wren" };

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
const who = (team: Team, jersey: number) => `${team.player} ${ROLES[jersey]}`;
/** The full-time checklist's label for a player: "5 · Kestrel Striker (KES)". */
const label = (team: Team, jersey: number) => `${jersey} · ${who(team, jersey)} (${team.short})`;

type EventType = "goal" | "own_goal" | "yellow_card" | "red_card";
const BUTTON: Record<EventType, string> = {
  goal: "Goal",
  own_goal: "Own goal",
  yellow_card: "Yellow",
  red_card: "Red",
};
const SAVE: Record<EventType, string> = {
  goal: "Save goal",
  own_goal: "Save own goal",
  yellow_card: "Save yellow card",
  red_card: "Save red card",
};

let adminUser: TestUser;

test.beforeAll(async () => {
  runLocalSqlFile(CLEANUP);
  runLocalSqlFile(SETUP);
  adminUser = await createTestUser("E2E Gate Three Admin");
  await makeAdmin(adminUser);
});

test.afterAll(async () => {
  await deleteTestUser(adminUser).catch(() => {});
  runLocalSqlFile(CLEANUP);
});

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    // a request the test cut off on purpose (offline) is logged by the browser, not the app
    if (msg.type() === "error" && !/ERR_INTERNET_DISCONNECTED|Failed to fetch/.test(msg.text())) {
      errors.push(msg.text());
    }
  });
  return errors;
}

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow, `no sideways scroll on ${page.url()}`).toBe(false);
}

async function saveSheets(page: Page, teams: Team[]) {
  for (const team of teams) {
    const sheet = page.getByRole("region", { name: new RegExp(team.name) });
    await sheet.getByLabel("Jersey numbers in sheet order").fill("1, 2, 3, 4, 5, 6, 7 ");
    await sheet.getByRole("button", { name: `Save ${team.short} sheet` }).click();
    await expect(sheet.getByText("Saved", { exact: true })).toBeVisible();
  }
}

async function start(page: Page, matchId: string, teams: [Team, Team]) {
  await page.goto(`/admin/matches/${matchId}`);
  await saveSheets(page, teams);
  await page.getByRole("button", { name: "Start match" }).click();
  await expect(page.getByRole("button", { name: /Match clock/ })).toBeVisible();
}

async function record(
  page: Page,
  team: Team,
  type: EventType,
  jersey: number,
  minute: number,
  assist?: number,
) {
  await page.getByRole("button", { name: `${BUTTON[type]}, ${team.name}`, exact: true }).click();
  await page.getByRole("button", { name: new RegExp(`^${jersey} ${who(team, jersey)}`) }).click();
  if (type === "goal") {
    await page
      .getByRole("button", {
        name: assist ? new RegExp(`^${assist} ${who(team, assist)}`) : "No assist",
      })
      .click();
  }
  await page.locator("#event-minute").fill(String(minute));
  await page.getByRole("button", { name: SAVE[type] }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

const header = (page: Page) => page.getByRole("banner");
const score = (page: Page) => page.getByLabel("Score");

async function savedEverything(page: Page) {
  await expect(header(page).getByText("Saved")).toBeVisible({ timeout: 20_000 });
}

type FullTime = {
  pens?: [number, number];
  saves: [Team, number, number][];
  benched?: [Team, number][];
  cleanSheetsOff?: [Team, number][];
  motm: [Team, number];
  bestDefender: [Team, number];
  home: Team;
  away: Team;
};

async function fullTime(page: Page, sheet: FullTime) {
  await page.getByRole("button", { name: "End match" }).click();
  await expect(page).toHaveURL(/view=fulltime/);
  await page.getByLabel("The score matches the paper sheet").check();
  if (sheet.pens) {
    await page.getByLabel(`${sheet.home.short} penalties`).fill(String(sheet.pens[0]));
    await page.getByLabel(`${sheet.away.short} penalties`).fill(String(sheet.pens[1]));
  }
  for (const [team, jersey, saves] of sheet.saves) {
    await page.getByLabel(label(team, jersey)).fill(String(saves));
  }
  for (const [team, jersey] of sheet.benched ?? []) {
    await page.getByRole("switch", { name: `${who(team, jersey)} played` }).click();
  }
  for (const [team, jersey] of sheet.cleanSheetsOff ?? []) {
    await page.getByRole("switch", { name: `Clean sheet for ${who(team, jersey)}` }).click();
  }
  await page
    .getByRole("combobox", { name: "Man of the Match", exact: true })
    .selectOption({ label: label(...sheet.motm) });
  await page
    .getByRole("combobox", { name: "Best Defender of the Match", exact: true })
    .selectOption({ label: label(...sheet.bestDefender) });
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Confirm full time" }).click();
  await expect(page.getByRole("button", { name: "Reopen match" })).toBeVisible();
}

async function placeSemiFinal(page: Page, round: string, home: Team, away: Team) {
  const fixture = page.getByRole("article").filter({ hasText: round });
  await fixture.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("combobox", { name: "Home team" }).selectOption({ label: home.name });
  await page.getByRole("combobox", { name: "Away team" }).selectOption({ label: away.name });
  await page.getByRole("button", { name: "Save fixture" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("article", { name: `${home.name} v ${away.name}` })).toBeVisible();
}

async function adminPage(browser: Browser) {
  const context = await browser.newContext();
  await signInAs(context, adminUser);
  return { context, page: await context.newPage() };
}

test("Gate 3: the mini tournament, as the run sheet plays it", async ({ browser }) => {
  const { context, page } = await adminPage(browser);
  const errors = collectErrors(page);

  // ---- M1 Group A · KES 2–0 FAL: own goal, red card, a sub who didn't play, a clean-sheet override
  await start(page, M.groupA, [KES, FAL]);
  await expectNoSidewaysScroll(page);
  await record(page, KES, "goal", 5, 4, 4);
  await record(page, FAL, "own_goal", 2, 9);
  await record(page, FAL, "red_card", 3, 13);
  await savedEverything(page);
  await expect(score(page)).toContainText("2 – 0");
  await fullTime(page, {
    home: KES,
    away: FAL,
    saves: [
      [KES, 1, 2],
      [FAL, 1, 5],
    ],
    benched: [[KES, 7]],
    cleanSheetsOff: [[KES, 3]],
    motm: [KES, 5],
    bestDefender: [KES, 2],
  });

  // ---- M2 Group B · HER 1–1 WRN: a league draw, no penalties
  await start(page, M.groupB, [HER, WRN]);
  await record(page, HER, "goal", 5, 6);
  await record(page, WRN, "goal", 6, 14, 4);
  await record(page, WRN, "yellow_card", 2, 17);
  await savedEverything(page);
  await expect(score(page)).toContainText("1 – 1");
  await expect(page.getByLabel(`${HER.short} penalties`)).toHaveCount(0);
  await fullTime(page, {
    home: HER,
    away: WRN,
    saves: [
      [HER, 1, 3],
      [WRN, 1, 4],
    ],
    benched: [[WRN, 7]],
    motm: [WRN, 6],
    bestDefender: [HER, 3],
  });

  // ---- Group → knockout slots placed by hand: SF1 KES v WRN, SF2 HER v FAL
  await page.goto(`/admin/tournaments/${TOURNAMENT}?step=fixtures`);
  await placeSemiFinal(page, "Semi-final 1", KES, WRN);
  await placeSemiFinal(page, "Semi-final 2", HER, FAL);
  await expectNoSidewaysScroll(page);

  // ---- M3 SF1 · KES 1–1 WRN, KES win 4–3 on penalties → the final's home side
  await start(page, M.sf1, [KES, WRN]);
  await record(page, WRN, "goal", 5, 5);
  await record(page, KES, "goal", 4, 12, 5);
  await savedEverything(page);
  await fullTime(page, {
    home: KES,
    away: WRN,
    pens: [4, 3],
    saves: [
      [KES, 1, 1],
      [WRN, 1, 2],
    ],
    motm: [KES, 1],
    bestDefender: [WRN, 2],
  });
  await expect(page.getByText(`${KES.name} won on penalties.`)).toBeVisible();
  expect((await matchState(M.final)).home_team_id).toBe(KES.id);

  // ---- M4 SF2 · HER 0–2 FAL → FAL into the final's away side
  await start(page, M.sf2, [HER, FAL]);
  await record(page, FAL, "goal", 5, 3);
  await record(page, FAL, "goal", 6, 11, 5);
  await savedEverything(page);
  await fullTime(page, {
    home: HER,
    away: FAL,
    saves: [
      [HER, 1, 0],
      [FAL, 1, 3],
    ],
    motm: [FAL, 5],
    bestDefender: [FAL, 2],
  });
  expect((await matchState(M.final)).away_team_id).toBe(FAL.id);

  // ---- Reopen SF2 and change the result: HER 2–1 → HER replaces FAL in the final, once
  await page.getByRole("button", { name: "Reopen match" }).click();
  await page.getByLabel("Reason").fill("The second Falcons goal was offside");
  await page.getByRole("dialog").getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByRole("button", { name: "End match" })).toBeVisible();
  expect((await matchState(M.final)).away_team_id).toBeNull();
  await page.getByRole("button", { name: /^Edit: 11' Goal/ }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await record(page, HER, "goal", 5, 15);
  await record(page, HER, "goal", 6, 18, 4);
  await savedEverything(page);
  await expect(score(page)).toContainText("2 – 1");
  await fullTime(page, {
    home: HER,
    away: FAL,
    saves: [
      [HER, 1, 0],
      [FAL, 1, 3],
    ],
    motm: [HER, 5],
    bestDefender: [HER, 2],
  });
  expect((await matchState(M.final)).away_team_id).toBe(HER.id);

  // ---- M5 Final · KES v HER, watched live from a second phone
  const visitor = await browser.newContext();
  const watcher = await visitor.newPage();
  await watcher.goto(`/matches/${M.final}`);
  await expect(watcher.locator("[data-live]")).toHaveAttribute("data-live", "realtime");
  await start(page, M.final, [KES, HER]);
  await expect(watcher.getByRole("region", { name: "Score" }).getByText("LIVE")).toBeVisible({
    timeout: 10_000,
  });

  // reopening SF1 is refused now that the final has started
  const sf1 = await context.newPage();
  await sf1.goto(`/admin/matches/${M.sf1}`);
  await expect(sf1.getByText(/has started, so this result can't be reopened/)).toBeVisible();
  await expect(sf1.getByRole("button", { name: "Reopen match" })).toBeDisabled();
  await sf1.close();

  // airplane mode: three events wait on the phone, then land once each
  await context.setOffline(true);
  await record(page, KES, "goal", 5, 2);
  await record(page, HER, "yellow_card", 3, 6);
  await record(page, HER, "goal", 6, 9);
  await expect(header(page).getByRole("button", { name: /Pending sync: 3 waiting/ })).toBeVisible();
  expect(await matchEvents(M.final)).toHaveLength(0);
  await context.setOffline(false);
  await savedEverything(page);
  expect((await matchEvents(M.final)).map((event) => event.type)).toEqual([
    "goal",
    "yellow_card",
    "goal",
  ]);
  // the second phone sees them within seconds
  await expect(watcher.getByRole("region", { name: "Score" })).toContainText("1–1", {
    timeout: 10_000,
  });

  // a refresh mid-match loses nothing
  await page.reload();
  await expect(page.getByRole("button", { name: /^Edit: / })).toHaveCount(3);
  await expect(score(page)).toContainText("1 – 1");

  await record(page, KES, "goal", 4, 16, 5);
  await savedEverything(page);
  await expect(watcher.getByRole("region", { name: "Score" })).toContainText("2–1", {
    timeout: 10_000,
  });
  await fullTime(page, {
    home: KES,
    away: HER,
    saves: [
      [KES, 1, 3],
      [HER, 1, 2],
    ],
    benched: [[KES, 7]],
    motm: [KES, 4],
    bestDefender: [KES, 2],
  });
  await expect(watcher.getByRole("region", { name: "Score" }).getByText("FULL TIME")).toBeVisible({
    timeout: 10_000,
  });

  // ---- Every score and winner against the hand sheet (docs/gate-3.md)
  const HAND: [string, number, number, number | null, number | null, string | null][] = [
    [M.groupA, 2, 0, null, null, KES.id],
    [M.groupB, 1, 1, null, null, null],
    [M.sf1, 1, 1, 4, 3, KES.id],
    [M.sf2, 2, 1, null, null, HER.id],
    [M.final, 2, 1, null, null, KES.id],
  ];
  for (const [matchId, home, away, homePens, awayPens, winner] of HAND) {
    const state = await matchState(matchId);
    expect(
      [
        state.status,
        state.home_score,
        state.away_score,
        state.home_pens,
        state.away_pens,
        state.winner_team_id,
      ],
      `match ${matchId}`,
    ).toEqual(["finished", home, away, homePens, awayPens, winner]);
  }
  const final = await matchState(M.final);
  expect([final.home_team_id, final.away_team_id]).toEqual([KES.id, HER.id]);
  // no event was recorded twice
  expect(await matchEvents(M.groupA)).toHaveLength(3);
  expect(await matchEvents(M.sf2)).toHaveLength(3);
  expect(await matchEvents(M.final)).toHaveLength(4);

  // the public pages show the results
  await watcher.goto("/tournaments/gate-3-cup?tab=results");
  await expect(
    watcher.getByRole("link", { name: /Gate Kestrels 2 – 1 Gate Herons, full time/ }),
  ).toBeVisible();
  await expect(
    watcher.getByRole("link", { name: /Gate Kestrels 1 – 1 Gate Wrens, 4 – 3 on penalties/ }),
  ).toBeVisible();
  await expectNoSidewaysScroll(watcher);

  expect(errors).toEqual([]);
  await visitor.close();
  await context.close();
});
