import { expect, test, type Page } from "@playwright/test";

// The live card (step 4.4; design.md 7, 8, 11.1; appflow.md 9), against the local seed's
// Founders Cup 2025 (supabase/seed.sql). Other specs play matches with the same seed players at
// the same time, so ratings are matched as "a number or NEW" rather than exact values.

const SABBIR = "5eed0000-0000-0000-0000-000000000004"; // FWD, Blue Birds United, 3+ apps in the seed
const MUSHFIQ = "5eed0000-0000-0000-0000-000000000012"; // MID, free agent, left Blue Birds United
const BLUE_BIRDS = "5eed0000-0000-0000-0000-0000000000c1";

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

test.describe("live card on the player page", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`card view at 360 px flips to the back and back again, in ${theme}`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(`/players/${SABBIR}?view=card`);

      const front = page.getByRole("figure", {
        name: /^Player card: Sabbir Ahmed, FWD, rating (\d+|NEW)$/,
      });
      await expect(front).toBeVisible();
      // the forward's six stats, from career totals
      await expect(front.locator(".pc-lb")).toHaveText(["APP", "GLS", "AST", "G+A", "MOM", "WIN"]);
      await expect(front.locator(".pc-v").first()).not.toHaveText("0");
      await expect(front.locator(".pc-tm")).toHaveText("Blue Birds United");

      // Card view hides the profile on phones; the switch shows where we are
      await expect(page.getByRole("link", { name: "Card", exact: true })).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expect(page.getByRole("heading", { name: "Career stats" })).toBeHidden();
      await expect(page.getByText("Tap card to flip")).toBeVisible();

      const flip = page.getByRole("button", {
        name: "Flip Sabbir Ahmed's card to see career stats",
      });
      await flip.click();
      const back = page.getByRole("figure", { name: "Back of Sabbir Ahmed's card: career stats" });
      await expect(back).toBeVisible();
      await expect(back.locator(".pc-lb")).toHaveText([
        "APP",
        "STA",
        "GLS",
        "AST",
        "CS",
        "SAV",
        "WIN",
        "MOM",
        "BDF",
        "YC",
        "RC",
      ]);
      await expect(back.getByText(/^Member since \d{4}$/)).toBeAttached();

      // Enter on the same button flips it back
      const unflip = page.getByRole("button", { name: "Show the front of Sabbir Ahmed's card" });
      await unflip.focus();
      await page.keyboard.press("Enter");
      await expect(front).toBeVisible();
      await expect(back).toBeHidden();

      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });
  }

  test("profile view keeps the card out of the way on phones", async ({ page }) => {
    await page.goto(`/players/${SABBIR}`);
    await expect(page.getByRole("link", { name: "Profile", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("heading", { name: "Career stats" })).toBeVisible();
    await expect(page.getByRole("figure", { name: /^Player card: Sabbir Ahmed/ })).toBeHidden();
    await page.getByRole("link", { name: "Card", exact: true }).click();
    await expect(page).toHaveURL(/\?view=card$/);
    await expect(page.getByRole("figure", { name: /^Player card: Sabbir Ahmed/ })).toBeVisible();
  });

  test("the reveal plays once: ?reveal=1 leaves the address", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`/players/${MUSHFIQ}?view=card&reveal=1`);
    await expect(page.getByRole("figure", { name: /^Player card: Mushfiq Rahim/ })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/players/${MUSHFIQ}\\?view=card$`));
    // free agent front; his old team on the back
    await expect(
      page.getByRole("figure", { name: /^Player card: Mushfiq Rahim/ }).locator(".pc-tm"),
    ).toHaveText("Free agent");
    await page.getByRole("button", { name: /^Flip Mushfiq Rahim's card/ }).click();
    await expect(
      page
        .getByRole("figure", { name: /^Back of Mushfiq Rahim's card/ })
        .getByText(/^Previous teams: .*Blue Birds United/),
    ).toBeAttached();
    expect(errors).toEqual([]);
  });

  test("with reduced motion the flip still works (a cross-fade)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/players/${SABBIR}?view=card`);
    await page
      .getByRole("button", { name: "Flip Sabbir Ahmed's card to see career stats" })
      .click();
    await expect(
      page.getByRole("figure", { name: "Back of Sabbir Ahmed's card: career stats" }),
    ).toBeVisible();
    await expect(page.locator(".pc-twinkle")).toHaveCount(0);
  });
});

test.describe("live card on desktop", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("the card sits beside the profile; squads show mini cards with numbers", async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto(`/players/${SABBIR}`);
    await expect(page.getByRole("heading", { name: "Career stats" })).toBeVisible();
    await expect(page.getByRole("figure", { name: /^Player card: Sabbir Ahmed/ })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Profile or card" })).toBeHidden();

    await page.goto(`/teams/${BLUE_BIRDS}`);
    const mini = page.getByRole("figure", { name: /^Player card: Sabbir Ahmed, FWD, rating/ });
    await expect(mini).toBeVisible();
    await expect(mini.locator(".pc-v").first()).not.toHaveText("0");
    expect(errors).toEqual([]);
  });
});
