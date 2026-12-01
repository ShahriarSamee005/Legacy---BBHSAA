import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import sharp from "sharp";

import {
  accountState,
  createPlayerFor,
  createTestUser,
  deletePerson,
  deleteTestUser,
  makeAdmin,
  photoFiles,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Admin basics (step 1.8, prd.md 6.5, appflow.md 13b/13d, plan.md Gate 1). Needs local Supabase.
// Each test has an admin and a target player, each in their own browser context.

test.describe.configure({ timeout: 60_000 });

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

const suffix = () => Math.random().toString(36).slice(2, 8);

let adminUser: TestUser;
let target: TestUser;
let targetPersonId: string;
const cleanupPeople: string[] = [];

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
  target = await createTestUser(`E2E Target ${suffix()}`);
  const photo = await sharp({
    create: { width: 400, height: 500, channels: 3, background: "#2460a8" },
  })
    .webp()
    .toBuffer();
  targetPersonId = await createPlayerFor(target, { photo });
  cleanupPeople.push(targetPersonId);
});

test.afterEach(async () => {
  for (const id of cleanupPeople.splice(0)) await deletePerson(id).catch(() => {});
  await deleteTestUser(target).catch(() => {});
  await deleteTestUser(adminUser).catch(() => {});
});

async function signedIn(browser: Browser, user: TestUser): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await signInAs(context, user);
  return [context, await context.newPage()];
}

