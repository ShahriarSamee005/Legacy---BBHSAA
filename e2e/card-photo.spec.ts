import { execSync } from "node:child_process";

import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

import { createTestUser, deleteTestUser, signInAs, type TestUser } from "./helpers/session";

// The card photo step (step 1.7, design.md 9, appflow.md 2a). Needs local Supabase.
// Photos are made on the fly (no stock photos): a plain picture has no face, so these cover the
// no-face path, the small-photo and wrong-type warnings, the "photo tools didn't load" fallback,
// and a full save. Real face finding is checked by hand on phones (plan.md Gate 1).

test.describe.configure({ timeout: 60_000 });

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

/** A landscape-ish picture with no face: sky over grass. */
async function plainPhoto(width = 1200, height = 1500) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="60%" fill="#7fb7dd"/><rect y="60%" width="100%" height="40%" fill="#2f6326"/>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

/** The local stack's API URL and secret key (same source as helpers/session.ts). */
function localAdmin() {
  const out = execSync("pnpm -s supabase status -o env", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const read = (key: string) => out.match(new RegExp(`^${key}="?([^"\\n]*)"?`, "m"))?.[1] ?? "";
  return { api: read("API_URL"), key: read("SECRET_KEY") };
}

/** The caller's saved card fields, read with the local secret key. */
async function savedCard(user: TestUser) {
  const { api, key } = localAdmin();
  const response = await fetch(
    `${api}/rest/v1/people?account_id=eq.${user.id}&select=id,photo_path,football_profiles(card_cutout_path,card_photo_mode,card_crop)`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } },
  );
  const [row] = (await response.json()) as {
    id: string;
    photo_path: string | null;
    football_profiles: {
      card_cutout_path: string | null;
      card_photo_mode: string;
      card_crop: { x: number; y: number; zoom: number } | null;
    };
  }[];
  return row!;
}

/** Removes the test player's files from the avatars bucket. */
async function removePhotos(user: TestUser) {
  const { api, key } = localAdmin();
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "content-type": "application/json",
  };
  const row = await savedCard(user).catch(() => null);
  if (!row) return;
  const list = await fetch(`${api}/storage/v1/object/list/avatars`, {
    method: "POST",
    headers,
    body: JSON.stringify({ prefix: `${row.id}/`, limit: 100 }),
  });
  const files = ((await list.json()) as { name: string }[]).map((f) => `${row.id}/${f.name}`);
  if (files.length > 0) {
    await fetch(`${api}/storage/v1/object/avatars`, {
      method: "DELETE",
      headers,
      body: JSON.stringify({ prefixes: files }),
    });
  }
}

let user: TestUser;

test.beforeEach(async ({ context }, testInfo) => {
  user = await createTestUser(`E2E Photo ${testInfo.title.slice(0, 12)}`);
  await signInAs(context, user);
});

test.afterEach(async () => {
  await removePhotos(user).catch(() => {});
  await deleteTestUser(user).catch(() => {});
});

async function createId(page: Page) {
  await page.goto("/onboarding?step=create"); // the create form (2.6: /onboarding opens on the claim search)
  await page.getByLabel("Batch").fill("2016");
  await page.getByRole("radio", { name: /^DEF/ }).click();
  await page.getByRole("button", { name: "Create my football ID" }).click();
  await page.waitForURL(/\/onboarding\?step=photo$/);
}

const note = (page: Page, text: string) => page.getByRole("alert").filter({ hasText: text });

test("onboarding: the photo step comes after the football ID and can be skipped", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await createId(page);
  await expect(page.getByRole("heading", { name: "Add your card photo" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Take photo" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose from gallery" })).toBeVisible();
  await expect(page.getByText("Face the camera, shoulders in view, good light.")).toBeVisible();

  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.waitForURL(/\/players\/[0-9a-f-]{36}(\?view=card(&reveal=1)?)?$/);
  expect((await savedCard(user)).photo_path).toBeNull();
  expect(errors).toEqual([]);
});

