import crypto from "node:crypto";

import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

import {
  createPlayerFor,
  createTestUser,
  deleteTestUser,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Register a team (step 2.2; appflow.md 4a, design.md 11.3): needs a football ID, the form with
// a cropped logo and the eyedropper, the Pending state, and the duplicate-name error.
// Needs local Supabase running (pnpm db:start); CI starts it for the e2e job.

const MAROON = "#8B1E3F";

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

/** A solid-colour square PNG: the eyedropper must read MAROON back from it. */
async function solidLogo() {
  return sharp({
    create: { width: 96, height: 96, channels: 4, background: MAROON },
  })
    .png()
    .toBuffer();
}

let user: TestUser;

test.beforeEach(async ({ context }, testInfo) => {
  user = await createTestUser(`E2E ${testInfo.title.slice(0, 20)}`);
  await signInAs(context, user);
});

test.afterEach(async () => {
  await deleteTestUser(user).catch(() => {});
});

test("an account without a football ID is sent to onboarding", async ({ page }) => {
  await page.goto("/teams/register");
  await expect(page).toHaveURL(/\/onboarding$/);
});

test("a player registers a team with a logo, picks its colour, and sees it pending", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await createPlayerFor(user);
  const name = `E2E FC ${crypto.randomUUID().slice(0, 8)}`;

  await page.goto("/teams/register");
  await expect(page.getByRole("heading", { level: 1, name: "Register a team" })).toBeVisible();

  await page.getByLabel("Team name").fill(name);
  await page.getByLabel("Short name").fill("efc");

  // logo: pick → crop → use
  await page.getByLabel("Logo", { exact: true }).setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: await solidLogo(),
  });
  await expect(page.getByTestId("logo-cropper")).toBeVisible();
  await page.getByRole("button", { name: "Use this square" }).click();
  await expect(page.getByRole("img", { name: "Logo preview" })).toBeVisible();

  // eyedropper: tap the logo, the hex field reads its colour
  await page.getByRole("button", { name: "Pick from logo" }).click();
  const sampler = page.getByRole("img", { name: /Logo: tap to pick a colour/ });
  await sampler.click({ position: { x: 60, y: 60 } });
  await expect(page.getByPlaceholder("#2460A8")).toHaveValue(MAROON);
  await expect(page.getByTestId("team-colour-chip")).toHaveCSS(
    "background-color",
    "rgb(139, 30, 63)",
  );
  await page.getByRole("button", { name: "Done" }).click();

  // live preview follows the fields
  const preview = page.getByTestId("team-preview");
  await expect(preview.getByText(name)).toBeVisible();
  await expect(preview.getByText("EFC", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Register team" }).click();
  await page.waitForURL(/\/teams\/register\?submitted=[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: "Team registered" })).toBeVisible();
  const card = page.getByRole("article", { name: `${name}: Pending` });
  await expect(card).toBeVisible();
  await expect(card.getByText("Pending")).toBeVisible();
  await expect(card.getByRole("img", { name: name })).toBeVisible(); // the uploaded logo

  // the request stays listed, and the same name can't be used again
  await page.getByRole("link", { name: "Register another team" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Your teams" })).toBeVisible();
  await page.getByLabel("Team name").fill(name.toLowerCase());
  await page.getByLabel("Short name").fill("EFC");
  await page.getByRole("button", { name: "Register team" }).click();
  await expect(page.getByText("A team with this name already exists.")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
  expect(errors).toEqual([]);
});

test("field rules show inline before anything is sent", async ({ page }) => {
  await createPlayerFor(user);
  await page.goto("/teams/register");
  await page.getByLabel("Team name").fill("X");
  await page.getByLabel("Short name").fill("AB");
  await page.getByPlaceholder("#2460A8").fill("blue");
  await page.getByRole("button", { name: "Register team" }).click();
  await expect(page.getByText("Team name must be 2–60 characters.")).toBeVisible();
  await expect(page.getByText("Short name must be 3–4 letters.")).toBeVisible();
  await expect(page.getByText("Team colour must be a hex colour like #2460A8.")).toBeVisible();
  await expect(page).toHaveURL(/\/teams\/register$/);
});
