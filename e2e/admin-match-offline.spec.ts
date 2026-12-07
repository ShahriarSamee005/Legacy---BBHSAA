import { expect, test, type Page, type Route } from "@playwright/test";

import {
  addMember,
  createActiveTeamFor,
  createKnockoutTournament,
  createPlayerFor,
  createTestUser,
  createUnclaimedPlayer,
  deleteTestUser,
  makeAdmin,
  matchEvents,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Weak-connection safety (step 3.5; teckstack.md 6.2; plan.md Gate 3). Needs local Supabase. At
// 360 px an admin records events with the phone offline (they wait, Pending sync counts them,
// and they're saved once each when it's back), records one whose answer is lost after the server
// saved it (the retries replay it: still one row), and refreshes the console with a write still
// queued (it's still there afterwards and is sent).

test.describe.configure({ timeout: 180_000 });

const suffix = () => Math.random().toString(36).slice(2, 8);
const letters = () =>
  Array.from({ length: 4 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join(
    "",
  );

let adminUser: TestUser;
let owner: TestUser;
let home: { id: string; name: string; shortName: string };
let away: { id: string; name: string; shortName: string };
let match: { tournamentId: string; semiId: string; finalId: string };

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
  owner = await createTestUser(`E2E Owner ${suffix()}`);
  const ownerPersonId = await createPlayerFor(owner);
  const tag = suffix();
  home = { id: "", name: `E2E Kites ${tag}`, shortName: letters() };
  away = { id: "", name: `E2E Crows ${tag}`, shortName: letters() };
  home.id = await createActiveTeamFor(ownerPersonId, home.name, home.shortName);
  away.id = await createActiveTeamFor(ownerPersonId, away.name, away.shortName);
  const squads: [string, [string, number, "GK" | "DEF" | "MID" | "FWD"][]][] = [
    [
      home.id,
      [
        ["Kite Keeper", 1, "GK"],
        ["Kite Back", 4, "DEF"],
        ["Kite Striker", 9, "FWD"],
      ],
    ],
    [
      away.id,
      [
        ["Crow Keeper", 1, "GK"],
        ["Crow Back", 5, "DEF"],
        ["Crow Winger", 7, "FWD"],
      ],
    ],
  ];
  for (const [teamId, players] of squads) {
    for (const [fullName, jersey, position] of players) {
      const personId = await createUnclaimedPlayer(owner, `${fullName} ${tag}`, position);
      await addMember(teamId, personId, jersey);
    }
  }
  match = await createKnockoutTournament(adminUser, `E2E Offline ${tag}`, home.id, away.id);
});

test.afterEach(async () => {
  await deleteTestUser(adminUser).catch(() => {});
  await deleteTestUser(owner).catch(() => {});
});

const isServerAction = (route: Route) =>
  route.request().method() === "POST" && Boolean(route.request().headers()["next-action"]);

async function record(page: Page, button: string, player: RegExp, saveLabel: string) {
  await page.getByRole("button", { name: button, exact: true }).click();
  await page.getByRole("button", { name: player }).click();
  if (saveLabel === "Save goal") await page.getByRole("button", { name: "No assist" }).click();
  await page.getByRole("button", { name: saveLabel }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("events wait on the phone through a dropped signal and a refresh, and land once", async ({
  browser,
}) => {
  const context = await browser.newContext();
  await signInAs(context, adminUser);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto(`/admin/matches/${match.semiId}`);
  for (const [team, numbers] of [
    [home, "1, 4, 9 "],
    [away, "1, 5, 7 "],
  ] as const) {
    const sheet = page.getByRole("region", { name: new RegExp(team.name) });
    await sheet.getByLabel("Jersey numbers in sheet order").fill(numbers);
    await sheet.getByRole("button", { name: `Save ${team.shortName} sheet` }).click();
    await expect(sheet.getByText("Saved", { exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Start match" }).click();
  await expect(page.getByRole("button", { name: /Match clock/ })).toBeVisible();
  const score = page.getByLabel("Score");
  const header = page.getByRole("banner");
  await expect(header.getByText("Saved")).toBeVisible();

  // 1. Airplane mode: three events wait on the phone
  await context.setOffline(true);
  await expect(page.getByText(/^Offline\. Events wait on this phone/)).toBeVisible();
  await record(page, `Goal, ${home.name}`, /^9 Kite Striker/, "Save goal");
  await record(page, `Yellow, ${away.name}`, /^5 Crow Back/, "Save yellow card");
  await record(page, `Red, ${home.name}`, /^4 Kite Back/, "Save red card");
  await expect(header.getByRole("button", { name: /Pending sync: 3 waiting/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Waiting to save:/ })).toHaveCount(3);
  await expect(score).toContainText("0 – 0"); // the score is the server's
  expect(await matchEvents(match.semiId)).toHaveLength(0);

  // back online: all three are saved, once each
  await context.setOffline(false);
  await expect(header.getByText("Saved")).toBeVisible({ timeout: 20_000 });
  await expect(score).toContainText("1 – 0");
  await expect(page.getByRole("button", { name: /^Waiting to save:/ })).toHaveCount(0);
  expect((await matchEvents(match.semiId)).map((event) => event.type)).toEqual([
    "goal",
    "yellow_card",
    "red_card",
  ]);

  // 2. The server saves a goal but the answer is lost: the retries replay it, no second row
  let lost = 0;
  await page.route("**/admin/matches/**", async (route) => {
    if (!isServerAction(route)) return route.continue();
    lost += 1;
    await route.fetch(); // reaches the server…
    await route.abort("connectionreset"); // …but the phone never hears back
  });
  await record(page, `Goal, ${away.name}`, /^7 Crow Winger/, "Save goal");
  await expect(header.getByRole("button", { name: /Pending sync: 1 waiting/ })).toBeVisible();
  await expect.poll(() => lost, { timeout: 15_000 }).toBeGreaterThanOrEqual(2);
  await page.unrouteAll({ behavior: "wait" });
  await header.getByRole("button", { name: /Pending sync/ }).click();
  await expect(header.getByText("Saved")).toBeVisible({ timeout: 20_000 });
  await expect(score).toContainText("1 – 1");
  expect((await matchEvents(match.semiId)).filter((event) => event.type === "goal")).toHaveLength(
    2,
  );

  // 3. A refresh with a write still queued: it's still there, then it's sent
  await page.route("**/admin/matches/**", (route) =>
    isServerAction(route) ? route.abort("internetdisconnected") : route.continue(),
  );
  await record(page, `Yellow, ${home.name}`, /^9 Kite Striker/, "Save yellow card");
  await expect(page.getByRole("button", { name: /^Waiting to save:/ })).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole("button", { name: /^Waiting to save:.*Yellow card/ })).toHaveCount(1);
  await page.unrouteAll({ behavior: "wait" });
  await page
    .getByRole("banner")
    .getByRole("button", { name: /Pending sync/ })
    .click();
  await expect(page.getByRole("banner").getByText("Saved")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: /^Waiting to save:/ })).toHaveCount(0);
  expect(await matchEvents(match.semiId)).toHaveLength(5);

  expect(errors).toEqual([]);
  await context.close();
});
