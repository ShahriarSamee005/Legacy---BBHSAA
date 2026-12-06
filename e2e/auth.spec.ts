import { expect, test, type Page } from "@playwright/test";

// Sign-in screens (step 1.4). A real Google sign-in can't be automated: it's checked by hand
// locally and on real phones at Gate 1. These tests cover every screen and every error path.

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

test("Continue with Google asks Google to show its account chooser (step 2.9)", async ({
  page,
}) => {
  // stop at the sign-in address: the test never reaches Google itself
  const seen: { url?: URL } = {};
  await page.route("**/auth/v1/authorize**", async (route) => {
    seen.url = new URL(route.request().url());
    await route.abort();
  });
  await page.goto("/login");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect.poll(() => seen.url?.searchParams.get("provider")).toBe("google");
  expect(seen.url?.searchParams.get("prompt")).toBe("select_account");
});

test.describe("login page", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`shows Google then Facebook, at 360 px in ${theme} mode`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto("/login");

      // design.md 11.2: Google first (primary), then Facebook (step 1.9)
      await expect(page.getByRole("button", { name: /^Continue with/ })).toHaveText([
        "Continue with Google",
        "Continue with Facebook",
      ]);
      await expect(page.getByText("Your alumni football ID")).toBeVisible();
      await expect(
        page.getByText("We use your email to keep one profile per person."),
      ).toBeVisible();
      await expect(page.getByRole("link", { name: "Privacy policy" })).toHaveAttribute(
        "href",
        "/privacy",
      );
      // (Next adds its own empty role="alert" route announcer, so match our message by text.)
      await expect(page.getByRole("alert").filter({ hasText: /S/ })).toHaveCount(0);
      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });
  }

  test("shows the generic error after a failed sign-in", async ({ page }) => {
    await page.goto("/login?error=signin");
    await expect(
      page.getByRole("alert").filter({ hasText: "Sign-in didn't work. Please try again." }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  });

  test("ignores an unknown blocked reason", async ({ page }) => {
    await page.goto("/login?blocked=anything-else");
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
  });
});

test.describe("auth callback errors", () => {
  test("a provider that gave no email ends on the 'use Google' screen", async ({ page }) => {
    await page.goto(
      "/auth/callback?error=server_error&error_description=Error+getting+user+email+from+external+provider",
    );
    await expect(page).toHaveURL(/\/login\?blocked=no_email$/);
    await expect(page.getByRole("heading", { name: "We need an email" })).toBeVisible();
    await expect(page.getByText("We need an email. Please continue with Google.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  });

  test("any other provider error shows the generic sign-in error", async ({ page }) => {
    await page.goto(
      "/auth/callback?error=access_denied&error_description=The+user+denied+the+request",
    );
    await expect(page).toHaveURL(/\/login\?error=signin$/);
    await expect(
      page.getByRole("alert").filter({ hasText: "Sign-in didn't work. Please try again." }),
    ).toBeVisible();
  });

  test("a callback without a code shows the generic sign-in error", async ({ page }) => {
    await page.goto("/auth/callback");
    await expect(page).toHaveURL(/\/login\?error=signin$/);
  });
});

test.describe("blocked screen", () => {
  const cases = [
    {
      reason: "blocklisted",
      title: "This account can't be used",
      body: "Contact the alumni association if you think this is a mistake.",
    },
    {
      reason: "admin",
      title: "This account can't be used",
      body: "Contact the alumni association if you think this is a mistake.",
    },
    {
      reason: "duplicate_email",
      title: "Use your first sign-in",
      body: "This email is already linked to another sign-in.",
    },
    {
      reason: "missing_account",
      title: "Something went wrong",
      body: "We couldn't finish setting up your account.",
    },
  ] as const;

  for (const { reason, title, body } of cases) {
    test(`${reason}: message and a way back home, at 360 px`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.goto(`/login?blocked=${reason}`);
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
      await expect(page.getByText(body)).toBeVisible();
      await expect(page.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
      await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });
  }
});
