import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

// The card matches its reference (teckstack.md 10 #19; design.md 8; step 4.5). The baseline is a
// screenshot of docs/card-mock.html's card (the mock wins for CSS); the PlayerCard at its 600 px
// base size (the /dev/design reference sample, same player, same placeholder photo) is compared
// with it. Allowed difference: the agreed plate-line exception (design.md 8.4) and glyph edges,
// about 0.3% of pixels when step 1.6 compared them by hand. Run inside the Playwright Docker image
// only: `pnpm test:visual` (`--update-snapshots` remakes the baseline from the mock).

const MOCK = readFileSync(path.join(process.cwd(), "docs", "card-mock.html"), "utf8");

test("the mock's card is the baseline", async ({ page }) => {
  await page.setContent(MOCK, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  expect(await page.locator(".w").screenshot({ animations: "disabled" })).toMatchSnapshot(
    "card-mock.png",
  );
});

test("PlayerCard renders like the mock", async ({ page }) => {
  await page.goto("/dev/design");
  const card = page.getByTestId("card-reference").locator(".player-card");
  await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  // only the card's own images (the gallery's lazy images further down never load)
  await card.evaluate((element) =>
    Promise.all(
      Array.from(element.querySelectorAll("img")).map((image) =>
        image.complete ? 0 : image.decode().catch(() => 0),
      ),
    ),
  );
  // the gallery puts the card at a fractional position: pin it to the corner for whole pixels
  await page.addStyleTag({
    content: `nextjs-portal { display: none !important; }
      [data-testid="card-reference"] .player-card { position: fixed !important; left: 0; top: 0; z-index: 2147483647; }`,
  });
  const shot = await page.screenshot({
    clip: { x: 0, y: 0, width: 600, height: 944 },
    animations: "disabled",
  });
  expect(shot).toMatchSnapshot("card-mock.png", { maxDiffPixelRatio: 0.01, threshold: 0.2 });
});