/** Opens the target's row menu on /admin/people (searching by name) and picks an action. */
async function moderate(page: Page, action: string) {
  await page.goto(`/admin/people?q=${encodeURIComponent(target.fullName)}`);
  await page.getByRole("button", { name: `Moderate ${target.fullName}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
  return page.getByRole("dialog");
}

test("non-admins and visitors get a 404 on /admin", async ({ page, browser }) => {
  for (const path of ["/admin", "/admin/people", "/admin/blocked"]) {
    expect((await page.goto(path))?.status(), `visitor ${path}`).toBe(404);
  }
  const [context, player] = await signedIn(browser, target);
  for (const path of ["/admin", "/admin/people", "/admin/blocked"]) {
    expect((await player.goto(path))?.status(), `player ${path}`).toBe(404);
  }
  await player.goto("/me");
  await expect(player.getByRole("link", { name: "Admin" })).toHaveCount(0);
  await context.close();
});

test("an admin sees the Admin link, the overview and the people list", async ({ browser }) => {
  cleanupPeople.push(await createPlayerFor(adminUser)); // admins have a football ID too
  const [context, page] = await signedIn(browser, adminUser);
  const errors = collectErrors(page);
  await page.goto("/me");
  await page.getByRole("link", { name: "Admin" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { level: 1, name: "Admin" })).toBeVisible();
  await expect(page.getByRole("link", { name: /People/ }).first()).toBeVisible();

  await page.goto(`/admin/people?q=${encodeURIComponent(target.fullName)}`);
  await expect(page.getByRole("link", { name: target.fullName })).toBeVisible();
  await expect(page.getByText(target.email)).toBeVisible(); // admins see the account email
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
  expect(errors).toEqual([]);
  await context.close();
});

test("Remove photo: the files are deleted and the profile stays", async ({ browser }) => {
  expect(await photoFiles(targetPersonId)).toHaveLength(1);
  const [context, page] = await signedIn(browser, adminUser);
  const dialog = await moderate(page, "Remove photo");
  await expect(dialog.getByText("The profile stays; the card shows the silhouette.")).toBeVisible();

  // a reason is required
  await dialog.getByRole("button", { name: "Remove photo" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Give a reason (at least 3 characters).");
  await dialog.getByLabel("Reason").fill("Not a photo of a person");
  await dialog.getByRole("button", { name: "Remove photo" }).click();
  await expect(dialog).toBeHidden();

  expect(await photoFiles(targetPersonId)).toHaveLength(0);
  await page.goto(`/players/${targetPersonId}`);
  await expect(page.getByRole("heading", { level: 1, name: target.fullName })).toBeVisible();
  await context.close();
});

test("Delete profile + block email, then Unblock: the player starts fresh", async ({ browser }) => {
  const [adminContext, page] = await signedIn(browser, adminUser);
  const [targetContext, player] = await signedIn(browser, target);
  await player.goto("/me");
  await expect(player.getByRole("heading", { name: "My profile" })).toBeVisible();

  const dialog = await moderate(page, "Delete profile + block email");
  await expect(dialog.getByText(new RegExp(`${target.email} can't sign in again`))).toBeVisible();
  await dialog.getByLabel("Reason").fill("Fake profile");
  const confirm = dialog.getByRole("button", { name: "Delete profile" });
  await expect(confirm).toBeDisabled(); // typed confirmation first (design.md 10.6)
  await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
  await confirm.click();
  await expect(dialog).toBeHidden();

  // gone everywhere
  await expect(page.getByRole("link", { name: target.fullName })).toHaveCount(0);
  expect((await page.goto(`/players/${targetPersonId}`))?.status()).toBe(404);
  expect(await accountState(target)).toMatchObject({ status: "blocked", blocklisted: true });

  // The player keeps browsing with the bottom nav only, the way a phone user does. Within a
  // minute (the proxy re-checks the account at most every 60 s, appflow.md 13c) their next tap
  // reaches the server and signs them out; clearing the check's cookie stands in for the wait.
  // In a production build this failed while the nav links used prefetch={true}: taps were served
  // from the browser's 5-minute copy and never reached the proxy (step 1.9a).
  // (links are activated with Enter: in dev, Next's dev-tools button covers the Home tab)
  const nav = player.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Players" }).press("Enter");
  await expect(player).toHaveURL(/\/players$/); // still inside the minute: browsing works
  await targetContext.clearCookies({ name: "legacy-account-status" });
  await nav.getByRole("link", { name: "Home" }).press("Enter");
  await expect(player).toHaveURL(/\/login\?blocked=admin$/);
  await expect(player.getByRole("heading", { name: "This account can't be used" })).toBeVisible();
  expect(await player.content()).not.toContain("Fake profile"); // the reason is never shown

  // /admin/blocked lists it with the deleted profile; Unblock needs a reason
  await page.goto("/admin/blocked");
  const row = page.getByRole("listitem").filter({ hasText: target.email });
  await expect(row.getByText("(deleted)")).toBeVisible();
  await row.getByRole("button", { name: `Unblock ${target.email}` }).click();
  const unblock = page.getByRole("dialog");
  await unblock.getByLabel("Reason").fill("Sorted out with the player");
  await unblock.getByRole("button", { name: "Unblock" }).click();
  await expect(unblock).toBeHidden();
  await expect(page.getByText(target.email)).toHaveCount(0);
  expect(await accountState(target)).toMatchObject({ status: "active", blocklisted: false });

  // signing in again works, and onboarding lets them create a new football ID
  await signInAs(targetContext, target);
  await player.goto("/me");
  await expect(player).toHaveURL(/\/onboarding$/);
  await expect(
    player.getByRole("heading", { name: "Has someone already added you?" }),
  ).toBeVisible();
  await player.getByRole("link", { name: "Create my football ID" }).click();
  await expect(player.getByRole("heading", { name: "Create your football ID" })).toBeVisible();

  await adminContext.close();
  await targetContext.close();
});

test("Unlink + block email: the profile stays as unclaimed", async ({ browser }) => {
  const [context, page] = await signedIn(browser, adminUser);
  const dialog = await moderate(page, "Unlink + block email");
  await expect(
    dialog.getByText("The profile stays, back to unclaimed, so the real player can claim it."),
  ).toBeVisible();
  await dialog.getByLabel("Reason").fill("Claimed by the wrong person");
  await dialog.getByRole("button", { name: "Unlink and block" }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByRole("listitem").filter({ hasText: target.fullName });
  await expect(row.getByText("Unclaimed")).toBeVisible();
  expect((await page.goto(`/players/${targetPersonId}`))?.status()).toBe(200);
  expect(await accountState(target)).toMatchObject({ status: "blocked", blocklisted: true });
  await context.close();
});

test("an admin's own row and other admins' rows have no Moderate menu", async ({ browser }) => {
  await makeAdmin(target);
  const [context, page] = await signedIn(browser, adminUser);
  await page.goto(`/admin/people?q=${encodeURIComponent(target.fullName)}`);
  const row = page.getByRole("listitem").filter({ hasText: target.fullName });
  await expect(row.getByText("Admin", { exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: /^Moderate/ })).toHaveCount(0);
  await context.close();
});
