import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";

import {
  addMember,
  createActiveTeamFor,
  createInvite,
  createPendingTeamFor,
  createPlayerFor,
  createTestUser,
  deleteTestUser,
  setTeamCaptain,
  signInAs,
  teamMembers,
  teamState,
  type TestUser,
} from "./helpers/session";

// Squad management (step 2.5; appflow.md 5, 6; design.md 11.3), /me/invites, /me/teams and Leave
// team. Needs local Supabase. Each test has an owner (A) of an active team, its captain (B, in
// the squad with #10), a free agent (D) and an outsider (E), each with a football ID.

test.describe.configure({ timeout: 60_000 });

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

const suffix = () => Math.random().toString(36).slice(2, 8);

let tag: string;
let owner: TestUser;
let captain: TestUser;
let freeAgent: TestUser;
let outsider: TestUser;
let ownerPerson: string;
let captainPerson: string;
let freeAgentPerson: string;
let teamId: string;
let teamName: string;

test.beforeEach(async () => {
  tag = suffix();
  [owner, captain, freeAgent, outsider] = await Promise.all([
    createTestUser(`E2E Owner ${tag}`),
    createTestUser(`E2E Captain ${tag}`),
    createTestUser(`E2E Free ${tag}`),
    createTestUser(`E2E Outsider ${tag}`),
  ]);
  [ownerPerson, captainPerson, freeAgentPerson] = await Promise.all([
    createPlayerFor(owner),
    createPlayerFor(captain, { position: "MID" }),
    createPlayerFor(freeAgent, { position: "DEF" }),
    createPlayerFor(outsider),
  ]);
  teamName = `E2E Squad ${tag}`;
  teamId = await createActiveTeamFor(ownerPerson, teamName, "ESQ");
  await addMember(teamId, captainPerson, 10);
  await setTeamCaptain(teamId, captainPerson);
});

test.afterEach(async () => {
  // the owner first: removing his team ends the squad, invites and captaincy
  await deleteTestUser(owner).catch(() => {});
  for (const user of [captain, freeAgent, outsider]) await deleteTestUser(user).catch(() => {});
});

async function pageAs(browser: Browser, user: TestUser) {
  const context = await browser.newContext();
  await signInAs(context, user);
  return context.newPage();
}

const manage = (tab?: string) => `/teams/${teamId}/manage${tab ? `?tab=${tab}` : ""}`;

test.describe("access", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`the owner sees Squad, Invites, Claims and Team at 360 px in ${theme}`, async ({
      browser,
    }) => {
      const page = await pageAs(browser, owner);
      const errors = collectErrors(page);
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(manage());

      await expect(page.getByRole("heading", { level: 1, name: teamName })).toBeVisible();
      await expect(page.getByText("You're the owner")).toBeVisible();
      const tabs = page.getByRole("navigation", { name: "Manage team" }).getByRole("link");
      await expect(tabs).toHaveText(["Squad (1)", "Invites", "Claims", "Team"]);
      await expect(page.getByText(`E2E Captain ${tag}`)).toBeVisible();
      await expect(page.getByLabel(`Jersey number for E2E Captain ${tag}`)).toHaveValue("10");
      await expect(page.getByText("No captain yet.")).toHaveCount(0);
      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });
  }

  test("the captain has no Team tab", async ({ browser }) => {
    const page = await pageAs(browser, captain);
    await page.goto(manage("team"));
    const tabs = page.getByRole("navigation", { name: "Manage team" }).getByRole("link");
    await expect(tabs).toHaveText(["Squad (1)", "Invites", "Claims"]);
    await expect(page.getByText("You're the captain")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save changes" })).toHaveCount(0);
  });

  test("someone who doesn't run the team gets a 404", async ({ browser }) => {
    const page = await pageAs(browser, outsider);
    const response = await page.goto(manage());
    expect(response?.status()).toBe(404);
    await expect(
      page.getByText("We couldn't find this team, or you can't manage it."),
    ).toBeVisible();
  });

  test("a visitor is sent to sign in", async ({ page }) => {
    await page.goto(manage());
    await expect(page).toHaveURL(/\/login/);
  });

  test("the team page's Manage button shows for the captain", async ({ browser }) => {
    const page = await pageAs(browser, captain);
    await page.goto(`/teams/${teamId}`);
    await page.getByRole("link", { name: "Manage" }).click();
    await expect(page).toHaveURL(new RegExp(`/teams/${teamId}/manage`));
  });
});

