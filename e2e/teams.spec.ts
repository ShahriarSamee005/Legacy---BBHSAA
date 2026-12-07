import { expect, test, type Page } from "@playwright/test";

import { createTestUser, deleteTestUser, makeAdmin, signInAs } from "./helpers/session";

// /teams, /teams/[id] and /owners/[id] (step 2.4), against the local seed data (supabase/seed.sql).
// Other specs create teams at the same time, so these check named seed teams, not totals.

const BLUE_BIRDS = "5eed0000-0000-0000-0000-0000000000c1"; // owner Rahim (plays), captain Imran
const NIGHT_OWLS = "5eed0000-0000-0000-0000-0000000000c2"; // very dark colour
const LEMON_LIONS = "5eed0000-0000-0000-0000-0000000000c3"; // very light colour, empty squad
const PENDING = "5eed0000-0000-0000-0000-0000000000c4";
const RAHIM = "5eed0000-0000-0000-0000-000000000001";
const TANVIR = "5eed0000-0000-0000-0000-000000000002"; // owns only the pending team
const OWNER_WITHOUT_PROFILE = "5eed0000-0000-0000-0000-000000000016"; // owns Night Owls + Lemon Lions
const DELETED = "5eed0000-0000-0000-0000-000000000015";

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

test.describe("teams list", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`lists active teams only, at 360 px in ${theme}`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto("/teams");

      await expect(page.getByRole("heading", { level: 1, name: "Teams" })).toBeVisible();
      const blueBirds = page.getByRole("link", { name: /Blue Birds United/ });
      await expect(blueBirds).toBeVisible();
      await expect(blueBirds).toContainText("Owner: Rahim Chowdhury");
      await expect(blueBirds).toContainText("6 players"); // the ex-member isn't counted
      await expect(page.getByRole("link", { name: /Lemon Lions/ })).toContainText("0 players");
      await expect(page.getByText("Pending Seed FC")).toHaveCount(0);
      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });
  }

  test("searches by name, with an empty state when nothing matches", async ({ page }) => {
    await page.goto("/teams");
    await page.getByRole("searchbox", { name: "Search teams by name" }).fill("owls");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/q=owls/);
    await expect(page.getByRole("link", { name: /Night Owls FC/ })).toBeVisible();
    await expect(page.getByText("Blue Birds United")).toHaveCount(0);

    await page.goto("/teams?q=nobody-has-this-team");
    await expect(page.getByText("No teams match this search.")).toBeVisible();
    await page.getByRole("link", { name: "See all teams" }).click();
    await expect(page).toHaveURL(/\/teams$/);
  });

  test("the Teams tab opens the page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation").getByRole("link", { name: "Teams" }).first().click();
    await expect(page).toHaveURL(/\/teams$/);
  });
});

