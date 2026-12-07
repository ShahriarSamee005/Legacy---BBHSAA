import { expect, test, type Page } from "@playwright/test";

import {
  blockAccount,
  createTestUser,
  deleteAccountRow,
  deleteTestUser,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Signed-in flows (step 1.5): onboarding, /me, sign-out, and blocked users being signed out.
// Needs local Supabase running (pnpm db:start); CI starts it for the e2e job.

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

let user: TestUser;

test.beforeEach(async ({ context }, testInfo) => {
  user = await createTestUser(`E2E ${testInfo.title.slice(0, 20)}`);
  await signInAs(context, user);
});

test.afterEach(async () => {
  await deleteTestUser(user).catch(() => {});
});

async function createFootballId(
  page: Page,
  fields: { batch?: string; position: string; phone?: string },
) {
  // the create form is step=create; /onboarding opens on the claim search (2.6)
  await page.goto("/onboarding?step=create");
  if (fields.batch) await page.getByLabel("Batch").fill(fields.batch);
  await page.getByRole("radio", { name: new RegExp(`^${fields.position}`) }).click();
  if (fields.phone) await page.getByLabel("Phone").fill(fields.phone);
  await page.getByRole("button", { name: "Create my football ID" }).click();
  // step 3 is the card photo (1.7): skip it here
  await page.waitForURL(/\/onboarding\?step=photo$/);
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.waitForURL(/\/players\/[0-9a-f-]{36}(\?view=card(&reveal=1)?)?$/);
}

test("a new account is sent to onboarding and creates its football ID", async ({ page }) => {
  const errors = collectErrors(page);

  await page.goto("/me");
  await expect(page).toHaveURL(/\/onboarding$/);
  // step 1 is the claim search (2.6); "Create my football ID" leads to the form
  await expect(page.getByRole("heading", { name: "Has someone already added you?" })).toBeVisible();
  await page.getByRole("link", { name: "Create my football ID" }).click();
  await expect(page).toHaveURL(/\/onboarding\?step=create$/);
  await expect(page.getByRole("heading", { name: "Create your football ID" })).toBeVisible();
  await expect(page.getByLabel("Full name")).toHaveValue(user.fullName); // prefilled from the login

  await createFootballId(page, { batch: "2014", position: "MID", phone: "+880 1799-123456" });

  await expect(page.getByRole("heading", { level: 1, name: user.fullName })).toBeVisible();
  await expect(page.getByTitle("Midfielder")).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/me");
  // the phone never shows on the public profile
  expect(await page.content()).not.toContain("1799-123456");
  expect(errors).toEqual([]);
});

test("onboarding shows field errors and keeps what was typed", async ({ page }) => {
  await page.goto("/onboarding?step=create");
  await page.getByLabel("Full name").fill("X");
  await page.getByLabel("Batch").fill("1950");
  await page.getByLabel("Phone").fill("call me");
  await page.getByRole("button", { name: "Create my football ID" }).click();

  await expect(page.getByText("Full name must be 2–80 characters.")).toBeVisible();
  await expect(page.getByText(/Batch year must be between 1961 and \d{4}\./)).toBeVisible();
  await expect(page.getByText("Pick your position.")).toBeVisible();
  await expect(page.getByText(/Use 7–20 digits/)).toBeVisible();
  await expect(page).toHaveURL(/\/onboarding\?step=create$/);
  await expect(page.getByLabel("Batch")).toHaveValue("1950");
});

test("/me edits the profile, including the private phone", async ({ page }) => {
  await createFootballId(page, { position: "DEF" });

  await page.goto("/me");
  await expect(page.getByRole("heading", { name: "My profile" })).toBeVisible();
  await page.getByLabel("Nickname").fill("Wall");
  await page.getByLabel("Bio").fill("Left-footed centre back.");
  await page.getByLabel("Phone").fill("01712-000111");
  await page.getByRole("radio", { name: /^GK/ }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved ✓");

  await page.reload();
  await expect(page.getByLabel("Nickname")).toHaveValue("Wall");
  await expect(page.getByLabel("Phone")).toHaveValue("01712-000111");

  await page.getByRole("link", { name: "View my profile" }).click();
  await expect(page.getByText("“Wall”")).toBeVisible();
  await expect(page.getByText("Left-footed centre back.")).toBeVisible();
  await expect(page.getByTitle("Goalkeeper")).toBeVisible();
  // load the profile fresh: after moving from /me, the page still holds /me's own data
  await page.reload();
  expect(await page.content()).not.toContain("01712-000111");
});

test("an account with a football ID skips onboarding", async ({ page }) => {
  await createFootballId(page, { position: "FWD" });
  // onboarding ends on the card view (step 4.4); /onboarding redirects to the plain profile
  const profileUrl = page.url().split("?")[0];
  await page.goto("/onboarding");
  await expect(page).toHaveURL(profileUrl);
});

test("onboarding shows who is signed in and can sign out (step 2.9)", async ({ page }) => {
  // on a phone, /me sends an account without a football ID back to onboarding, so onboarding
  // itself must offer Sign out (appflow.md 2 "Who is signed in")
  for (const path of ["/onboarding", "/onboarding?step=create"]) {
    await page.goto(path);
    await expect(page.getByText(`Signed in as ${user.email}`)).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  }

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  await page.goto("/me");
  await expect(page).toHaveURL(/\/login/);
});

test("signed-in navigation shows Me, and Sign out works from /me", async ({ page }) => {
  await createFootballId(page, { position: "MID" });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Me", exact: true })).toBeVisible();

  await page.goto("/me");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(nav.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
});

test("a blocked account is signed out and sees the blocked screen", async ({ page }) => {
  await blockAccount(user);
  await page.goto("/players");
  await expect(page).toHaveURL(/\/login\?blocked=admin$/);
  await expect(page.getByRole("heading", { name: "This account can't be used" })).toBeVisible();
  // the admin's written reason is never shown
  expect(await page.content()).not.toContain("e2e: blocked by an admin");

  // signed out: going home shows "Sign in" again
  await page.goto("/");
  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Sign in" }),
  ).toBeVisible();
});

test("a login without an accounts row is treated as blocked", async ({ page }) => {
  await deleteAccountRow(user);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login\?blocked=missing_account$/);
  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
});
