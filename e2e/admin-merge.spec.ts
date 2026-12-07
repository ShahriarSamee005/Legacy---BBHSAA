import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import {
  addMember,
  createActiveTeamFor,
  createPlayerFor,
  createTestUser,
  createUnclaimedPlayer,
  deletePerson,
  deleteTestUser,
  localRead,
  makeAdmin,
  setTeamCaptain,
  teamMembers,
  teamState,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Merge people (step 5.2; prd.md A6, appflow.md 13e, design.md 11.4). Needs local Supabase. The
// usual case: a captain added "Rahim" to his squad before Rahim signed up and made his own ID.

test.describe.configure({ timeout: 90_000 });

const suffix = () => Math.random().toString(36).slice(2, 8);
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

let adminUser: TestUser;
let player: TestUser;
let playerPersonId: string;
const cleanupPeople: string[] = [];

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

async function signedIn(browser: Browser, user: TestUser): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await signInAs(context, user);
  return [context, await context.newPage()];
}

/** Opens the person's row menu on /admin/people and picks Merge… */
async function openMerge(page: Page, name: string) {
  await page.goto(`/admin/people?q=${encodeURIComponent(name)}`);
  await page
    .getByRole("button", { name: new RegExp(`^(Moderate|More for) ${escape(name)}$`) })
    .click();
  await page.getByRole("menuitem", { name: "Merge…" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Merge ${name}` })).toBeVisible();
}

async function pickSecond(page: Page, name: string) {
  await page.getByLabel("Who is the same person?").fill(name);
  // the exact name, not "{name} (added)"
  await page
    .getByRole("option", { name: new RegExp(escape(name)) })
    .filter({ hasNotText: `${name} (` })
    .click();
  await expect(page.getByRole("radiogroup", { name: "Which profile to keep" })).toBeVisible();
}

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
  cleanupPeople.push(await createPlayerFor(adminUser));
  player = await createTestUser(`E2E Rahim ${suffix()}`);
  playerPersonId = await createPlayerFor(player);
  cleanupPeople.push(playerPersonId);
});

test.afterEach(async () => {
  await deleteTestUser(player).catch(() => {});
  await deleteTestUser(adminUser).catch(() => {});
  for (const id of cleanupPeople.splice(0)) await deletePerson(id).catch(() => {});
});

test("an admin merges the captain-added profile into the player's own ID", async ({ browser }) => {
  const adminPersonId = cleanupPeople[0]!;
  const teamName = `E2E Merge FC ${suffix()}`;
  const teamId = await createActiveTeamFor(adminPersonId, teamName, "EMF");
  const duplicateName = `${player.fullName} (added)`;
  const duplicateId = await createUnclaimedPlayer(adminUser, duplicateName, "DEF");
  cleanupPeople.push(duplicateId);
  await addMember(teamId, duplicateId, 6);
  await setTeamCaptain(teamId, duplicateId);

  const [context, page] = await signedIn(browser, adminUser);
  const errors = collectErrors(page);
  await openMerge(page, duplicateName);
  await pickSecond(page, player.fullName);

  // the claimed profile is suggested as the one to keep
  const keep = page.getByRole("radio", { name: "Keep this one" });
  await expect(keep.nth(1)).toBeChecked();
  await expect(page.getByText("Merged in, then removed")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: `What moves to ${player.fullName}` }),
  ).toBeVisible();
  await expect(
    page.getByText(`1 team membership, including his place in ${teamName}`),
  ).toBeVisible();
  await expect(page.getByText("Captain of 1 team")).toBeVisible();
  await expect(page.getByText(`${duplicateName} is then removed everywhere.`)).toBeVisible();

  // switching the choice flips the preview (the URL carries it); then back
  await keep.nth(0).click();
  await expect(page).toHaveURL(new RegExp(`keep=${duplicateId}`));
  await expect(page.getByRole("heading", { name: `What moves to ${duplicateName}` })).toBeVisible();
  await expect(
    page.getByText(`His login (${player.email}) moves to the kept profile`),
  ).toBeVisible();
  await page.getByRole("radio", { name: "Keep this one" }).nth(1).click();
  await expect(
    page.getByRole("heading", { name: `What moves to ${player.fullName}` }),
  ).toBeVisible();

  // reason and the typed word
  const merge = page.getByRole("button", { name: `Merge into ${player.fullName}` });
  await expect(merge).toBeDisabled();
  await page.getByLabel("Type MERGE to confirm").fill("MERGE");
  await merge.click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Give a reason (at least 3 characters)." }),
  ).toBeVisible();
  await page.getByLabel("Reason").fill("Same player: added by his captain, then signed up");
  await merge.click();

  // the kept profile opens, with the team; the duplicate is gone
  await expect(page).toHaveURL(new RegExp(`/players/${playerPersonId}$`));
  await expect(page.getByRole("heading", { level: 1, name: player.fullName })).toBeVisible();
  await expect(page.getByRole("link", { name: teamName }).first()).toBeVisible();
  expect(errors).toEqual([]); // before the 404 below, which logs its own resource error
  expect((await page.goto(`/players/${duplicateId}`))?.status()).toBe(404);

  const members = await teamMembers(teamId);
  expect(members.map((m) => [m.person_id, m.jersey_number, m.left_at])).toEqual([
    [playerPersonId, 6, null],
  ]);
  expect((await teamState(teamId)).captain_person_id).toBe(playerPersonId);
  const [dropped] = await localRead<{ deleted_at: string | null; delete_reason: string }[]>(
    `people?id=eq.${duplicateId}&select=deleted_at,delete_reason`,
  );
  expect(dropped?.deleted_at).not.toBeNull();
  expect(dropped?.delete_reason).toBe(`Merged into ${player.fullName}`);
  await context.close();
});

test("two claimed profiles can't be merged", async ({ browser }) => {
  const other = await createTestUser(`E2E Other ${suffix()}`);
  cleanupPeople.push(await createPlayerFor(other));
  try {
    const [context, page] = await signedIn(browser, adminUser);
    await openMerge(page, other.fullName);
    await pickSecond(page, player.fullName);
    await expect(
      page.getByRole("alert").filter({ hasText: "Both profiles are claimed" }),
    ).toBeVisible();
    await expect(page.getByLabel("Type MERGE to confirm")).toBeDisabled();
    await expect(page.getByRole("button", { name: /^Merge into / })).toBeDisabled();
    const scrolls = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(scrolls).toBe(false);
    await context.close();
  } finally {
    await deleteTestUser(other).catch(() => {});
  }
});

test("non-admins get a 404 on the merge and edit pages", async ({ browser }) => {
  const [context, page] = await signedIn(browser, player);
  expect((await page.goto(`/admin/people/merge?drop=${playerPersonId}`))?.status()).toBe(404);
  expect((await page.goto(`/admin/people/${playerPersonId}/edit`))?.status()).toBe(404);
  await context.close();
});

test("the merge and edit pages open for a local seed person (non-version-4 id)", async ({
  browser,
}) => {
  // Arif Rahman's seed id (supabase/seed.sql) isn't a version-4 uuid; it used to be a 404 here
  const arif = "5eed0000-0000-0000-0000-000000000003";
  const [context, page] = await signedIn(browser, adminUser);
  await page.goto(`/admin/people/merge?drop=${arif}`);
  await expect(page.getByRole("heading", { level: 1, name: "Merge Arif Rahman" })).toBeVisible();
  await page.goto(`/admin/people/${arif}/edit`);
  await expect(page.getByRole("heading", { level: 1, name: "Edit Arif Rahman" })).toBeVisible();
  await context.close();
});