test.describe("team page", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`shows header, squad by position and the record in ${theme}`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(`/teams/${BLUE_BIRDS}`);

      await expect(
        page.getByRole("heading", { level: 1, name: "Blue Birds United" }),
      ).toBeVisible();
      await expect(page.getByRole("link", { name: "Rahim Chowdhury" }).first()).toHaveAttribute(
        "href",
        `/owners/${RAHIM}`,
      );
      await expect(page.getByRole("link", { name: "Imran Hossain" }).first()).toBeVisible();
      await expect(page.getByRole("heading", { name: /Squad/ })).toContainText("6");

      // GK → DEF → MID → FWD, phone rows visible at 360 px
      const groups = page.locator("section[aria-label] h3");
      await expect(groups).toHaveText([/Goalkeepers/, /Defenders/, /Midfielders/, /Forwards/]);
      // the crown is in the phone row and in the (hidden) desktop mini card
      await expect(page.getByText("(Captain)").first()).toBeVisible();
      await expect(page.getByText("Mushfiq Rahim")).toHaveCount(0); // left the team
      // Record (step 4.2): the seed's Founders Cup 2025 gives the team finished matches
      const record = page.getByRole("region", { name: "Record" });
      await expect(record.getByText("Played", { exact: true })).toBeVisible();
      await expect(record.getByRole("group", { name: /^Form, latest first: / })).toBeVisible();
      await expect(record.locator('a[href^="/matches/"]').first()).toBeVisible();
      await expect(page.getByRole("link", { name: "Manage" })).toHaveCount(0); // visitor
      expect(await page.content()).not.toContain("1700-000001"); // phones stay private
      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });
  }

  test("a team with no players shows the empty squad state", async ({ page }) => {
    await page.goto(`/teams/${LEMON_LIONS}`);
    await expect(page.getByText("No players in the squad yet.")).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  test("a very dark team colour gets the outline", async ({ page }) => {
    await page.goto(`/teams/${NIGHT_OWLS}`);
    await expect(page.locator("header [data-outline]").first()).toBeAttached();
  });

  for (const [what, id] of [
    ["a pending team", PENDING],
    ["an unknown id", "00000000-0000-0000-0000-000000000000"],
    ["a junk id", "not-a-uuid"],
  ] as const) {
    test(`not found for ${what}`, async ({ page }) => {
      // The loading skeleton streams first, so the status is 200 (decided in step 2.4); the
      // not-found page and a noindex tag still show.
      const response = await page.goto(`/teams/${id}`);
      expect(await response?.text()).toContain('<meta name="robots" content="noindex"/>');
      await expect(page.getByText("We couldn't find this team.")).toBeVisible();
    });
  }

  test("an admin sees Manage; a signed-in player who doesn't run the team doesn't", async ({
    browser,
  }) => {
    const suffix = Math.random().toString(36).slice(2, 8);
    const adminUser = await createTestUser(`E2E Admin ${suffix}`);
    const player = await createTestUser(`E2E Player ${suffix}`);
    try {
      await makeAdmin(adminUser);

      const adminContext = await browser.newContext();
      await signInAs(adminContext, adminUser);
      const adminPage = await adminContext.newPage();
      await adminPage.goto(`/teams/${BLUE_BIRDS}`);
      await expect(adminPage.getByRole("link", { name: "Manage" })).toHaveAttribute(
        "href",
        `/teams/${BLUE_BIRDS}/manage`,
      );

      const playerContext = await browser.newContext();
      await signInAs(playerContext, player);
      const playerPage = await playerContext.newPage();
      await playerPage.goto(`/teams/${BLUE_BIRDS}`);
      await expect(
        playerPage.getByRole("heading", { level: 1, name: "Blue Birds United" }),
      ).toBeVisible();
      await expect(playerPage.getByRole("link", { name: "Manage" })).toHaveCount(0);
    } finally {
      await deleteTestUser(adminUser).catch(() => {});
      await deleteTestUser(player).catch(() => {});
    }
  });
});

test.describe("owner profile", () => {
  test("shows the owner's teams with squads and links to his player profile", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`/owners/${RAHIM}`);
    await expect(page.getByRole("heading", { level: 1, name: "Rahim Chowdhury" })).toBeVisible();
    await expect(page.getByText("Owner of 1 team")).toBeVisible();
    await expect(page.getByRole("link", { name: "Player profile" })).toHaveAttribute(
      "href",
      `/players/${RAHIM}`,
    );
    const team = page.getByRole("region", { name: "Blue Birds United" });
    await expect(team.getByRole("link", { name: /Blue Birds United/ })).toHaveAttribute(
      "href",
      `/teams/${BLUE_BIRDS}`,
    );
    await expect(
      team.getByRole("list", { name: "Blue Birds United squad" }).getByRole("listitem"),
    ).toHaveCount(6);
    await expectNoSidewaysScroll(page);
    expect(errors).toEqual([]);
  });

  test("an owner without a football ID has no player profile link", async ({ page }) => {
    await page.goto(`/owners/${OWNER_WITHOUT_PROFILE}`);
    await expect(page.getByText("Owner of 2 teams")).toBeVisible();
    await expect(page.getByRole("region", { name: "Lemon Lions" })).toContainText(
      "No players in the squad yet.",
    );
    await expect(page.getByRole("link", { name: "Player profile" })).toHaveCount(0);
    await expectNoSidewaysScroll(page);
  });

  for (const [what, id] of [
    ["someone who owns only a pending team", TANVIR],
    ["a deleted person", DELETED],
    ["an unknown id", "00000000-0000-0000-0000-000000000000"],
    ["a junk id", "not-a-uuid"],
  ] as const) {
    test(`not found for ${what}`, async ({ page }) => {
      // The loading skeleton streams first, so the status is 200 (decided in step 2.4); the
      // not-found page and a noindex tag still show.
      const response = await page.goto(`/owners/${id}`);
      expect(await response?.text()).toContain('<meta name="robots" content="noindex"/>');
      await expect(page.getByText("We couldn't find this team owner.")).toBeVisible();
    });
  }
});
