import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import {
  createPlayerFor,
  createTestUser,
  deleteTestUser,
  localRead,
  makeAdmin,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Admins (step 5.4; appflow.md 13f, schema.md 6 admin_set_admin). Needs local Supabase. The
// last-admin rule is proven in pgTAP 062 (other local admins make it untestable here).

test.describe.configure({ timeout: 90_000 });

const suffix = () => Math.random().toString(36).slice(2, 8);

let adminUser: TestUser;
let player: TestUser;

async function signedIn(browser: Browser, user: TestUser): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await signInAs(context, user);
  return [context, await context.newPage()];
}

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
  await createPlayerFor(adminUser);
  player = await createTestUser(`E2E Helper ${suffix()}`);
  await createPlayerFor(player);
});

test.afterEach(async () => {
  await deleteTestUser(player).catch(() => {});
  await deleteTestUser(adminUser).catch(() => {});
});

test("an admin grants admin, the new admin sees it, then the first one steps down", async ({
  browser,
}) => {
  const [adminContext, admin] = await signedIn(browser, adminUser);
  const errors: string[] = [];
  admin.on("pageerror", (err) => errors.push(err.message));
  await admin.goto("/admin/admins");
  await expect(admin.getByRole("heading", { level: 1, name: "Admins" })).toBeVisible();
  const me = admin.getByRole("listitem").filter({ hasText: adminUser.fullName });
  await expect(me.getByText("You", { exact: true })).toBeVisible();

  // Grant: find the player, check his login, give a reason
  await admin.getByLabel("Find a player who has signed in").fill(player.fullName);
  await admin.getByRole("option", { name: new RegExp(player.fullName) }).click();
  await expect(admin.getByText(player.email)).toBeVisible();
  await admin.getByRole("button", { name: "Grant admin" }).click();
  const grant = admin.getByRole("dialog", { name: `Make ${player.fullName} an admin?` });
  await grant.getByLabel("Reason").fill("Helps run the Alumni Cup");
  await grant.getByRole("button", { name: "Grant admin" }).click();
  await expect(grant).toBeHidden();
  await expect(admin.getByRole("listitem").filter({ hasText: player.fullName })).toBeVisible();
  const [row] = await localRead<{ is_admin: boolean }[]>(
    `accounts?id=eq.${player.id}&select=is_admin`,
  );
  expect(row?.is_admin).toBe(true);

  // the new admin sees Admin
  const [playerContext, helper] = await signedIn(browser, player);
  await helper.goto("/admin");
  await expect(helper.getByRole("heading", { level: 1, name: "Admin" })).toBeVisible();

  // the first admin removes himself: a warning, then /me without Admin
  await me.getByRole("button", { name: `Remove admin: ${adminUser.fullName}` }).click();
  const remove = admin.getByRole("dialog", { name: `Remove ${adminUser.fullName} as admin?` });
  await expect(remove.getByText("You lose access to the admin pages right away.")).toBeVisible();
  await remove.getByLabel("Reason").fill("Handing over to the helper");
  await remove.getByRole("button", { name: "Remove admin" }).click();
  await expect(admin).toHaveURL(/\/me$/);
  expect((await admin.goto("/admin/admins"))?.status()).toBe(404);

  // the log has both, with the reasons
  const entries = await localRead<{ action: string; reason: string }[]>(
    `audit_log?table_name=eq.accounts&row_id=in.(${player.id},${adminUser.id})&actor=eq.${adminUser.id}&action=like.account.admin*&select=action,reason&order=id`,
  );
  expect(entries).toEqual([
    { action: "account.admin_grant", reason: "Helps run the Alumni Cup" },
    { action: "account.admin_remove", reason: "Handing over to the helper" },
  ]);
  expect(errors).toEqual([]);
  await adminContext.close();
  await playerContext.close();
});

test("non-admins get a 404 on the admins and log pages", async ({ browser }) => {
  const [context, page] = await signedIn(browser, player);
  expect((await page.goto("/admin/admins"))?.status()).toBe(404);
  expect((await page.goto("/admin/audit"))?.status()).toBe(404);
  await context.close();
});
