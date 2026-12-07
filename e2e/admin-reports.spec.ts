import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import sharp from "sharp";

import {
  accountState,
  createPlayerFor,
  createTestUser,
  deletePerson,
  deleteTestUser,
  localRead,
  makeAdmin,
  runLocalSql,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Profile reports (step 5.1; prd.md A10, appflow.md 13, design.md 10.6, 11.4). Needs local
// Supabase. A reporter, a reported player (with a photo) and an admin, each in their own browser
// context at 360 px.

test.describe.configure({ timeout: 90_000 });

const suffix = () => Math.random().toString(36).slice(2, 8);

let adminUser: TestUser;
let reporter: TestUser;
let target: TestUser;
let targetPersonId: string;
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

type ReportRow = { reason: string; status: string; action_taken: string | null };
const reportsOn = (personId: string) =>
  localRead<ReportRow[]>(
    `profile_reports?person_id=eq.${personId}&select=reason,status,action_taken&order=reason`,
  );

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
  cleanupPeople.push(await createPlayerFor(adminUser));
  reporter = await createTestUser(`E2E Reporter ${suffix()}`);
  cleanupPeople.push(await createPlayerFor(reporter));
  target = await createTestUser(`E2E Reported ${suffix()}`);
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
  for (const user of [target, reporter, adminUser]) await deleteTestUser(user).catch(() => {});
});

test("a player reports a profile once; the admin dismisses it", async ({ page, browser }) => {
  // visitors and the player himself get no Report
  await page.goto(`/players/${targetPersonId}`);
  await expect(page.getByRole("heading", { level: 1, name: target.fullName })).toBeVisible();
  await expect(page.getByRole("button", { name: `More for ${target.fullName}` })).toHaveCount(0);
  const [targetContext, self] = await signedIn(browser, target);
  await self.goto(`/players/${targetPersonId}`);
  await expect(self.getByRole("link", { name: "Edit" })).toBeVisible();
  await expect(self.getByRole("button", { name: `More for ${target.fullName}` })).toHaveCount(0);
  await targetContext.close();

  // the reporter: reason required, then sent; the menu then says Reported
  // (the menu opens with Enter: in dev, Next's dev-tools button covers the top-right corner)
  const [reporterContext, player] = await signedIn(browser, reporter);
  const errors = collectErrors(player);
  await player.goto(`/players/${targetPersonId}`);
  await player.getByRole("button", { name: `More for ${target.fullName}` }).press("Enter");
  await player.getByRole("menuitem", { name: "Report profile" }).click();
  const dialog = player.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: `Report ${target.fullName}'s profile` }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Send report" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Pick a reason.");
  await dialog.getByRole("radio", { name: "Fake or pretending to be someone" }).click();
  await dialog.getByLabel("Note (optional)").fill("  Not the real player  ");
  await dialog.getByRole("button", { name: "Send report" }).click();
  await expect(dialog.getByText("Thanks, an admin will review this.")).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden();
  await player.getByRole("button", { name: `More for ${target.fullName}` }).press("Enter");
  await expect(
    player.getByRole("menuitem", { name: "Reported. An admin will review it." }),
  ).toBeDisabled();
  await player.keyboard.press("Escape");
  expect(await reportsOn(targetPersonId)).toEqual([
    { reason: "fake_or_impersonation", status: "open", action_taken: null },
  ]);
  const scrolls = await player.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(scrolls).toBe(false);
  expect(errors).toEqual([]);

  // the admin: tile → queue → drawer → Dismiss
  const [adminContext, admin] = await signedIn(browser, adminUser);
  const adminErrors = collectErrors(admin);
  await admin.goto("/admin");
  await admin.getByRole("link", { name: /Open reports/ }).click();
  await expect(admin).toHaveURL(/\/admin\/reports$/);
  await expect(admin.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
  await admin.getByRole("button", { name: `Open the reports on ${target.fullName}` }).click();
  const drawer = admin.getByRole("dialog", { name: target.fullName });
  await expect(drawer.getByText("Not the real player")).toBeVisible();
  await expect(drawer.getByText(reporter.email, { exact: false })).toBeVisible();
  await expect(drawer.getByText(`Claimed by ${target.email}`)).toBeVisible();
  await expect(drawer.getByText("No match history")).toBeVisible();
  await drawer.getByRole("button", { name: "Dismiss reports" }).click();
  const confirm = admin.getByRole("dialog", { name: `Dismiss the reports on ${target.fullName}?` });
  await confirm.getByLabel("Reason").fill("Checked with the team: it's him");
  await confirm.getByRole("button", { name: "Dismiss reports" }).click();
  await expect(confirm).toBeHidden();
  await expect(drawer).toBeHidden();
  await expect(
    admin.getByRole("button", { name: `Open the reports on ${target.fullName}` }),
  ).toHaveCount(0);
  expect(await reportsOn(targetPersonId)).toEqual([
    { reason: "fake_or_impersonation", status: "dismissed", action_taken: "dismissed" },
  ]);
  expect(adminErrors).toEqual([]);

  // once dismissed, the reporter may report again
  await player.reload();
  await player.getByRole("button", { name: `More for ${target.fullName}` }).press("Enter");
  await expect(player.getByRole("menuitem", { name: "Report profile" })).toBeEnabled();

  await reporterContext.close();
  await adminContext.close();
});

