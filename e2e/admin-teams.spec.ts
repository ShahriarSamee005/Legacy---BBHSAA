import { expect, test, type Browser, type Page } from "@playwright/test";

import {
  createPendingTeamFor,
  createPlayerFor,
  createTestUser,
  deleteTestUser,
  makeAdmin,
  signInAs,
  teamByName,
  type TestUser,
} from "./helpers/session";

// Admin approvals + create team (step 2.3; appflow.md 4b, 12; design.md 11.4). Needs local
// Supabase. Each test has an admin and a player (who asks for a team, or becomes an owner), each
// in their own browser context.

test.describe.configure({ timeout: 60_000 });

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

const suffix = () => Math.random().toString(36).slice(2, 8);

let adminUser: TestUser;
let player: TestUser;
let playerPersonId: string;

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
  player = await createTestUser(`E2E Owner ${suffix()}`);
  playerPersonId = await createPlayerFor(player);
});

test.afterEach(async () => {
  // the admin first: their cleanup removes the teams they reviewed or created
  await deleteTestUser(adminUser).catch(() => {});
  await deleteTestUser(player).catch(() => {});
});

async function pageAs(browser: Browser, user: TestUser) {
  const context = await browser.newContext();
  await signInAs(context, user);
  return context.newPage();
}

test("a non-admin gets a 404 on /admin/teams", async ({ browser }) => {
  const page = await pageAs(browser, player);
  const response = await page.goto("/admin/teams");
  expect(response?.status()).toBe(404);
});

test("an admin approves a pending team from the /admin queue", async ({ browser }) => {
  const name = `E2E Pending ${suffix()}`;
  await createPendingTeamFor(player, playerPersonId, name);

  const page = await pageAs(browser, adminUser);
  const errors = collectErrors(page);
  await page.goto("/admin");
  const item = page.getByRole("article", { name: `${name}: Pending` });
  await expect(item).toBeVisible();
  await expect(item.getByText(`Requested by`)).toBeVisible();
  await expect(item.getByRole("link", { name: player.fullName })).toBeVisible();

  await item.getByRole("button", { name: `Approve ${name}` }).click();
  await expect(item).toBeHidden();
  expect((await teamByName(name))?.status).toBe("active");

  await page.goto("/admin/teams?status=active");
  await expect(page.getByRole("article", { name: `${name}: Active` })).toBeVisible();
  expect(errors).toEqual([]);
});

