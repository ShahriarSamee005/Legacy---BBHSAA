import { expect, test, type Page } from "@playwright/test";

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

test.describe("app shell at 360 px (mobile)", () => {
  test("shows the bottom bar, hides the top nav, no sideways scroll", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/");

    const bottomNav = page.getByRole("navigation", { name: "Main" });
    await expect(bottomNav).toBeVisible();
    await expect(bottomNav.getByRole("link")).toHaveCount(5);
    await expect(bottomNav.getByRole("link", { name: "Home" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("banner").filter({ has: page.getByText("Sign in") })).toBeHidden();

    // every tab is a ≥ 44 px touch target (design.md 5)
    for (const box of await bottomNav
      .getByRole("link")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect()))) {
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });
});

test.describe("app shell at desktop width", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("shows the top nav and hides the bottom bar", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/");

    const topNav = page.getByRole("navigation", { name: "Main" });
    await expect(topNav).toBeVisible();
    await expect(topNav.getByRole("link")).toHaveCount(4);
    await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
    // only one "Main" nav is visible at a time
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test("theme toggle switches between dark and light", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);

    await page.getByRole("button", { name: "Theme" }).click();
    await page.getByRole("menuitemradio", { name: "Light" }).click();
    await expect(page.locator("html")).toHaveClass(/\blight\b/);

    await page.getByRole("button", { name: "Theme" }).click();
    await page.getByRole("menuitemradio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  });
});
