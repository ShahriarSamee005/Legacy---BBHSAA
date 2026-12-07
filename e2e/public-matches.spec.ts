import { expect, test, type Page } from "@playwright/test";

import {
  addMember,
  createActiveTeamFor,
  createDraftTournament,
  createKnockoutTournament,
  createPlayerFor,
  createTestUser,
  createUnclaimedPlayer,
  deleteTestUser,
  makeAdmin,
  signInAs,
  type TestUser,
} from "./helpers/session";

const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Public match pages (step 3.6; appflow.md 1, 11; design.md 10.5, 11.1). Needs local Supabase.
// A visitor (no login) at 360 px finds a published knockout tournament on /tournaments, reads its
// tabs and the match page; a draft is a 404. While the visitor watches the match page, an admin
// kicks off and scores in the console on another phone: the visitor's page shows LIVE and the
// goal within seconds without reloading (Realtime), and home lists it under Live now.

test.describe.configure({ timeout: 180_000 });

const suffix = () => Math.random().toString(36).slice(2, 8);
const letters = () =>
  Array.from({ length: 4 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join(
    "",
  );

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow, `no sideways scroll on ${page.url()}`).toBe(false);
}

let adminUser: TestUser;
let owner: TestUser;
let home: { id: string; name: string; shortName: string };
let away: { id: string; name: string; shortName: string };
let match: { tournamentId: string; semiId: string; finalId: string };
let name: string;
let slug: string;
let tag: string;

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
  owner = await createTestUser(`E2E Owner ${suffix()}`);
  const ownerPersonId = await createPlayerFor(owner);
  tag = suffix();
  home = { id: "", name: `E2E Herons ${tag}`, shortName: letters() };
  away = { id: "", name: `E2E Robins ${tag}`, shortName: letters() };
  home.id = await createActiveTeamFor(ownerPersonId, home.name, home.shortName);
  away.id = await createActiveTeamFor(ownerPersonId, away.name, away.shortName);
  for (const [teamId, players] of [
    [home.id, ["Heron Keeper", "Heron Back", "Heron Striker"]],
    [away.id, ["Robin Keeper", "Robin Back", "Robin Winger"]],
  ] as const) {
    for (const [index, fullName] of players.entries()) {
      const position = (["GK", "DEF", "FWD"] as const)[index]!;
      const personId = await createUnclaimedPlayer(owner, `${fullName} ${tag}`, position);
      await addMember(teamId, personId, [1, 4, 9][index]!);
    }
  }
  name = `E2E Public Cup ${tag}`;
  slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  match = await createKnockoutTournament(adminUser, name, home.id, away.id);
});

test.afterEach(async () => {
  await deleteTestUser(adminUser).catch(() => {});
  await deleteTestUser(owner).catch(() => {});
});