test.describe("squad", () => {
  test("jersey numbers save inline and can't clash", async ({ browser }) => {
    await addMember(teamId, freeAgentPerson, null);
    const page = await pageAs(browser, captain);
    await page.goto(manage());

    await expect(
      page.getByText("Needs a jersey number before match day.", { exact: true }),
    ).toBeVisible();
    const jersey = page.getByLabel(`Jersey number for E2E Free ${tag}`);
    await jersey.fill("10");
    await jersey.press("Enter");
    await expect(page.getByText("Jersey number 10 is already taken.")).toBeVisible();
    await expect(jersey).toHaveAttribute("aria-invalid", "true");

    await jersey.fill("4");
    await jersey.press("Enter");
    await expect
      .poll(async () => (await teamMembers(teamId)).find((m) => m.person_id === freeAgentPerson))
      .toMatchObject({ jersey_number: 4 });
  });

  test("the owner changes a position, removes the captain, and is told there's no captain", async ({
    browser,
  }) => {
    const page = await pageAs(browser, owner);
    await page.goto(manage());

    await page.getByRole("button", { name: `Actions for E2E Captain ${tag}` }).click();
    await page.getByRole("menuitem", { name: "Change position" }).click();
    await page.getByRole("radio", { name: /Forward/ }).click();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByTitle("Forward")).toBeVisible();

    await page.getByRole("button", { name: `Actions for E2E Captain ${tag}` }).click();
    await page.getByRole("menuitem", { name: "Remove from team" }).click();
    await expect(page.getByRole("dialog")).toContainText("The team will have no captain.");
    await page.getByRole("button", { name: "Remove from team" }).click();

    await expect(page.getByText("No players yet.")).toBeVisible();
    const [membership] = await teamMembers(teamId);
    expect(membership).toMatchObject({ end_reason: "removed" });
    expect(membership!.left_at).not.toBeNull();
    expect((await teamState(teamId)).captain_person_id).toBeNull();
  });

  test("the owner is warned before making an unclaimed player captain", async ({ browser }) => {
    const page = await pageAs(browser, owner);
    await page.goto(manage());
    // an unclaimed player added the way the add flow does it
    await page.getByRole("button", { name: "Add player not on app" }).click();
    await page.getByLabel("Full name").fill(`Unclaimed ${tag}`);
    await page.getByRole("radio", { name: /Goalkeeper/ }).click();
    await page.getByRole("button", { name: "Add to squad" }).click();
    // other specs may have made people with a shared name word: the duplicate check is fine here
    const added = page.getByText("is in the squad.");
    const noneOfThese = page.getByRole("button", { name: /None of these/ });
    await expect(added.or(noneOfThese)).toBeVisible();
    if (await noneOfThese.isVisible()) await noneOfThese.click();
    await expect(added).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();

    await page.getByRole("button", { name: `Actions for Unclaimed ${tag}` }).click();
    await page.getByRole("menuitem", { name: "Make captain" }).click();
    await expect(page.getByRole("dialog")).toContainText("This player can't log in yet");
    await page.getByRole("button", { name: "Make captain" }).click();
    await expect
      .poll(async () => {
        const members = await teamMembers(teamId);
        const unclaimed = members.find((m) => m.people.full_name === `Unclaimed ${tag}`);
        return unclaimed && (await teamState(teamId)).captain_person_id === unclaimed.person_id;
      })
      .toBe(true);
  });

  test("the captain adds a player not on the app, past the duplicate check", async ({
    browser,
  }) => {
    const page = await pageAs(browser, captain);
    const errors = collectErrors(page);
    await page.goto(manage());

    await page.getByRole("button", { name: "Add player not on app" }).click();
    const form = page.getByRole("dialog");
    await form.getByLabel("Full name").fill(`Arif ${tag}`);
    await form.getByLabel("Batch").fill("2009");
    await form.getByLabel("Jersey number", { exact: true }).fill("1");
    await page.getByRole("radio", { name: /Goalkeeper/ }).click();
    await page.getByRole("button", { name: "Add to squad" }).click();

    // seed: "Arif Rahman", batch 2009, shares the word "Arif"
    await expect(page.getByRole("heading", { name: "Is this one of these?" })).toBeVisible();
    await expect(page.getByText("Arif Rahman")).toBeVisible();
    await page.getByRole("button", { name: /None of these, add Arif/ }).click();
    await expect(page.getByText("is in the squad.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Add card photo" })).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();

    await expect(page.getByLabel(`Jersey number for Arif ${tag}`)).toHaveValue("1");
    const added = (await teamMembers(teamId)).find((m) => m.people.full_name === `Arif ${tag}`);
    expect(added).toMatchObject({
      jersey_number: 1,
      left_at: null,
      people: { account_id: null, batch_year: 2009 },
    });
    expect(errors).toEqual([]);
  });
});

