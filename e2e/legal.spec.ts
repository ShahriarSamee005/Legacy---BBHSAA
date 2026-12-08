import { expect, test, type Page } from "@playwright/test";

// /privacy and /data-deletion (step 1.9, appflow.md 1 LEGAL): public, static, built from
// docs/legal/*.md. Facebook links to both before the app can go Live.

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

const PAGES = [
  { path: "/privacy", heading: "Privacy Policy — Legacy", section: "What we collect" },
  { path: "/data-deletion", heading: "Data Deletion Instructions — Legacy", section: "How to ask" },
] as const;

for (const { path, heading, section } of PAGES) {
  for (const theme of ["dark", "light"] as const) {
    test(`${path} works without signing in, at 360 px in ${theme}`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);

      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: section })).toBeVisible();
      const text = await page.locator("main").innerText();
      expect(text, "every [BRACKETED] item is filled in").not.toMatch(/\[[A-Z][A-Z ]+\]/);
      expect(text, "the reviewer's draft note isn't shown").not.toContain("Draft.");

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
      expect(errors).toEqual([]);
    });
  }
}

test("the privacy policy links to the data deletion page", async ({ page }) => {
  await page.goto("/privacy");
  await page.getByRole("link", { name: "Data deletion" }).click();
  await expect(page).toHaveURL(/\/data-deletion$/);
});

test("the login page links to the privacy policy", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Privacy policy" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacy Policy — Legacy" }),
  ).toBeVisible();
});

test("the home page says what Legacy is and links the privacy pages", async ({ page }) => {
  await page.goto("/");
  const footer = page.locator("footer").filter({ hasText: "Legacy is the Blue Bird" });
  await expect(footer).toBeVisible();
  await expect(footer.getByRole("link", { name: "Privacy policy" })).toHaveAttribute(
    "href",
    "/privacy",
  );
  await footer.getByRole("link", { name: "Data deletion" }).click();
  await expect(page).toHaveURL(/\/data-deletion$/);
});