test("a photo without a face: warning, centred crop, cut-out made, saved and shown on /me", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await createId(page);

  await page.getByTestId("photo-gallery-input").setInputFiles({
    name: "field.jpg",
    mimeType: "image/jpeg",
    buffer: await plainPhoto(),
  });
  const preview = page.getByTestId("photo-preview");
  await expect(preview).toBeVisible({ timeout: 30_000 });
  await expect(note(page, "We couldn't find a face, position it yourself.")).toBeVisible();
  await expect(page.getByLabel("Keep original background")).toBeVisible(); // a cut-out was made
  await expect(note(page, "Small photo")).toHaveCount(0);

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForURL(/\/players\/[0-9a-f-]{36}(\?view=card(&reveal=1)?)?$/);

  const saved = await savedCard(user);
  expect(saved.photo_path).toMatch(new RegExp(`^${saved.id}/[0-9a-f-]{36}\\.webp$`));
  expect(saved.football_profiles.card_cutout_path).toBe(
    saved.photo_path!.replace(".webp", "-cutout.png"),
  );
  expect(saved.football_profiles.card_photo_mode).toBe("cutout");
  // centred at zoom 1 (the cropper rounds to whole pixels, so allow ±0.001)
  const crop = saved.football_profiles.card_crop!;
  expect(crop.x).toBeCloseTo(0.5, 2);
  expect(crop.y).toBeCloseTo(0.5, 2);
  expect(crop.zoom).toBe(1);

  // /me shows the card with the cut-out
  await page.goto("/me");
  const card = page.getByRole("figure", { name: /^Player card:/ });
  await expect(card.locator(".pc-ph img")).toHaveAttribute("src", /-cutout\.png$/);
  expect(errors).toEqual([]);
});

test("Keep original background saves original mode; a small photo warns", async ({ page }) => {
  await createId(page);
  await page.getByTestId("photo-gallery-input").setInputFiles({
    name: "small.jpg",
    mimeType: "image/jpeg",
    buffer: await plainPhoto(480, 600),
  });
  await expect(page.getByTestId("photo-preview")).toBeVisible({ timeout: 30_000 });
  await expect(note(page, "Small photo, your card may look blurry.")).toBeVisible();

  await page.getByLabel("Keep original background").click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForURL(/\/players\/[0-9a-f-]{36}(\?view=card(&reveal=1)?)?$/);
  expect((await savedCard(user)).football_profiles.card_photo_mode).toBe("original");
});

test("photo tools that don't load fall back to a manual crop with the original background", async ({
  page,
}) => {
  await page.route("**/mediapipe/**", (route) => route.abort());
  await createId(page);
  await page.getByTestId("photo-gallery-input").setInputFiles({
    name: "field.jpg",
    mimeType: "image/jpeg",
    buffer: await plainPhoto(),
  });
  await expect(page.getByTestId("photo-preview")).toBeVisible({ timeout: 30_000 });
  await expect(
    note(page, "We couldn't remove the background on this phone. Position your photo yourself."),
  ).toBeVisible();
  await expect(page.getByLabel("Keep original background")).toHaveCount(0);

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForURL(/\/players\/[0-9a-f-]{36}(\?view=card(&reveal=1)?)?$/);
  const saved = await savedCard(user);
  expect(saved.football_profiles.card_photo_mode).toBe("original");
  expect(saved.football_profiles.card_cutout_path).toBeNull();
});

test("a file that isn't JPG, PNG or WebP is refused", async ({ page }) => {
  await createId(page);
  const gif = await sharp({
    create: { width: 40, height: 40, channels: 3, background: "#123456" },
  })
    .gif()
    .toBuffer();
  await page.getByTestId("photo-gallery-input").setInputFiles({
    name: "anim.gif",
    mimeType: "image/gif",
    buffer: gif,
  });
  await expect(note(page, "Use a JPG or PNG photo.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose from gallery" })).toBeVisible();
});

test("/me: Change card photo opens the step and the zoom slider changes the card", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await createId(page);
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.waitForURL(/\/players\//);

  await page.goto("/me");
  await expect(page.getByRole("heading", { name: "Your card" })).toBeVisible();
  await page.getByRole("button", { name: "Change card photo" }).click();
  const sheet = page.getByRole("dialog", { name: "Change card photo" });
  await expect(sheet).toBeVisible();

  await sheet.getByTestId("photo-gallery-input").setInputFiles({
    name: "field.jpg",
    mimeType: "image/jpeg",
    buffer: await plainPhoto(),
  });
  const photo = sheet.getByTestId("photo-preview").locator(".pc-ph img");
  await expect(photo).toBeVisible({ timeout: 30_000 });

  // zoom in with the keyboard on the slider: the card's photo scales
  await sheet.getByRole("slider", { name: "Zoom" }).focus();
  await page.keyboard.press("End");
  await expect(photo).toHaveCSS("transform", /matrix\(3, 0, 0, 3/);

  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet).toBeHidden({ timeout: 30_000 });
  await expect(
    page.getByRole("figure", { name: /^Player card:/ }).locator(".pc-ph img"),
  ).toHaveAttribute("src", /\/avatars\//);
  expect((await savedCard(user)).football_profiles.card_crop?.zoom).toBe(3);
  expect(errors).toEqual([]);
});
