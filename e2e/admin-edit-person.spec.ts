import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import {
  createPlayerFor,
  createTestUser,
  deletePerson,
  deleteTestUser,
  localRead,
  makeAdmin,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Admin Edit person (step 5.2; appflow.md 13e, design.md 11.4, schema.md 6 admin_update_person).
// Needs local Supabase.

test.describe.configure({ timeout: 60_000 });

const suffix = () => Math.random().toString(36).slice(2, 8);

let adminUser: TestUser;
let adminPersonId: string;
let target: TestUser;
let targetPersonId: string;
const cleanupPeople: string[] = [];

async function signedIn(browser: Browser, user: TestUser): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await signInAs(context, user);
  return [context, await context.newPage()];
}

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
  adminPersonId = await createPlayerFor(adminUser);
  target = await createTestUser(`E2E Edited ${suffix()}`);
  targetPersonId = await createPlayerFor(target, { position: "FWD" });
  cleanupPeople.push(adminPersonId, targetPersonId);
});

test.afterEach(async () => {
  for (const id of cleanupPeople.splice(0)) await deletePerson(id).catch(() => {});
  await deleteTestUser(target).catch(() => {});
  await deleteTestUser(adminUser).catch(() => {});
});

test("an admin edits a player's details with a reason", async ({ browser }) => {
  const [context, page] = await signedIn(browser, adminUser);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto(`/admin/people?q=${encodeURIComponent(target.fullName)}`);
  await page.getByRole("button", { name: `Moderate ${target.fullName}` }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: `Edit ${target.fullName}` }),
  ).toBeVisible();
  await expect(page.getByText(`Claimed by ${target.email}`)).toBeVisible();

  const newName = `${target.fullName} Khan`;
  await page.getByLabel("Full name").fill(newName);
  await page.getByLabel("Batch").fill("2011");
  await page.getByRole("radio", { name: /Defender/ }).click();
  await page.getByLabel("Phone").fill("+880 1711-222222");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Give a reason (at least 3 characters).")).toBeVisible();
  await page.getByLabel("Reason").fill("He asked us to add his surname");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page).toHaveURL(/\/admin\/people\?q=.*&saved=1$/);
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await expect(page.getByRole("link", { name: newName })).toBeVisible();

  const [row] = await localRead<
    { full_name: string; batch_year: number; football_profiles: { position: string } }[]
  >(`people?id=eq.${targetPersonId}&select=full_name,batch_year,football_profiles(position)`);
  expect(row).toEqual({
    full_name: newName,
    batch_year: 2011,
    football_profiles: { position: "DEF" },
  });
  const [audit] = await localRead<{ reason: string }[]>(
    `audit_log?action=eq.person.update&row_id=eq.${targetPersonId}&select=reason`,
  );
  expect(audit?.reason).toBe("He asked us to add his surname");
  expect(errors).toEqual([]);
  await context.close();
});

test("an admin's own row has Merge but no Edit, and his edit page points to Me", async ({
  browser,
}) => {
  const [context, page] = await signedIn(browser, adminUser);
  await page.goto(`/admin/people?q=${encodeURIComponent(adminUser.fullName)}`);
  await page.getByRole("button", { name: `More for ${adminUser.fullName}` }).click();
  await expect(page.getByRole("menuitem", { name: "Merge…" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Edit" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.goto(`/admin/people/${adminPersonId}/edit`);
  await expect(page.getByText("This is your own profile. Edit it on Me.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save" })).toHaveCount(0);
  await context.close();
});