test.describe("invites", () => {
  test("the captain invites a free agent, who sees the badge and accepts", async ({ browser }) => {
    const captainPage = await pageAs(browser, captain);
    await captainPage.goto(manage());
    await captainPage.getByRole("button", { name: "Invite player" }).click();
    await captainPage.getByRole("searchbox", { name: "Search players by name" }).fill(tag);
    // the owner and the outsider are free agents too; the captain is in a team, so he's not listed
    await expect(captainPage.getByText(`E2E Captain ${tag}`)).toHaveCount(1); // only his own row
    await captainPage.getByRole("button", { name: `Invite E2E Free ${tag}` }).click();
    await expect(captainPage.getByText("Invited", { exact: true })).toBeVisible();
    await captainPage.keyboard.press("Escape");
    await captainPage.goto(manage("invites"));
    await expect(captainPage.getByText(`E2E Free ${tag}`)).toBeVisible();

    const playerPage = await pageAs(browser, freeAgent);
    const errors = collectErrors(playerPage);
    await playerPage.goto("/");
    await expect(
      playerPage
        .getByRole("navigation", { name: "Main" })
        .getByRole("link", { name: "Me, 1 invite" }),
    ).toBeVisible();
    await playerPage.goto("/me/invites");
    const card = playerPage.getByRole("article", { name: `Invite from ${teamName}` });
    await expect(card).toContainText("Waiting for you");
    await card.getByRole("button", { name: "Accept" }).click();
    await expect(card).toContainText("Accepted");
    await expect(
      playerPage
        .getByRole("navigation", { name: "Main" })
        .getByRole("link", { name: "Me", exact: true }),
    ).toBeVisible();
    await expectNoSidewaysScroll(playerPage);
    expect(errors).toEqual([]);

    const joined = (await teamMembers(teamId)).find((m) => m.person_id === freeAgentPerson);
    expect(joined).toMatchObject({ left_at: null });
  });

  test("a player declines; a manager cancels another invite", async ({ browser }) => {
    await createInvite(teamId, freeAgentPerson);
    const otherTeam = await createActiveTeamFor(ownerPerson, `E2E Other ${tag}`, "EOT");
    await createInvite(otherTeam, freeAgentPerson);

    const playerPage = await pageAs(browser, freeAgent);
    await playerPage.goto("/me/invites");
    await expect(playerPage.getByText("2 invites are waiting for you.")).toBeVisible();
    const card = playerPage.getByRole("article", { name: `Invite from ${teamName}` });
    await card.getByRole("button", { name: "Decline" }).click();
    await expect(card).toContainText("Declined");

    const ownerPage = await pageAs(browser, owner);
    await ownerPage.goto(`/teams/${otherTeam}/manage?tab=invites`);
    await ownerPage.getByRole("button", { name: `Cancel the invite to E2E Free ${tag}` }).click();
    await expect(ownerPage.getByText("No pending invites.")).toBeVisible();

    await playerPage.reload();
    await expect(
      playerPage.getByRole("article", { name: `Invite from E2E Other ${tag}` }),
    ).toContainText("Cancelled");
  });
});

