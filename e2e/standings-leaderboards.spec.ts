import { expect, test, type Page } from "@playwright/test";

import { runLocalSqlFile } from "./helpers/session";

// Standings, bracket, leaderboards and home Top scorers (step 4.3; prd.md R6–R8, D3; appflow.md
// 1, 11; design.md 10.4, 11.1). Needs local Supabase. Loads supabase/snippets/
// standings-sample-setup.sql (a played tournament, ids 43000000-) and removes it afterwards with
// standings-sample-cleanup.sql. A visitor (no login) at 360 px, in dark and light: the tables in
// the database's order (head-to-head, a shared place), the bracket's winner path, the category
// chips, and home Top scorers.

const SETUP = "supabase/snippets/standings-sample-setup.sql";
const CLEANUP = "supabase/snippets/standings-sample-cleanup.sql";
const SLUG = "standings-sample-cup";

test.describe.configure({ mode: "serial", timeout: 120_000 });

test.beforeAll(() => {
  runLocalSqlFile(CLEANUP); // leftovers from an interrupted run
  runLocalSqlFile(SETUP);
});

test.afterAll(() => {
  runLocalSqlFile(CLEANUP);
});

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow, `no sideways scroll on ${page.url()}`).toBe(false);
}

const TEAM = (n: number) => `43000000-0000-4000-8000-0000000000c${n}`;
const KITES = TEAM(1);
const LARKS = TEAM(2);
const RAVENS = TEAM(3);
const SWANS = TEAM(4);
const TERNS = TEAM(5);

/** "rank team-id" for each row of a table, top to bottom. */
async function tableOrder(page: Page, name: string) {
  const rows = page.getByRole("table", { name }).locator("tbody tr");
  return rows.evaluateAll((trs) =>
    trs.map((tr) => {
      const rank = tr.querySelector("td")?.textContent?.trim();
      const team = tr.querySelector("a")?.getAttribute("href")?.split("/").pop();
      return `${rank} ${team}`;
    }),
  );
}

for (const theme of ["dark", "light"] as const) {
  test(`a visitor reads the standings, bracket and leaderboards in ${theme}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);

    // Standings: Larks above Ravens on head-to-head, Kites 3rd on goals scored
    await page.goto(`/tournaments/${SLUG}`);
    const tabs = page.getByRole("navigation", { name: "Tournament sections" });
    await tabs.getByRole("link", { name: "Standings" }).click();
    await expect(page).toHaveURL(/tab=standings/);
    await expect(page.getByRole("table", { name: "Group A table" })).toBeVisible();
    expect(await tableOrder(page, "Group A table")).toEqual([
      `1 ${LARKS}`,
      `2 ${RAVENS}`,
      `3 ${KITES}`,
    ]);
    // Swans and Terns level on everything: they share 1st, listed by name
    expect(await tableOrder(page, "Group B table")).toEqual([`1 ${SWANS}`, `1 ${TERNS}`]);
    await expect(
      page
        .getByText(
          "Ranked by points, goal difference, goals scored, then head-to-head. Teams level on all of these share a place.",
          { exact: false },
        )
        .first(),
    ).toBeVisible();

    // Bracket: both semi-finals played, the final filled in by the links
    const bracket = page.getByRole("region", { name: "Knockouts bracket" });
    await expect(
      // the link's name is its content (step 5.5): status, then each side's name and score
      bracket.getByRole("link", { name: "FT Sample Larks 2 Sample Terns 1" }),
    ).toBeVisible();
    await expect(
      bracket.getByRole("link", {
        name: /^FT · penalties Sample Swans 1 ?\(3\) Sample Ravens 1 ?\(4\)$/,
      }),
    ).toBeAttached();
    await expect(bracket.getByRole("link", { name: /Sample Larks Sample Ravens$/ })).toBeAttached();
    // the winner path: both semi-final links in --primary
    await expect(bracket.locator("path.stroke-primary")).toHaveCount(2);
    await expectNoSidewaysScroll(page);

    // Leaderboards: Goals first, two strikers sharing 1st
    await tabs.getByRole("link", { name: "Leaderboards" }).click();
    await expect(page).toHaveURL(/tab=leaderboards/);
    const goals = page.getByRole("list", { name: "Goals leaderboard" }).getByRole("listitem");
    await expect(goals).toHaveCount(6);
    await expect(goals.nth(0)).toContainText("Lark Striker");
    await expect(goals.nth(0)).toContainText("Rank 1");
    await expect(goals.nth(1)).toContainText("Raven Striker");
    await expect(goals.nth(1)).toContainText("Rank 1");
    await expect(goals.nth(2)).toContainText("Rank 3");

    // a category chip changes the list (and the URL)
    await page
      .getByRole("group", { name: "Leaderboard" })
      .getByRole("button", { name: "Saves" })
      .click();
    await expect(page).toHaveURL(/category=saves/);
    const saves = page.getByRole("list", { name: "Saves leaderboard" }).getByRole("listitem");
    await expect(saves.nth(0)).toContainText("Raven Keeper");
    await expect(saves.nth(0)).toContainText("8");
    await page
      .getByRole("group", { name: "Leaderboard" })
      .getByRole("button", { name: "Best Defender" })
      .click();
    await expect(page).toHaveURL(/category=best_defender/);
    await expect(page.getByRole("list", { name: "Best Defender leaderboard" })).toBeVisible();
    await expectNoSidewaysScroll(page);

    expect(errors).toEqual([]);
  });
}

test("home shows the top scorers of the live tournament", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  // the sample's matches finished last, so it is the live tournament home picks
  const scorers = page.getByRole("region", { name: "Top scorers" });
  await expect(scorers).toContainText("Standings Sample Cup");
  const rows = scorers.getByRole("listitem");
  await expect(rows).toHaveCount(5);
  await expect(rows.nth(0)).toContainText("Lark Striker");
  await scorers.getByRole("link", { name: "See all" }).click();
  await expect(page).toHaveURL(new RegExp(`/tournaments/${SLUG}\\?tab=leaderboards`));
  // landing straight on the 5th tab: the strip scrolls so the active tab shows at 360 px (its -mb-px underline row is clipped)
  await expect(
    page.getByRole("navigation", { name: "Tournament sections" }).locator('[aria-current="page"]'),
  ).toBeInViewport({ ratio: 0.95 });
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});
