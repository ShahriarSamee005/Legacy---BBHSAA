import { expect, test, type Page } from "@playwright/test";

// /players and /players/[id] (step 1.5), against the local seed data (supabase/seed.sql).
// Other specs create their own players at the same time, so these check named seed players
// rather than exact totals.

const RAHIM = "5eed0000-0000-0000-0000-000000000001"; // claimed DEF, batch 2012, has a phone
const ARIF = "5eed0000-0000-0000-0000-000000000003"; // unclaimed GK, has a phone
const DELETED = "5eed0000-0000-0000-0000-000000000015";
const OWNER_WITHOUT_PROFILE = "5eed0000-0000-0000-0000-000000000016";
const MUSHFIQ = "5eed0000-0000-0000-0000-000000000012"; // left Blue Birds United, now a free agent
const BLUE_BIRDS = "5eed0000-0000-0000-0000-0000000000c1";
const NIGHT_OWLS = "5eed0000-0000-0000-0000-0000000000c2";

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

const list = (page: Page) =>
  page
    .getByRole("list")
    .filter({ has: page.getByRole("link") })
    .first();

test.describe("players list", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`lists players, hides deleted people and non-players, at 360 px in ${theme}`, async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto("/players");

      await expect(page.getByRole("heading", { level: 1, name: "Players" })).toBeVisible();
      await expect(list(page).getByText("Rahim Chowdhury")).toBeVisible();
      await expect(list(page).getByText("Arif Rahman")).toBeVisible();
      await expect(page.getByText("Deleted Seed Player")).toHaveCount(0);
      await expect(page.getByText("Owner Without Profile")).toHaveCount(0);
      // phones are private
      expect(await page.content()).not.toContain("1700-000001");
      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });
  }

  test("searches by name", async ({ page }) => {
    await page.goto("/players");
    await page.getByRole("searchbox", { name: "Search players by name" }).fill("chowdhury");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/q=chowdhury/);
    await expect(list(page).getByText("Rahim Chowdhury")).toBeVisible();
    await expect(list(page).getByText("Nayeem Chowdhury")).toBeVisible();
    await expect(page.getByText("Arif Rahman")).toHaveCount(0);
  });

  test("filters by position and batch", async ({ page }) => {
    await page.goto("/players");
    // chips are buttons that turn active at once (design.md 11.5 "Filters", step 2.8)
    const gk = page.getByRole("group", { name: "Position" }).getByRole("button", { name: "GK" });
    await gk.click();
    await expect(gk).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/position=GK/);
    await expect(list(page).getByText("Arif Rahman")).toBeVisible();
    await expect(list(page).getByText("Shafiqul Islam")).toBeVisible();
    await expect(page.getByText("Rahim Chowdhury")).toHaveCount(0);

    await page.goto("/players");
    await page.getByLabel("Batch").selectOption("2012");
    await expect(page).toHaveURL(/batch=2012/);
    await expect(list(page).getByText("Rahim Chowdhury")).toBeVisible();
    await expect(list(page).getByText("Zubair Khan")).toBeVisible();
    await expect(page.getByText("Arif Rahman")).toHaveCount(0);
  });

  test("filters by team: that team's current squad only (step 2.7)", async ({ page }) => {
    await page.goto("/players");
    await page.getByLabel("Team").selectOption("Night Owls FC");
    await expect(page).toHaveURL(new RegExp(`team=${NIGHT_OWLS}`));
    await expect(list(page).getByText("Rakib Hasan")).toBeVisible();
    await expect(list(page).getByText("Mahfuz Alam")).toBeVisible();
    await expect(page.getByText("Rahim Chowdhury")).toHaveCount(0);

    // a past member doesn't show under his old team
    await page.goto(`/players?team=${BLUE_BIRDS}`);
    await expect(list(page).getByText("Rahim Chowdhury")).toBeVisible();
    await expect(page.getByText("Mushfiq Rahim")).toHaveCount(0);
  });

  test("shows an empty state with a way back when nothing matches", async ({ page }) => {
    await page.goto("/players?q=nobody-has-this-name");
    await expect(page.getByText("No players match these filters.")).toBeVisible();
    await page.getByRole("link", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\/players$/);
  });
});

test.describe("player profile", () => {
  test("shows the profile without the phone", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`/players/${RAHIM}`);
    await expect(page.getByRole("heading", { level: 1, name: "Rahim Chowdhury" })).toBeVisible();
    await expect(page.getByText("“Rahim”")).toBeVisible();
    await expect(page.getByTitle("Defender")).toBeVisible();
    await expect(page.getByText("Claimed profile")).toBeAttached();
    await expect(page.getByText("Left-footed centre back.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0); // not my profile
    expect(await page.content()).not.toContain("1700-000001");
    await expectNoSidewaysScroll(page);
    expect(errors).toEqual([]);
  });

  test("shows the current team (step 2.7)", async ({ page }) => {
    await page.goto(`/players/${RAHIM}`);
    const teams = page.getByRole("region", { name: "Teams" });
    await expect(teams.getByRole("link", { name: /Blue Birds United/ })).toHaveAttribute(
      "href",
      `/teams/${BLUE_BIRDS}`,
    );
  });

  for (const theme of ["dark", "light"] as const) {
    test(`a past member shows the team under previous teams, at 360 px in ${theme} (step 2.7)`, async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(`/players/${MUSHFIQ}`);
      const teams = page.getByRole("region", { name: "Teams" });
      await expect(teams.getByText("Free agent: not in a team right now.")).toBeVisible();
      await expect(teams.getByRole("heading", { name: "Previous teams" })).toBeVisible();
      await expect(teams.getByRole("link", { name: /Blue Birds United/ })).toHaveAttribute(
        "href",
        `/teams/${BLUE_BIRDS}`,
      );
      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });
  }

  test("marks unclaimed profiles", async ({ page }) => {
    await page.goto(`/players/${ARIF}`);
    await expect(page.getByText("Unclaimed", { exact: true })).toBeVisible();
    expect(await page.content()).not.toContain("1700-000003");
  });

  for (const [what, id] of [
    ["a deleted player", DELETED],
    ["a person without a football ID", OWNER_WITHOUT_PROFILE],
    ["an unknown id", "00000000-0000-0000-0000-000000000000"],
    ["a junk id", "not-a-uuid"],
  ] as const) {
    test(`404 for ${what}`, async ({ page }) => {
      const response = await page.goto(`/players/${id}`);
      expect(response?.status()).toBe(404);
      await expect(page.getByText("We couldn't find this player.")).toBeVisible();
    });
  }
});
