import { expect, test } from "@playwright/test";

import {
  createPlayerFor,
  createTestUser,
  deleteTestUser,
  makeAdmin,
  signInAs,
  type TestUser,
} from "./helpers/session";

// No main page scrolls sideways on a 360 px phone (design.md 11.5, step 2.8). The phone test found
// /me's six header buttons on one row, wider than the screen, which pushed the top and bottom bars
// off screen. Signed in as an admin with a football ID, so /me and /admin render their full
// headers.

const PAGES = [
  "/",
  "/tournaments",
  "/tournaments/alumni-cup-2026?tab=standings",
  "/tournaments/alumni-cup-2026?tab=leaderboards",
  "/players",
  "/teams",
  "/me",
  "/admin",
];

let user: TestUser;

test.beforeAll(async () => {
  user = await createTestUser("E2E Wide Header Check With A Long Name");
  await makeAdmin(user);
  await createPlayerFor(user);
});

test.afterAll(async () => {
  await deleteTestUser(user).catch(() => {});
});

for (const theme of ["dark", "light"] as const) {
  test(`main pages fit a 360 px screen in ${theme}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
    await signInAs(context, user);
    const page = await context.newPage();
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);

    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      const sizes = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(sizes.scrollWidth, `${path} scrolls sideways`).toBeLessThanOrEqual(sizes.innerWidth);
    }
    await context.close();
  });
}
