import { expect, test, type APIResponse } from "@playwright/test";

// Story and link-preview images (step 4.5; prd.md P6, P7; teckstack.md 7; design.md 8.9), against
// the local seed (supabase/seed.sql). The routes render with the server's own Chromium
// (`pnpm exec playwright-core install chromium`, CLAUDE.md) and cache in generated-cards.

const SABBIR = "5eed0000-0000-0000-0000-000000000004";

/** Width and height from a PNG's IHDR chunk. */
async function pngSize(response: APIResponse) {
  const bytes = await response.body();
  expect(bytes.subarray(1, 4).toString("ascii")).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test.describe("card images", () => {
  test.describe.configure({ timeout: 90_000 });

  test("story is 1080 × 1920 and preview 1200 × 630; a repeat comes from the cache", async ({
    request,
  }) => {
    const story = await request.get(`/api/card/${SABBIR}/story.png`, { timeout: 60_000 });
    expect(story.status()).toBe(200);
    expect(story.headers()["content-type"]).toBe("image/png");
    expect(await pngSize(story)).toEqual({ width: 1080, height: 1920 });

    const og = await request.get(`/api/card/${SABBIR}/og.png`, { timeout: 60_000 });
    expect(og.status()).toBe(200);
    expect(await pngSize(og)).toEqual({ width: 1200, height: 630 });

    // both were rendered in one go: the repeat is a cache read, no browser
    const started = Date.now();
    const again = await request.get(`/api/card/${SABBIR}/story.png`);
    expect(again.status()).toBe(200);
    expect(Date.now() - started).toBeLessThan(3_000);
    expect((await again.body()).equals(await story.body())).toBe(true);
  });

  test("no card, no image", async ({ request }) => {
    expect(
      (await request.get("/api/card/00000000-0000-4000-8000-000000000000/story.png")).status(),
    ).toBe(404);
    expect((await request.get("/api/card/not-a-person/og.png")).status()).toBe(404);
    // a deleted profile (seed) has no public card
    expect(
      (await request.get("/api/card/5eed0000-0000-0000-0000-000000000015/story.png")).status(),
    ).toBe(404);
  });

  test("a profile link carries the card as its preview image", async ({ page }) => {
    await page.goto(`/players/${SABBIR}`);
    const image = page.locator('meta[property="og:image"]');
    await expect(image).toHaveAttribute(
      "content",
      new RegExp(`^https?://[^/]+/api/card/${SABBIR}/og\\.png$`),
    );
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute(
      "content",
      "1200",
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );
  });
});

test.describe("Share to story", () => {
  test.describe.configure({ timeout: 90_000 });

  test("sits under the card at 360 px", async ({ page }) => {
    await page.goto(`/players/${SABBIR}?view=card`);
    await expect(page.getByRole("button", { name: "Share to story" })).toBeVisible();
  });

  test.describe("on desktop", () => {
    test.use({ viewport: { width: 1280, height: 900 } });

    test("without file sharing it downloads the PNG", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      // desktop browsers without Web Share for files take the download path
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true });
      });
      await page.goto(`/players/${SABBIR}`);
      const download = page.waitForEvent("download", { timeout: 60_000 });
      await page.getByRole("button", { name: "Share to story" }).click();
      expect((await download).suggestedFilename()).toBe("legacy-sabbir-card.png");
      await expect(page.getByRole("button", { name: "Share to story" })).toBeEnabled();
      expect(errors).toEqual([]);
    });
  });
});
