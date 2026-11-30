import { expect, test, type Page } from "@playwright/test";

// PlayerCard states on /dev/design (step 1.6, design.md 8.8, 12). Runs where the gallery is
// enabled (pnpm dev, CI with ENABLE_DEV_DESIGN=1).

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

const card = (page: Page, label: string) => page.getByRole("figure", { name: label }).first();

test.describe("PlayerCard on /dev/design", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`shows every state at 360 px in ${theme} without errors`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto("/dev/design");
      await expect(page.getByRole("heading", { level: 2, name: "Player card" })).toBeVisible();

      // aria-label (design.md 12), rating or NEW (8.8)
      await expect(card(page, "Player card: Rahim Chowdhury, DEF, rating 78")).toBeVisible();
      await expect(card(page, "Player card: Nayeem Islam, DEF, rating NEW")).toBeVisible();
      await expect(
        card(page, "Player card: Nayeem Islam, DEF, rating NEW").locator(".pc-rt i"),
      ).toHaveText("NEW");

      // Six stats by position, readable as text; placeholder zeros
      const gk = card(page, "Player card: Tanvir Ahmed, GK, rating 81");
      await expect(gk.locator(".pc-lb")).toHaveText(["APP", "CS", "SAV", "MOM", "WIN", "BDF"]);
      await expect(gk.getByText("Saves: 96")).toBeAttached();
      await expect(
        card(page, "Player card: Nayeem Islam, DEF, rating NEW").locator(".pc-v"),
      ).toHaveText(["0", "0", "0", "0", "0", "0"]);

      // Free agent: plate reads "Free agent"
      await expect(
        card(page, "Player card: Rafiq Mia, FWD, rating NEW").locator(".pc-tm"),
      ).toHaveText("Free agent");

      // No batch: medal shows a dash
      await expect(
        card(page, "Player card: Imran Khan, DEF, rating 61").locator(".pc-md text").first(),
      ).toHaveText("—");

      // Long name: first + last name when even 24 px is too wide
      await expect(
        card(page, "Player card: Muhammad Abdur Rahman Chowdhury, DEF, rating 68").locator(
          ".pc-nm",
        ),
      ).toHaveText("Muhammad Chowdhury");

      await expect(
        card(page, "Player card: Mohammed Shahriar Rahman Chowdhury, FWD, rating 77").locator(
          ".pc-nm",
        ),
      ).toHaveText("Mohammed Chowdhury");
      await expect(
        card(page, "Player card: Mohammed Shahriar Kabir Khan, GK, rating 70").locator(".pc-nm"),
      ).toHaveText("Mohammed Shahriar Kabir Khan");

      // No logo and no short name: initials from the team name (design.md 8.8)
      await expect(
        card(page, "Player card: Shakib Rahman, FWD, rating 99").locator(".pc-shield text"),
      ).toHaveText("GVR");

      // Every card draws the plate line, and the plate has no bottom border (design.md 8.4)
      const plates = await page.locator(".player-card").evaluateAll((cards) =>
        cards.map((c) => ({
          line: c.querySelector(".pc-tmline") !== null,
          border: getComputedStyle(c.querySelector(".pc-tm") as Element).borderBottomWidth,
        })),
      );
      for (const plate of plates) expect(plate).toEqual({ line: true, border: "0px" });

      // No name is wider than 300 px and no team name runs past the plate's cut (base px)
      const widths = await page.locator(".player-card").evaluateAll((cards) =>
        cards.map((c) => ({
          name: (c.querySelector(".pc-nm") as HTMLElement).offsetWidth,
          team: (c.querySelector(".pc-tm span") as HTMLElement).offsetWidth,
        })),
      );
      expect(widths.length).toBeGreaterThan(10);
      for (const w of widths) {
        expect(w.name).toBeLessThanOrEqual(300);
        expect(w.team).toBeLessThanOrEqual(241);
      }

      // The unbreakable name is cut with an ellipsis
      const cut = await card(page, "Player card: Abdulmuhaiminulislamchowdhurykhan, MID, rating 64")
        .locator(".pc-nm")
        .evaluate((el) => el.scrollWidth > el.clientWidth);
      expect(cut).toBe(true);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
      expect(errors).toEqual([]);
    });
  }

  test("long-name cards fit a 320 px screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto("/dev/design");
    const block = page.getByTestId("long-names-288");
    await expect(block.locator(".pc-nm")).toHaveText([
      "Mohammed Shahriar Kabir Khan",
      "Mohammed Chowdhury",
    ]);
    // the 288 px cards stay inside the 320 px viewport (sparkles may reach the page padding)
    const boxes = await block
      .locator(".player-card")
      .evaluateAll((cards) => cards.map((c) => c.getBoundingClientRect().right));
    for (const right of boxes) expect(right).toBeLessThanOrEqual(320);
  });

  test("scales from the width prop and keeps the 600 × 944 ratio", async ({ page }) => {
    await page.goto("/dev/design");
    const sizes = await page
      .locator(".player-card")
      .evaluateAll((cards) => cards.map((c) => [c.clientWidth, c.clientHeight]));
    const widths = new Set(sizes.map(([w]) => w));
    for (const w of [328, 288, 160, 120, 600]) expect(widths).toContain(w);
    for (const [w, h] of sizes) expect(Math.abs(h - (w * 944) / 600)).toBeLessThanOrEqual(1);
  });
});
