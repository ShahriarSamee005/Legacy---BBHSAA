import { expect, test, type Browser, type Page } from "@playwright/test";

import {
  addMember,
  createActiveTeamFor,
  createKnockoutTournament,
  createPlayerFor,
  createTestUser,
  createUnclaimedPlayer,
  deleteTestUser,
  makeAdmin,
  matchState,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Match console (step 3.4; appflow.md 8; design.md 10.7, 11.4). Needs local Supabase. An admin
// runs a knockout semi-final from Today's matches at 360 px: both sheets (one with a quick-added
// player), kickoff, a goal with an assist, an own goal, a card that's undone, full time with
// penalties, saves, a sub who didn't play and both awards; the winner moves into the final; then
// a reopen takes it back out. Non-admins get a 404.

test.describe.configure({ timeout: 180_000 });

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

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
let tournamentName: string;
let tag: string;

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
  owner = await createTestUser(`E2E Owner ${suffix()}`);
  const ownerPersonId = await createPlayerFor(owner);
  tag = suffix();
  home = { id: "", name: `E2E Hawks ${tag}`, shortName: letters() };
  away = { id: "", name: `E2E Owls ${tag}`, shortName: letters() };
  home.id = await createActiveTeamFor(ownerPersonId, home.name, home.shortName);
  away.id = await createActiveTeamFor(ownerPersonId, away.name, away.shortName);
  const squads: [string, [string, number, "GK" | "DEF" | "MID" | "FWD"][]][] = [
    [
      home.id,
      [
        ["Hawk Keeper", 1, "GK"],
        ["Hawk Back", 4, "DEF"],
        ["Hawk Striker", 9, "FWD"],
      ],
    ],
    [
      away.id,
      [
        ["Owl Keeper", 1, "GK"],
        ["Owl Back", 5, "DEF"],
        ["Owl Winger", 7, "FWD"],
        ["Owl Sub", 12, "MID"],
      ],
    ],
  ];
  for (const [teamId, players] of squads) {
    for (const [fullName, jersey, position] of players) {
      const personId = await createUnclaimedPlayer(owner, `${fullName} ${tag}`, position);
      await addMember(teamId, personId, jersey);
    }
  }
  tournamentName = `E2E Knockout ${tag}`;
  match = await createKnockoutTournament(adminUser, tournamentName, home.id, away.id);
});

test.afterEach(async () => {
  // the admin first: their cleanup removes the tournament and its matches, which point at the
  // owner's players and teams
  await deleteTestUser(adminUser).catch(() => {});
  await deleteTestUser(owner).catch(() => {});
});

async function pageAs(browser: Browser, user: TestUser) {
  const context = await browser.newContext();
  await signInAs(context, user);
  return context.newPage();
}

test("a non-admin gets a 404 on the console, and an unknown match is a 404", async ({
  browser,
}) => {
  const ownerPage = await pageAs(browser, owner);
  expect((await ownerPage.goto(`/admin/matches/${match.semiId}`))?.status()).toBe(404);
  const adminPage = await pageAs(browser, adminUser);
  expect(
    (await adminPage.goto("/admin/matches/00000000-0000-4000-8000-000000000000"))?.status(),
  ).toBe(404);
  await expect(adminPage.getByText("We couldn't find this match.")).toBeVisible();
});

