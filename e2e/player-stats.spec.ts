import { expect, test, type Page } from "@playwright/test";

// Player stats on the profile (step 4.2; prd.md 5.2 P2–P4; appflow.md 9; design.md 11.1), against
// the local seed's Founders Cup 2025 (supabase/seed.sql). Other specs play matches with the same
// seed teams at the same time, so these check named seed results rather than exact totals.

const SABBIR = "5eed0000-0000-0000-0000-000000000004"; // FWD, Blue Birds United, scored in the seed
const NAYEEM = "5eed0000-0000-0000-0000-000000000009"; // FWD, no team, never played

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

test.describe("player stats", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`shows form, career stats, tournaments and recent matches at 360 px in ${theme}`, async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(`/players/${SABBIR}`);
      await expect(page.getByRole("heading", { level: 1, name: "Sabbir Ahmed" })).toBeVisible();

      // Form: W/D/L pills with their names for screen readers
      await expect(page.getByRole("group", { name: /^Form, latest first: / })).toBeVisible();

      // Career stats: the prd.md P2 list
      const career = page.getByRole("region", { name: "Career stats" });
      for (const label of [
        "Appearances",
        "Starts",
        "Goals",
        "Assists",
        "Clean sheets",
        "Saves",
        "Man of the Match",
        "Best Defender",
        "Yellow cards",
        "Red cards",
      ]) {
        await expect(career.getByText(label, { exact: true })).toBeVisible();
      }

      // By tournament: closed until tapped, then the list and the tournament link
      const byTournament = page.getByRole("region", { name: "By tournament" });
      const founders = byTournament.locator("details").filter({ hasText: "Founders Cup 2025" });
      await expect(founders).toContainText("3 apps · 2 goals · 0 assists");
      await expect(founders.getByRole("link", { name: "Tournament page" })).toBeHidden();
      await founders.locator("summary").click();
      await expect(founders.getByRole("link", { name: "Tournament page" })).toHaveAttribute(
        "href",
        "/tournaments/founders-cup-2025",
      );

      // Recent matches: the final won on penalties is a D with its note; rows open the match
      const recent = page.getByRole("region", { name: "Recent matches" });
      const final = recent
        .getByRole("link", { name: /won 4–3 on penalties/ })
        .filter({ hasText: "Founders Cup 2025" });
      await expect(final).toBeVisible();
      await expect(final).toContainText("D");
      await expect(final).toContainText("Won 4–3 on penalties");
      await expect(final).toContainText("1 goal");
      await expect(final).toHaveAttribute("href", "/matches/5eed0000-0000-0000-0000-000000000b03");
      await expect(
        recent
          .getByRole("link", { name: /^Win 2–1 against Night Owls FC/ })
          .filter({ hasText: "Founders Cup 2025" }),
      ).toContainText("Man of the Match");

      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });
  }

  test("a player who never played sees one empty state", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`/players/${NAYEEM}`);
    await expect(page.getByRole("heading", { level: 1, name: "Nayeem Chowdhury" })).toBeVisible();
    await expect(
      page.getByText("No matches yet. Stats show here after the first match."),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "Career stats" })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