test.describe("team details", () => {
  test("the owner renames the team on the Team tab", async ({ browser }) => {
    const page = await pageAs(browser, owner);
    await page.goto(manage("team"));
    const renamed = `E2E Renamed ${tag}`;
    await page.getByLabel("Team name").fill(renamed);
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Saved ✓")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: renamed })).toBeVisible();
    expect((await teamState(teamId)).name).toBe(renamed);
  });

  test("a logo picked but not cropped yet is saved, not dropped (step 2.9)", async ({
    browser,
  }) => {
    const page = await pageAs(browser, owner);
    await page.goto(manage("team"));
    await page.getByLabel("Logo", { exact: true }).setInputFiles({
      name: "logo.png",
      mimeType: "image/png",
      buffer: await sharp({
        create: { width: 400, height: 400, channels: 3, background: "#8B1E3F" },
      })
        .png()
        .toBuffer(),
    });
    // the crop step is open; save straight away, without "Use this square"
    await expect(page.getByTestId("logo-cropper")).toBeVisible();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Saved ✓")).toBeVisible();
    await expect
      .poll(async () => (await teamState(teamId)).logo_path)
      .toMatch(new RegExp(`^${teamId}/[0-9a-f-]{36}\\.webp$`));
    await expect(page.getByRole("img", { name: "Logo preview" })).toBeVisible();
  });

  test("a pending team opens on the Team tab; squad and invites wait for approval", async ({
    browser,
  }) => {
    const pendingId = await createPendingTeamFor(owner, ownerPerson, `E2E Pending ${tag}`, "EPD");
    const page = await pageAs(browser, owner);
    await page.goto(`/teams/${pendingId}/manage`);
    await expect(page.getByText("Pending approval")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();
    await page.goto(`/teams/${pendingId}/manage?tab=squad`);
    await expect(page.getByText(/Players and invites open once an admin approves/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Invite player" })).toHaveCount(0);
  });
});

test.describe("my teams and leaving", () => {
  test("/me/teams lists the owner's and the captain's teams", async ({ browser }) => {
    const ownerPage = await pageAs(browser, owner);
    await ownerPage.goto("/me/teams");
    await expect(ownerPage.getByRole("link", { name: new RegExp(teamName) })).toContainText(
      "Owner",
    );
    await expectNoSidewaysScroll(ownerPage);

    const captainPage = await pageAs(browser, captain);
    await captainPage.goto("/me/teams");
    const row = captainPage.getByRole("link", { name: new RegExp(teamName) });
    await expect(row).toContainText("Captain");
    await row.click();
    await expect(captainPage).toHaveURL(new RegExp(`/teams/${teamId}/manage`));
  });

  test("a player leaves his team from his own profile", async ({ browser }) => {
    const page = await pageAs(browser, captain);
    await page.goto(`/players/${captainPerson}`);
    await page.getByRole("button", { name: "Leave team" }).click();
    await expect(page.getByRole("dialog")).toContainText(`Leave ${teamName}?`);
    await page.getByRole("dialog").getByRole("button", { name: "Leave team" }).click();
    await expect(page.getByRole("button", { name: "Leave team" })).toHaveCount(0);

    const [membership] = await teamMembers(teamId);
    expect(membership).toMatchObject({ end_reason: "left" });
    expect((await teamState(teamId)).captain_person_id).toBeNull();
  });
});
