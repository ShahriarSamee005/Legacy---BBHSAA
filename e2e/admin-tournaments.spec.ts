import { expect, test, type Browser, type Page } from "@playwright/test";

import {
  createActiveTeamFor,
  createPlayerFor,
  createTestUser,
  deleteTestUser,
  makeAdmin,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Tournament builder (step 3.3; appflow.md 7; design.md 11.4). Needs local Supabase. An admin
// builds a groups-plus-knockout tournament at 360 px and publishes it; a draft that isn't ready
// can't be published and can be deleted; non-admins get a 404.

test.describe.configure({ timeout: 120_000 });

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
let teams: string[];

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
  owner = await createTestUser(`E2E Owner ${suffix()}`);
  const ownerPersonId = await createPlayerFor(owner);
  const tag = suffix();
  teams = [`E2E Hawks ${tag}`, `E2E Owls ${tag}`, `E2E Kites ${tag}`];
  for (const name of teams) await createActiveTeamFor(ownerPersonId, name, letters());
});

test.afterEach(async () => {
  // the admin first: their cleanup removes the tournaments, whose entries point at the teams
  await deleteTestUser(adminUser).catch(() => {});
  await deleteTestUser(owner).catch(() => {});
});

async function pageAs(browser: Browser, user: TestUser) {
  const context = await browser.newContext();
  await signInAs(context, user);
  return context.newPage();
}