test("an admin rejects a team with a reason, and the requester sees it", async ({ browser }) => {
  const name = `E2E Reject ${suffix()}`;
  await createPendingTeamFor(player, playerPersonId, name);

  const page = await pageAs(browser, adminUser);
  const errors = collectErrors(page);
  await page.goto("/admin/teams?status=pending");
  const item = page.getByRole("article", { name: `${name}: Pending` });
  await item.getByRole("button", { name: `Reject ${name}` }).click();

  const dialog = page.getByRole("dialog", { name: `Reject ${name}?` });
  await dialog.getByLabel("Reason").fill("  ");
  await dialog.getByRole("button", { name: "Reject team" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Give a reason");
  expect((await teamByName(name))?.status).toBe("pending");

  await dialog.getByLabel("Reason").fill("Not an alumni team");
  await dialog.getByRole("button", { name: "Reject team" }).click();
  await expect(dialog).toBeHidden();
  await expect(item).toBeHidden();
  const team = await teamByName(name);
  expect(team?.status).toBe("rejected");
  expect(team?.reject_reason).toBe("Not an alumni team");
  expect(errors).toEqual([]);

  const requester = await pageAs(browser, player);
  await requester.goto("/teams/register");
  const card = requester.getByRole("article", { name: `${name}: Rejected` });
  await expect(card).toContainText("Not an alumni team");
});

test("an admin creates a team for an existing person", async ({ browser }) => {
  const name = `E2E Admin FC ${suffix()}`;
  const page = await pageAs(browser, adminUser);
  const errors = collectErrors(page);
  await page.goto("/admin/teams");

  await page.getByRole("button", { name: "Create team" }).click();
  const sheet = page.getByRole("dialog", { name: "Create team" });
  await sheet.getByLabel("Team name").fill(name);
  await sheet.getByLabel("Short name").fill("adm");

  // no owner picked yet: the owner field says so
  await sheet.getByRole("button", { name: "Create team" }).click();
  await expect(sheet.getByText("Pick the owner.")).toBeVisible();

  await sheet.getByLabel("Search for the owner").fill(player.fullName);
  await sheet.getByRole("option", { name: new RegExp(player.fullName) }).click();
  await expect(sheet.getByRole("button", { name: "Change" })).toBeVisible();
  await sheet.getByRole("button", { name: "Create team" }).click();

  await expect(sheet).toBeHidden();
  await expect(page.getByRole("status")).toContainText(`Team created for ${player.fullName}`);
  await expect(page.getByRole("article", { name: `${name}: Active` })).toContainText(
    "Created by an admin for",
  );
  const team = await teamByName(name);
  expect(team?.status).toBe("active");
  expect(team?.requested_by).toBeNull();
  expect(team?.owner_person_id).toBe(playerPersonId);
  expect(errors).toEqual([]);
});

test("an admin creates a team for an unclaimed seed person (non-v4 id)", async ({ browser }) => {
  // supabase/seed.sql: Arif Rahman, id 5eed0000-…-000000000003 (not an RFC version-4 uuid)
  const name = `E2E Seed Owner FC ${suffix()}`;
  const page = await pageAs(browser, adminUser);
  const errors = collectErrors(page);
  await page.goto("/admin/teams");

  await page.getByRole("button", { name: "Create team" }).click();
  const sheet = page.getByRole("dialog", { name: "Create team" });
  await sheet.getByLabel("Team name").fill(name);
  await sheet.getByLabel("Short name").fill("SOF");
  await sheet.getByLabel("Search for the owner").fill("Arif Rahman");
  await sheet.getByRole("option", { name: /Arif Rahman/ }).click();
  await sheet.getByRole("button", { name: "Create team" }).click();

  await expect(sheet).toBeHidden();
  await expect(page.getByRole("status")).toContainText("Team created for Arif Rahman");
  expect((await teamByName(name))?.owner_person_id).toBe("5eed0000-0000-0000-0000-000000000003");
  expect(errors).toEqual([]);
});

test("an admin creates a team for a new unclaimed owner; a duplicate name is refused", async ({
  browser,
}) => {
  const name = `E2E Old Boys ${suffix()}`;
  const ownerName = `E2E Unclaimed ${suffix()}`;
  const page = await pageAs(browser, adminUser);
  const errors = collectErrors(page);
  await page.goto("/admin/teams");

  await page.getByRole("button", { name: "Create team" }).click();
  let sheet = page.getByRole("dialog", { name: "Create team" });
  await sheet.getByLabel("Team name").fill(name);
  await sheet.getByLabel("Short name").fill("OBFC");
  await sheet.getByRole("radio", { name: "New unclaimed owner" }).click();
  await sheet.getByLabel("Batch (optional)").fill("1950");
  await sheet.getByRole("button", { name: "Create team" }).click();
  await expect(sheet.getByText("Full name must be 2–80 characters.")).toBeVisible();
  await expect(sheet.getByText(/Batch year must be between 1961/)).toBeVisible();

  await sheet.getByLabel("Full name").fill(ownerName);
  await sheet.getByLabel("Batch (optional)").fill("1998");
  await sheet.getByLabel("Phone (optional)").fill("+880 1700-000000");
  await sheet.getByRole("button", { name: "Create team" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("status")).toContainText(`Team created for ${ownerName}`);

  const team = await teamByName(name);
  expect(team?.status).toBe("active");
  expect(team?.owner).toEqual({ full_name: ownerName, batch_year: 1998, account_id: null });
  // the phone is private: never on the page
  await expect(page.getByText("1700-000000")).toHaveCount(0);

  // same name again (any case): refused on the name field, before any new owner is made
  await page.getByRole("button", { name: "Create team" }).click();
  sheet = page.getByRole("dialog", { name: "Create team" });
  await sheet.getByLabel("Team name").fill(name.toUpperCase());
  await sheet.getByLabel("Short name").fill("OBF");
  await sheet.getByRole("radio", { name: "New unclaimed owner" }).click();
  await sheet.getByLabel("Full name").fill(`${ownerName} Two`);
  await sheet.getByRole("button", { name: "Create team" }).click();
  await expect(sheet.getByText("A team with this name already exists.")).toBeVisible();
  expect(errors).toEqual([]);
});