test("a visitor follows a tournament and sees a goal live", async ({ browser }) => {
  const visitor = await browser.newContext();
  const page = await visitor.newPage();
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  // 1. /tournaments → the upcoming tournament → its tabs
  await page.goto("/tournaments?status=upcoming");
  await page.getByRole("link", { name: new RegExp(name) }).click();
  await expect(page).toHaveURL(new RegExp(`/tournaments/${slug}$`));
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Format" })).toContainText("Knockout");
  await expectNoSidewaysScroll(page);
  const tabs = page.getByRole("navigation", { name: "Tournament sections" });
  await tabs.getByRole("link", { name: "Fixtures" }).click();
  await expect(page).toHaveURL(/tab=fixtures/);
  await expect(
    // the link's name is its content: "Kickoff 15:00 {home} {HOM} v {away} {AWY} …" (step 5.5)
    page.getByRole("link", {
      name: new RegExp(`^Kickoff .*${escapeRe(home.name)}.* v ${escapeRe(away.name)}`),
    }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /^Kickoff .*TBD v TBD/ })).toBeVisible();
  await tabs.getByRole("link", { name: "Results" }).click();
  await expect(page.getByText("No results yet.")).toBeVisible();
  await tabs.getByRole("link", { name: "Teams" }).click();
  await expect(page.getByRole("link", { name: home.name })).toBeVisible();
  await expect(page.getByRole("link", { name: away.name })).toBeVisible();

  // a draft is never public
  const draftSlug = `e2e-secret-draft-${tag}`;
  await createDraftTournament(adminUser, `E2E Secret Draft ${tag}`, draftSlug);
  // (the loading skeleton streams first, as on /teams/[id], so this is the not-found page, not a
  // 404 status)
  await page.goto(`/tournaments/${draftSlug}`);
  await expect(page.getByText("We couldn't find this tournament.")).toBeVisible();

  // 2. The match page before kickoff
  await page.goto(`/matches/${match.semiId}`);
  const score = page.getByRole("region", { name: "Score" });
  await expect(score).toContainText(home.name);
  await expect(page.getByText("Goals and cards show here once the match kicks off.")).toBeVisible();
  await page
    .getByRole("navigation", { name: "Match sections" })
    .getByRole("link", { name: "Lineups" })
    .click();
  await expect(page.getByText("The team sheet isn't in yet.")).toHaveCount(2);
  await page
    .getByRole("navigation", { name: "Match sections" })
    .getByRole("link", { name: "Timeline" })
    .click();
  // the page is listening through Realtime, not polling
  await expect(page.locator("[data-live]")).toHaveAttribute("data-live", "realtime");
  await expectNoSidewaysScroll(page);

  // 3. An admin runs the match on another phone
  const adminContext = await browser.newContext();
  await signInAs(adminContext, adminUser);
  const consolePage = await adminContext.newPage();
  await consolePage.goto(`/admin/matches/${match.semiId}`);
  for (const team of [home, away]) {
    const sheet = consolePage.getByRole("region", { name: new RegExp(team.name) });
    await sheet.getByLabel("Jersey numbers in sheet order").fill("1, 4, 9 ");
    await sheet.getByRole("button", { name: `Save ${team.shortName} sheet` }).click();
    await expect(sheet.getByText("Saved", { exact: true })).toBeVisible();
  }
  await consolePage.getByRole("button", { name: "Start match" }).click();
  await expect(score.getByText("LIVE")).toBeVisible({ timeout: 10_000 });
  await consolePage.getByRole("button", { name: `Goal, ${home.name}`, exact: true }).click();
  await consolePage.getByRole("button", { name: /^9 Heron Striker/ }).click();
  await consolePage.getByRole("button", { name: /^4 Heron Back/ }).click();
  await consolePage.getByRole("button", { name: "Save goal" }).click();

  // the visitor sees the goal without reloading
  await expect(score).toContainText("1–0", { timeout: 10_000 });
  await expect(page.getByRole("list", { name: /Match events/ })).toContainText(
    `Heron Striker ${tag}`,
  );
  await expect(page.getByRole("list", { name: /Match events/ })).toContainText(
    `assist Heron Back ${tag}`,
  );

  // lineups now show both sheets with the scorer's goal
  await page
    .getByRole("navigation", { name: "Match sections" })
    .getByRole("link", { name: "Lineups" })
    .click();
  await expect(
    page.getByRole("list", { name: `${home.name} starters` }).getByRole("listitem"),
  ).toHaveCount(3);
  await expect(page.getByRole("img", { name: "Goal" })).toHaveCount(1);

  // 4. Home: Live now
  await page.goto("/");
  const liveNow = page.getByRole("region", { name: "Live now" });
  await expect(
    liveNow.getByRole("link", {
      name: new RegExp(`^LIVE .*${escapeRe(home.name)}.* 1 – 0 ${escapeRe(away.name)}`),
    }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(`LIVE.*${name}`) }).first()).toBeVisible();
  await expectNoSidewaysScroll(page);

  expect(errors).toEqual([]);
  await adminContext.close();
  await visitor.close();
});

test("with Realtime refused, the match page polls every 15 s instead", async ({ browser }) => {
  const visitor = await browser.newContext();
  const page = await visitor.newPage();
  // the Realtime socket is refused, as when the Free plan's 200 connections are taken
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => ws.close());
  await page.goto(`/matches/${match.semiId}`);
  await expect(page.locator("[data-live]")).toHaveAttribute("data-live", "polling", {
    timeout: 20_000,
  });
  await expect(page.getByText(/this page refreshes every 15 seconds/)).toBeVisible();

  const adminContext = await browser.newContext();
  await signInAs(adminContext, adminUser);
  const consolePage = await adminContext.newPage();
  await consolePage.goto(`/admin/matches/${match.semiId}`);
  for (const team of [home, away]) {
    const sheet = consolePage.getByRole("region", { name: new RegExp(team.name) });
    await sheet.getByLabel("Jersey numbers in sheet order").fill("1, 4, 9 ");
    await sheet.getByRole("button", { name: `Save ${team.shortName} sheet` }).click();
    await expect(sheet.getByText("Saved", { exact: true })).toBeVisible();
  }
  await consolePage.getByRole("button", { name: "Start match" }).click();
  // the next poll picks it up
  await expect(page.getByRole("region", { name: "Score" }).getByText("LIVE")).toBeVisible({
    timeout: 20_000,
  });
  await adminContext.close();
  await visitor.close();
});