test("an admin runs a knockout match from sheets to a reopen", async ({ browser }) => {
  const page = await pageAs(browser, adminUser);
  const errors = collectErrors(page);

  // Today's matches on the admin home opens the console
  await page.goto("/admin");
  const today = page.getByRole("region", { name: "Today's matches" });
  await today.getByRole("link", { name: new RegExp(home.shortName) }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/matches/${match.semiId}$`));
  // full screen: no bottom nav
  await expect(page.getByRole("navigation", { name: /main/i })).toHaveCount(0);
  await expectNoSidewaysScroll(page);

  // 1. Team sheets: the home sheet needs a quick add for number 23
  const homeSheet = page.getByRole("region", { name: new RegExp(home.name) });
  await homeSheet.getByLabel("Jersey numbers in sheet order").fill("1, 4, 9, 23 ");
  await expect(homeSheet.getByText("Not in the squad")).toBeVisible();
  await homeSheet.getByRole("button", { name: "Quick add" }).click();
  // random words, so the duplicate check finds nobody (whatever local data exists) and the sheet
  // closes on the first tap
  await page.getByLabel("Full name").fill(`Qx${letters()} Zq${letters()}`);
  await page.getByRole("radio", { name: /MID/ }).click();
  await page.getByRole("button", { name: "Add to the squad" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(homeSheet.getByText("Not in the squad")).toHaveCount(0);
  // 3 on the field: the fourth number is the one sub
  await expect(homeSheet.getByRole("list", { name: /subs$/ }).getByRole("listitem")).toHaveCount(1);
  await homeSheet.getByRole("button", { name: `Save ${home.shortName} sheet` }).click();
  await expect(homeSheet.getByText("Saved", { exact: true })).toBeVisible();

  const awaySheet = page.getByRole("region", { name: new RegExp(away.name) });
  await awaySheet.getByLabel("Jersey numbers in sheet order").fill("1, 5, 7, 12 ");
  await awaySheet.getByRole("button", { name: `Save ${away.shortName} sheet` }).click();
  await expect(awaySheet.getByText("Saved", { exact: true })).toBeVisible();
  await expectNoSidewaysScroll(page);

  // 2. Kickoff
  await page.getByRole("button", { name: "Start match" }).click();
  await expect(page.getByRole("button", { name: /Match clock/ })).toBeVisible();
  const score = page.getByLabel("Score");

  // 3. A home goal with an assist
  await page.getByRole("button", { name: `Goal, ${home.name}`, exact: true }).click();
  await page.getByRole("button", { name: /^9 Hawk Striker/ }).click();
  await page.getByRole("button", { name: /^4 Hawk Back/ }).click();
  await page.getByRole("button", { name: "Save goal" }).click();
  await expect(score).toContainText("1 – 0");

  // an own goal by a home player counts for the away team
  await page.getByRole("button", { name: `Own goal, ${home.name}` }).click();
  await page.getByRole("button", { name: /^4 Hawk Back/ }).click();
  await page.getByRole("button", { name: "Save own goal" }).click();
  await expect(score).toContainText("1 – 1");

  // a red card, undone
  await page.getByRole("button", { name: `Red, ${away.name}` }).click();
  await page.getByRole("button", { name: /^7 Owl Winger/ }).click();
  await page.getByRole("button", { name: "Save red card" }).click();
  await expect(page.getByRole("button", { name: /Edit: .*Red card/ })).toBeVisible();
  await page.getByRole("button", { name: "Undo last event" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: /Edit: .*Red card/ })).toHaveCount(0);
  await expect(score).toContainText("1 – 1");
  await expectNoSidewaysScroll(page);

  // 4. Full time: level knockout, so penalties
  await page.getByRole("button", { name: "End match" }).click();
  await expect(page).toHaveURL(/view=fulltime/);
  const confirm = page.getByRole("button", { name: "Confirm full time" });
  await expect(confirm).toBeDisabled();
  await page.getByLabel("The score matches the paper sheet").check();
  await page.getByLabel(`${home.shortName} penalties`).fill("4");
  await page.getByLabel(`${away.shortName} penalties`).fill("3");
  await page.getByLabel(/Hawk Keeper/).fill("3");
  await page.getByRole("switch", { name: /Owl Sub .* played/ }).click();
  await page
    .getByRole("combobox", { name: "Man of the Match", exact: true })
    .selectOption({ label: `9 · Hawk Striker ${tag} (${home.shortName})` });
  await page
    .getByRole("combobox", { name: "Best Defender of the Match", exact: true })
    .selectOption({ label: `5 · Owl Back ${tag} (${away.shortName})` });
  await expectNoSidewaysScroll(page);
  await expect(confirm).toBeEnabled();
  await confirm.click();

  // 5. Finished: home won on penalties and moves into the final as the home team
  await expect(page.getByText(`${home.name} won on penalties.`)).toBeVisible();
  await expect(page.getByText("Penalties 4 – 3")).toBeVisible();
  await expect(page.getByText(/Owl Sub .* didn't come on|Didn't come on: Owl Sub/)).toBeVisible();
  const semi = await matchState(match.semiId);
  expect([semi.status, semi.home_pens, semi.away_pens, semi.winner_team_id]).toEqual([
    "finished",
    4,
    3,
    home.id,
  ]);
  expect((await matchState(match.finalId)).home_team_id).toBe(home.id);

  // 6. Reopen with a reason: back to live, and the final's home slot is TBD again
  await page.getByRole("button", { name: "Reopen match" }).click();
  await page.getByLabel("Reason").fill("Wrong scorer on the first goal");
  await page.getByRole("dialog").getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByRole("button", { name: "End match" })).toBeVisible();
  expect((await matchState(match.semiId)).status).toBe("live");
  expect((await matchState(match.finalId)).home_team_id).toBeNull();

  // the builder links back to the console
  await page.goto(`/admin/tournaments/${match.tournamentId}?step=fixtures`);
  await expect(page.getByRole("link", { name: "Open console" }).first()).toBeVisible();

  expect(errors).toEqual([]);
});