async function createDraft(page: Page, name: string) {
  await page.goto("/admin/tournaments");
  await page.getByRole("button", { name: "Create tournament" }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page).toHaveURL(/\/admin\/tournaments\/[0-9a-f-]{36}\?step=details$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

test("a non-admin gets a 404 on the tournament admin pages", async ({ browser }) => {
  const page = await pageAs(browser, owner);
  expect((await page.goto("/admin/tournaments"))?.status()).toBe(404);
  expect(
    (await page.goto("/admin/tournaments/00000000-0000-4000-8000-000000000000"))?.status(),
  ).toBe(404);
});

test("an unknown tournament id is a 404 for an admin too", async ({ browser }) => {
  const page = await pageAs(browser, adminUser);
  const response = await page.goto("/admin/tournaments/00000000-0000-4000-8000-000000000000");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("We couldn't find this tournament.")).toBeVisible();
});

test("an admin builds groups plus a knockout and publishes it", async ({ browser }) => {
  const page = await pageAs(browser, adminUser);
  const errors = collectErrors(page);
  const [hawks, owls, kites] = teams as [string, string, string];
  const name = `E2E Cup ${suffix()}`;

  // 1. Details: the draft exists, with a suggested web address
  await createDraft(page, name);
  await expect(page.getByRole("textbox", { name: "Web address" })).toHaveValue(
    /^e2e-cup-[a-z0-9]+-\d{4}$/,
  );
  await expect(page.locator('a[aria-current="step"]')).toHaveText(/Details/);
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Save and continue" }).click();

  // 2. Settings
  await expect(page).toHaveURL(/step=settings/);
  await page.getByRole("textbox", { name: "Players on the field" }).fill("5");
  await page.getByRole("button", { name: "Save and continue" }).click();

  // 3. Teams
  await expect(page).toHaveURL(/step=teams/);
  for (const team of teams) await page.getByText(team, { exact: true }).click();
  await page.getByRole("button", { name: "Save teams" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name: "Next: Stages" }).click();

  // 4. Stages: a league stage (starts with Group A) and a knockout stage
  await expect(page).toHaveURL(/step=stages/);
  await expect(page.getByRole("textbox", { name: "Stage name" })).toHaveValue("Group stage");
  await page.getByRole("button", { name: "Add stage" }).click();
  const groupA = page.getByRole("list", { name: "Teams in Group A" });
  await expect(groupA).toBeVisible();
  for (const team of [hawks, owls]) {
    await groupA.getByRole("button", { name: new RegExp(team) }).click();
    await expect(groupA.getByRole("button", { name: new RegExp(team) })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await page.getByRole("textbox", { name: "Stage name" }).fill("Knockouts");
  await page.getByText("Knockout", { exact: true }).last().click();
  await page.getByRole("button", { name: "Add stage" }).click();
  await expect(page.getByRole("heading", { name: /Knockouts/ })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name: "Next: Fixtures" }).click();

  // 5. Fixtures: a group match; a final with both teams TBD; a semi-final feeding it
  await expect(page).toHaveURL(/step=fixtures/);
  await page.getByRole("button", { name: "Add fixture" }).first().click();
  await page.getByRole("combobox", { name: "Home team" }).selectOption({ label: hawks });
  await page.getByRole("combobox", { name: "Away team" }).selectOption({ label: owls });
  await page.getByRole("textbox", { name: "Round label" }).fill("Matchday 1");
  await page.locator("#fixture-kickoff").fill("2026-12-20T15:00");
  await page.getByRole("button", { name: "Add fixture" }).last().click();
  await expect(page.getByRole("article", { name: `${hawks} v ${owls}` })).toBeVisible();
  await expect(page.getByText(/Sun 20 Dec, 15:00/)).toBeVisible();

  await page.getByRole("button", { name: "Add fixture" }).last().click();
  await expect(page.getByRole("combobox", { name: "Stage", exact: true })).toHaveValue(/.+/);
  await page
    .getByRole("combobox", { name: "Stage", exact: true })
    .selectOption({ label: "Knockouts" });
  await page.getByRole("textbox", { name: "Round number" }).fill("2");
  await page.getByRole("textbox", { name: "Round label" }).fill("Final");
  await page.getByRole("button", { name: "Add fixture" }).last().click();
  await expect(page.getByRole("article", { name: "TBD v TBD" })).toBeVisible();

  await page.getByRole("button", { name: "Add fixture" }).last().click();
  await page
    .getByRole("combobox", { name: "Stage", exact: true })
    .selectOption({ label: "Knockouts" });
  await page.getByRole("textbox", { name: "Round number" }).fill("1");
  await page.getByRole("textbox", { name: "Round label" }).fill("Semi-final 1");
  await page.getByRole("combobox", { name: "Home team" }).selectOption({ label: kites });
  await page.getByRole("combobox", { name: "Next match" }).selectOption({ label: "Final" });
  await page.getByRole("button", { name: "Add fixture" }).last().click();
  await expect(page.getByText("Winner goes to Final as the home team.")).toBeVisible();
  // measure once the sheet has finished closing
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name: "Next: Publish" }).click();

  // 6. Publish: every check is done, then the sections become tabs
  await expect(page).toHaveURL(/step=publish/);
  await expect(page.getByText("(still needed)")).toHaveCount(0);
  await page.getByRole("button", { name: "Publish tournament" }).click();
  await expect(page.getByText("Upcoming", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Status" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unpublish" })).toBeEnabled();

  // the address is fixed now
  await page.getByRole("link", { name: "Details" }).click();
  await expect(page.getByRole("textbox", { name: "Web address" })).toHaveJSProperty(
    "readOnly",
    true,
  );

  // the list shows it as upcoming with its counts
  await page.goto("/admin/tournaments");
  const row = page.getByRole("link", { name: new RegExp(name) });
  await expect(row).toContainText("Upcoming");
  await expect(row).toContainText("3 teams · 3 fixtures");
  await expectNoSidewaysScroll(page);

  expect(errors).toEqual([]);
});

test("a draft that isn't ready can't be published, and can be deleted", async ({ browser }) => {
  const page = await pageAs(browser, adminUser);
  const errors = collectErrors(page);
  const name = `E2E Scrap ${suffix()}`;

  await createDraft(page, name);
  await page.getByRole("link", { name: /Publish/ }).click();
  await expect(page).toHaveURL(/step=publish/);
  await expect(page.getByText("(still needed)")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Publish tournament" })).toBeDisabled();
  await expectNoSidewaysScroll(page);

  await page.getByRole("button", { name: "Delete draft" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Delete draft" })).toBeDisabled();
  await dialog.getByRole("textbox", { name: "Type DELETE" }).fill("DELETE");
  await dialog.getByRole("button", { name: "Delete draft" }).click();
  await expect(page).toHaveURL(/\/admin\/tournaments$/);
  await expect(page.getByRole("link", { name: new RegExp(name) })).toHaveCount(0);

  expect(errors).toEqual([]);
});