test("Remove photo closes only the photo report; delete closes the rest", async ({ browser }) => {
  runLocalSql(`
    insert into public.profile_reports (person_id, reported_by, reason, note) values
      ('${targetPersonId}', '${reporter.id}', 'inappropriate_photo', 'Rude photo'),
      ('${targetPersonId}', '${adminUser.id}', 'fake_or_impersonation', null);
  `);
  const [context, admin] = await signedIn(browser, adminUser);
  await admin.goto("/admin/reports");
  await admin.getByRole("button", { name: `Open the reports on ${target.fullName}` }).click();
  const drawer = admin.getByRole("dialog", { name: target.fullName });
  await expect(drawer.getByRole("heading", { name: "2 open reports" })).toBeVisible();

  await drawer.getByRole("button", { name: "Remove photo" }).click();
  let confirm = admin.getByRole("dialog", { name: `Remove ${target.fullName}'s photo?` });
  await expect(confirm.getByText("The open photo report is closed.")).toBeVisible();
  await expect(confirm.getByText("Reports for other reasons stay open.")).toBeVisible();
  await confirm.getByLabel("Reason").fill("Rude photo");
  await confirm.getByRole("button", { name: "Remove photo" }).click();
  await expect(confirm).toBeHidden();
  // the drawer stays open with the fake report; the photo is gone
  await expect(drawer.getByRole("heading", { name: "1 open report" })).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Remove photo" })).toHaveCount(0);
  expect(await reportsOn(targetPersonId)).toEqual([
    { reason: "fake_or_impersonation", status: "open", action_taken: null },
    { reason: "inappropriate_photo", status: "actioned", action_taken: "photo_removed" },
  ]);

  await drawer.getByRole("button", { name: "Delete profile + block email" }).click();
  confirm = admin.getByRole("dialog", { name: `Delete ${target.fullName}'s profile?` });
  await expect(confirm.getByText("Its open report is closed.")).toBeVisible();
  await confirm.getByLabel("Reason").fill("Fake profile");
  await confirm.getByLabel("Type DELETE to confirm").fill("DELETE");
  await confirm.getByRole("button", { name: "Delete profile" }).click();
  await expect(confirm).toBeHidden();
  await expect(drawer).toBeHidden();
  await expect(
    admin.getByRole("button", { name: `Open the reports on ${target.fullName}` }),
  ).toHaveCount(0);
  expect(await reportsOn(targetPersonId)).toEqual([
    { reason: "fake_or_impersonation", status: "actioned", action_taken: "profile_deleted" },
    { reason: "inappropriate_photo", status: "actioned", action_taken: "photo_removed" },
  ]);
  expect(await accountState(target)).toMatchObject({ status: "blocked", blocklisted: true });
  await context.close();
});

test("Delete is disabled for a profile with match history", async ({ browser }) => {
  // Arif Rahman (local seed) played the Founders Cup 2025
  const [context, admin] = await signedIn(browser, adminUser);
  await admin.goto(`/admin/people?q=${encodeURIComponent("Arif Rahman")}`);
  await admin.getByRole("button", { name: "Moderate Arif Rahman" }).click();
  const item = admin.getByRole("menuitem", { name: /Delete profile \+ block email/ });
  await expect(item).toHaveAttribute("aria-disabled", "true");
  await expect(item).toContainText("Has match history: use Unlink and block");
  await context.close();
});
