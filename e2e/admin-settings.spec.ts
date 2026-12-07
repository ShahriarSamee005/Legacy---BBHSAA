import { expect, test, type Page } from "@playwright/test";

import {
  createTestUser,
  deleteTestUser,
  makeAdmin,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Rating settings (step 4.6; design.md 11.4; schema.md 4.6), against local Supabase with the seed's
// Founders Cup 2025, so there are rated players for the preview. The test changes the shared
// weights and puts them back at the end; other specs only expect "a number or NEW" as a rating.

test.describe.configure({ timeout: 90_000 });

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
}

const suffix = () => Math.random().toString(36).slice(2, 8);

let adminUser: TestUser;
let player: TestUser;

test.beforeAll(async () => {
  adminUser = await createTestUser(`E2E Settings Admin ${suffix()}`);
  await makeAdmin(adminUser);
  player = await createTestUser(`E2E Settings Player ${suffix()}`);
});

test.afterAll(async () => {
  await deleteTestUser(adminUser);
  await deleteTestUser(player);
});

test("an admin tunes a weight: the preview follows, saving recalculates, and it goes back", async ({
  browser,
}) => {
  const context = await browser.newContext();
  await signInAs(context, adminUser);
  const page = await context.newPage();
  const errors = collectErrors(page);

  await page.goto("/admin/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  const preview = page.getByRole("region", { name: "Preview" });
  await expect(preview.getByRole("figure", { name: /^Player card: / })).toHaveCount(3);
  await expectNoSidewaysScroll(page);

  const started = page.getByLabel("Started", { exact: true });
  const original = await started.inputValue();
  const save = page.getByRole("button", { name: "Save weights" });
  await expect(save).toBeDisabled(); // nothing changed yet

  // An invalid value explains itself and can't be saved
  const minApps = page.getByLabel("Minimum appearances");
  const originalMinApps = await minApps.inputValue();
  await minApps.fill("0");
  await expect(page.getByText("A whole number, 1 or more.")).toBeVisible();
  await expect(save).toBeDisabled();
  await minApps.fill(originalMinApps);

  // Every starter's points go up: the preview cards move before anything is saved
  await started.fill(String(Number(original) + 3));
  await expect(preview.getByText(/· was /).first()).toBeVisible();
  await save.click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Saved\. \d+ ratings? changed\.$/ }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expect(page.getByText(/Changed .* by /)).toBeVisible();

  // Back to how it was
  await page.getByLabel("Started", { exact: true }).fill(original);
  await page.getByRole("button", { name: "Save weights" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Saved\./ })).toBeVisible();
  await expect(page.getByLabel("Started", { exact: true })).toHaveValue(original);

  expect(errors).toEqual([]);
  await context.close();
});

test("a non-admin gets a 404 on /admin/settings", async ({ browser }) => {
  const context = await browser.newContext();
  await signInAs(context, player);
  const page = await context.newPage();
  expect((await page.goto("/admin/settings"))?.status()).toBe(404);
  await context.close();
});
