import { expect, test } from "@playwright/test";

// /dev/design is visible in `pnpm dev` and in CI (ENABLE_DEV_DESIGN=1); a normal production
// build returns 404 (design.md 13.3). This spec runs only where the gallery is enabled.
test.describe("/dev/design gallery", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`renders every section in ${theme} mode at 360 px without errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      page.on("pageerror", (err) => errors.push(err.message));

      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto("/dev/design");

      await expect(page.getByRole("heading", { level: 1, name: "Design system" })).toBeVisible();
      for (const section of [
        "Colour",
        "Typography",
        "Brand",
        "Buttons",
        "Navigation",
        "Sign-in",
        "Identity",
        "Profile form",
        "Teams",
        "Player card",
        "Card photo step",
        "Moderation",
        "PageHeader",
        "EmptyState",
        "Skeletons",
      ]) {
        await expect(page.getByRole("heading", { level: 2, name: section })).toBeVisible();
      }

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
      expect(errors).toEqual([]);
    });
  }
});
