import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import {
  createPlayerFor,
  createTestUser,
  deleteTestUser,
  makeAdmin,
  runLocalSql,
  signInAs,
  type TestUser,
} from "./helpers/session";

// The audit log viewer (step 5.4; appflow.md 13f, schema.md 6 admin_audit_entries). Needs local
// Supabase. Entries are written as postgres, as the triggers would leave them.

test.describe.configure({ timeout: 60_000 });

const suffix = () => Math.random().toString(36).slice(2, 8);

let adminUser: TestUser;
let target: TestUser;
let targetPersonId: string;

async function signedIn(browser: Browser, user: TestUser): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await signInAs(context, user);
  return [context, await context.newPage()];
}

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
  await createPlayerFor(adminUser);
  target = await createTestUser(`E2E Logged ${suffix()}`);
  targetPersonId = await createPlayerFor(target);
  runLocalSql(`
    insert into public.audit_log (actor, action, table_name, row_id, before, after, reason) values
      ('${adminUser.id}', 'person.update', 'people', '${targetPersonId}',
       '{"full_name": "Old name"}', '{"full_name": "${target.fullName}"}', 'Spelling fixed'),
      ('${adminUser.id}', 'person.photo_remove', 'people', '${targetPersonId}',
       '{"photo_path": "x.webp"}', '{"photo_path": null}', 'Blurry photo');
  `);
});

test.afterEach(async () => {
  await deleteTestUser(target).catch(() => {});
  await deleteTestUser(adminUser).catch(() => {});
});

test("an admin opens a person's history from People and filters the log", async ({ browser }) => {
  const [context, page] = await signedIn(browser, adminUser);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto(`/admin/people?q=${encodeURIComponent(target.fullName)}`);
  await page.getByRole("button", { name: `Moderate ${target.fullName}` }).click();
  await page.getByRole("menuitem", { name: "History" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/audit\\?person=${targetPersonId}$`));
  await expect(page.getByRole("heading", { level: 1, name: "Log" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: `Clear filter: Person: ${target.fullName}` }),
  ).toBeVisible();

  const entries = page.getByRole("list", { name: "Log entries" }).getByRole("listitem");
  await expect(entries).toHaveCount(2);
  await expect(entries.first().getByText("Removed photo")).toBeVisible();
  await expect(entries.first().getByText("“Blurry photo”")).toBeVisible();
  await expect(entries.first().getByText(adminUser.fullName, { exact: false })).toBeVisible();
  await entries.nth(1).getByText("Details").click();
  await expect(entries.nth(1).getByText("Old name")).toBeVisible();
  await expect(entries.nth(1).getByRole("link", { name: "Open profile" })).toHaveAttribute(
    "href",
    `/players/${targetPersonId}`,
  );

  // the admin select adds a filter; clearing the person chip keeps it
  await page.getByRole("combobox", { name: "Admin" }).selectOption(adminUser.id);
  await expect(page).toHaveURL(new RegExp(`actor=${adminUser.id}`));
  await expect(entries).toHaveCount(2);
  await page.getByRole("button", { name: `Clear filter: Person: ${target.fullName}` }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/audit\\?actor=${adminUser.id}$`));
  await expect(page.getByRole("combobox", { name: "Admin" })).toHaveValue(adminUser.id);
  expect(errors).toEqual([]);
  await context.close();
});
