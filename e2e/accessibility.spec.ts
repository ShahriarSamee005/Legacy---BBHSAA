import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import {
  createPlayerFor,
  createTestUser,
  deleteTestUser,
  makeAdmin,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Automated accessibility check (design.md 12, step 5.5): axe at WCAG 2.1 A/AA on the main public,
// account and admin pages, at 360 px, in dark and light. Uses the local seed (Founders Cup 2025 is
// played, so profiles, standings and match pages have content). axe can't judge everything (focus
// order, screen-reader wording); those stay manual checks.

const PUBLIC_PAGES = [
  "/",
  "/tournaments?status=completed",
  "/tournaments/founders-cup-2025",
  "/tournaments/founders-cup-2025?tab=standings",
  "/tournaments/founders-cup-2025?tab=leaderboards",
  "/teams",
  "/teams/5eed0000-0000-0000-0000-0000000000c1",
  "/players",
  "/players/5eed0000-0000-0000-0000-000000000001",
  "/players/5eed0000-0000-0000-0000-000000000001?view=card",
  "/matches/5eed0000-0000-0000-0000-000000000b01",
  "/login",
  "/privacy",
  "/this-page-does-not-exist",
];

const SIGNED_IN_PAGES = [
  "/me",
  "/admin",
  "/admin/people",
  "/admin/reports",
  "/admin/audit",
  "/admin/admins",
];

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function violationsOn(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("main, [role=main], h1").first()).toBeVisible();
  // let entrance animations settle so colours are read at rest
  await page.waitForTimeout(400);
  // @axe-core/playwright resolves the app's pinned playwright-core (1.63, the card renderer's)
  // while the tests run on @playwright/test 1.65: the Page types differ, the API it uses doesn't
  const results = await new AxeBuilder({
    page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"],
  })
    .withTags(WCAG)
    .analyze();
  return results.violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.slice(0, 5).map((node) => node.target.join(" ")),
  }));
}

let user: TestUser;

test.beforeAll(async () => {
  user = await createTestUser("E2E Axe Admin");
  await makeAdmin(user);
  await createPlayerFor(user);
});

test.afterAll(async () => {
  await deleteTestUser(user).catch(() => {});
});

test.describe.configure({ timeout: 180_000 });

for (const theme of ["dark", "light"] as const) {
  test(`public pages pass axe (WCAG 2.1 AA) in ${theme}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const page = await context.newPage();
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
    const found: Record<string, unknown> = {};
    for (const path of PUBLIC_PAGES) {
      const violations = await violationsOn(page, path);
      if (violations.length) found[path] = violations;
    }
    expect(found).toEqual({});
    await context.close();
  });

  test(`account and admin pages pass axe (WCAG 2.1 AA) in ${theme}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
    await signInAs(context, user);
    const page = await context.newPage();
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
    const found: Record<string, unknown> = {};
    for (const path of SIGNED_IN_PAGES) {
      const violations = await violationsOn(page, path);
      if (violations.length) found[path] = violations;
    }
    expect(found).toEqual({});
    await context.close();
  });
}
