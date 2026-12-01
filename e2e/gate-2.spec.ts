import { execSync } from "node:child_process";

import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";

import { NAVY_900, readableTextOn } from "../src/lib/utilities/color";
import {
  createActiveTeamFor,
  createPlayerFor,
  createTestUser,
  deleteTestUser,
  makeAdmin,
  teamByName,
  teamMembers,
  teamState,
  type TestUser,
  signInAs,
} from "./helpers/session";

// Gate 2 dress rehearsal (plan.md "Gate 2"): the whole register → approve → captain → invite →
// claim scenario in one run, at 360 px, against local Supabase. Each step names the Gate 2 line
// it rehearses. The real gate is still run by hand on phones against the live site.
//
// Cast: X admin · A owner of Test FC · B captain · C an unclaimed player B adds, who later signs
// up as "real C" and claims the profile · D a free agent · E owner of another team · F captain of
// Old Boys FC, a team an admin makes for an owner who never logs in.

test.describe.configure({ timeout: 240_000 });

const DARK = "#0B1020"; // very dark: needs the outline on navy (design.md 3.4)
const LIGHT = "#FFF4B0"; // very light: dark text on the badge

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

/** A plain square picture for the logo and jersey uploads. */
function squareImage(color: string) {
  return sharp({ create: { width: 600, height: 600, channels: 3, background: color } })
    .png()
    .toBuffer();
}

/** A photo with no face (sky over grass): the card photo step falls back to a centred crop. */
function plainPhoto() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500">
    <rect width="100%" height="60%" fill="#7fb7dd"/><rect y="60%" width="100%" height="40%" fill="#2f6326"/>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

/** One person row, read with the local secret key (same source as helpers/session.ts). */
async function person(id: string) {
  const out = execSync("pnpm -s supabase status -o env", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const read = (key: string) => out.match(new RegExp(`^${key}="?([^"\\n]*)"?`, "m"))?.[1] ?? "";
  const [api, key] = [read("API_URL"), read("SECRET_KEY")];
  const response = await fetch(
    `${api}/rest/v1/people?id=eq.${id}&select=account_id,nickname,photo_path`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } },
  );
  const [row] = (await response.json()) as {
    account_id: string | null;
    nickname: string | null;
    photo_path: string | null;
  }[];
  return row!;
}

const tag = Math.random().toString(36).slice(2, 8);
const testFc = `Gate Test FC ${tag}`;
const oldBoys = `Gate Old Boys ${tag}`;
const cName = `Gate Unclaimed ${tag}`;
const users: TestUser[] = [];
let X: TestUser, A: TestUser, B: TestUser, D: TestUser, E: TestUser, F: TestUser;
let realC: TestUser | null = null;

test.beforeAll(async () => {
  [X, A, B, D, E, F] = await Promise.all([
    createTestUser(`Gate Admin ${tag}`),
    createTestUser(`Gate Owner ${tag}`),
    createTestUser(`Gate Captain ${tag}`),
    createTestUser(`Gate Free ${tag}`),
    createTestUser(`Gate Rival ${tag}`),
    createTestUser(`Gate Veteran ${tag}`),
  ]);
  users.push(X, A, B, D, E, F);
  await makeAdmin(X);
  // football IDs are made the quick way; onboarding itself is covered by account.spec
  await Promise.all([
    createPlayerFor(X),
    createPlayerFor(A),
    createPlayerFor(B, { position: "MID" }),
    createPlayerFor(D, { position: "DEF" }),
    createPlayerFor(F, { position: "GK" }),
  ]);
});

test.afterAll(async () => {
  // owners first: removing their teams ends squads, invites and captaincies
  for (const user of [A, E, X, B, D, F, realC]) {
    if (user) await deleteTestUser(user).catch(() => {});
  }
});

async function pageAs(browser: Browser, user: TestUser, theme: "dark" | "light" = "dark") {
  const context = await browser.newContext();
  await signInAs(context, user);
  const page = await context.newPage();
  await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
  return page;
}

/** As a manager on the Squad tab: invite a free agent by name. */
async function invite(page: Page, teamId: string, name: string) {
  await page.goto(`/teams/${teamId}/manage`);
  await page.getByRole("button", { name: "Invite player" }).click();
  await page.getByRole("searchbox", { name: "Search players by name" }).fill(name);
  await page.getByRole("button", { name: `Invite ${name}` }).click();
  await expect(page.getByText("Invited", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
}

/** As the invited player: accept the invite from that team on /me/invites. */
async function accept(page: Page, teamName: string) {
  await page.goto("/me/invites");
  const card = page.getByRole("article", { name: `Invite from ${teamName}` });
  await card.getByRole("button", { name: "Accept" }).click();
  await expect(card).toContainText("Accepted");
}

/** As the owner or an admin: make a claimed squad member captain from his row menu. */
async function makeCaptain(page: Page, teamId: string, name: string) {
  await page.goto(`/teams/${teamId}/manage`);
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: "Make captain" }).click();
}

test("Gate 2 scenario at 360 px", async ({ browser }) => {
  let testFcId = "";
  let oldBoysId = "";
  let cPerson = "";
  const pages: Page[] = [];
  const errorLists: string[][] = [];
  const open = async (user: TestUser, theme: "dark" | "light" = "dark") => {
    const page = await pageAs(browser, user, theme);
    pages.push(page);
    errorLists.push(collectErrors(page));
    return page;
  };

  const ownerPage = await open(A);
  const adminPage = await open(X);
  const captainPage = await open(B);
  const freePage = await open(D);

  await test.step('A registers "Test FC" with logo, jersey and colour → admin approves → A is owner', async () => {
    await ownerPage.goto("/teams/register");
    await ownerPage.getByLabel("Team name").fill(testFc);
    await ownerPage.getByLabel("Short name").fill("GTF");
    await ownerPage.getByLabel("Logo", { exact: true }).setInputFiles({
      name: "logo.png",
      mimeType: "image/png",
      buffer: await squareImage(DARK),
    });
    await expect(ownerPage.getByTestId("logo-cropper")).toBeVisible();
    await ownerPage.getByRole("button", { name: "Use this square" }).click();
    await expect(ownerPage.getByRole("img", { name: "Logo preview" })).toBeVisible();
    await ownerPage.getByLabel("Jersey photo", { exact: true }).setInputFiles({
      name: "jersey.png",
      mimeType: "image/png",
      buffer: await squareImage("#2460A8"),
    });
    await expect(ownerPage.getByTestId("jersey-cropper")).toBeVisible();
    await ownerPage.getByRole("button", { name: "Use this square" }).click();
    await expect(ownerPage.getByRole("img", { name: "Jersey photo preview" })).toBeVisible();
    await ownerPage.getByLabel("Team colour").fill(DARK);
    await ownerPage.getByRole("button", { name: "Register team" }).click();
    await ownerPage.waitForURL(/\/teams\/register\?submitted=[0-9a-f-]{36}$/);
    await expect(ownerPage.getByRole("article", { name: `${testFc}: Pending` })).toBeVisible();
    await expectNoSidewaysScroll(ownerPage);

    await adminPage.goto("/admin");
    const item = adminPage.getByRole("article", { name: `${testFc}: Pending` });
    await item.getByRole("button", { name: `Approve ${testFc}` }).click();
    await expect(item).toBeHidden();

    const team = await teamByName(testFc);
    expect(team?.status).toBe("active");
    expect(team?.owner?.account_id).toBe(A.id);
    testFcId = team!.id;
  });

  await test.step("A makes player B captain", async () => {
    await invite(ownerPage, testFcId, B.fullName);
    await accept(captainPage, testFc);
    await makeCaptain(ownerPage, testFcId, B.fullName);
    await expect
      .poll(async () => {
        const members = await teamMembers(testFcId);
        const b = members.find((m) => m.people.full_name === B.fullName);
        return b && (await teamState(testFcId)).captain_person_id === b.person_id;
      })
      .toBe(true);
  });

  await test.step("B adds unclaimed player C (with photo)", async () => {
    await captainPage.goto(`/teams/${testFcId}/manage`);
    await captainPage.getByRole("button", { name: "Add player not on app" }).click();
    const form = captainPage.getByRole("dialog");
    await form.getByLabel("Full name").fill(cName);
    await form.getByLabel("Batch").fill("2011");
    await form.getByLabel("Jersey number", { exact: true }).fill("7");
    await captainPage.getByRole("radio", { name: /Forward/ }).click();
    await captainPage.getByRole("button", { name: "Add to squad" }).click();
    const added = captainPage.getByText("is in the squad.");
    const noneOfThese = captainPage.getByRole("button", { name: /None of these/ });
    await expect(added.or(noneOfThese)).toBeVisible();
    if (await noneOfThese.isVisible()) await noneOfThese.click();
    await expect(added).toBeVisible();

    await captainPage.getByRole("button", { name: "Add card photo" }).click();
    await captainPage.getByTestId("photo-gallery-input").setInputFiles({
      name: "c.jpg",
      mimeType: "image/jpeg",
      buffer: await plainPhoto(),
    });
    await expect(captainPage.getByTestId("photo-preview")).toBeVisible({ timeout: 30_000 });
    await captainPage.getByRole("button", { name: "Save", exact: true }).click();

    await expect
      .poll(async () => {
        const c = (await teamMembers(testFcId)).find((m) => m.people.full_name === cName);
        return c ? (await person(c.person_id)).photo_path : null;
      })
      .toMatch(/\.webp$/);
    cPerson = (await teamMembers(testFcId)).find((m) => m.people.full_name === cName)!.person_id;
    expect(await person(cPerson)).toMatchObject({ account_id: null });
  });

  await test.step("B invites free agent D; D accepts", async () => {
    await invite(captainPage, testFcId, D.fullName);
    await freePage.goto("/");
    await expect(
      freePage
        .getByRole("navigation", { name: "Main" })
        .getByRole("link", { name: "Me, 1 invite" }),
    ).toBeVisible();
    await accept(freePage, testFc);
  });

  await test.step("D can't be invited by another team while in Test FC", async () => {
    const rivalPerson = await createPlayerFor(E);
    const rivalTeam = await createActiveTeamFor(rivalPerson, `Gate Rival FC ${tag}`, "GRF");
    const rivalPage = await open(E);
    await rivalPage.goto(`/teams/${rivalTeam}/manage`);
    await rivalPage.getByRole("button", { name: "Invite player" }).click();
    await rivalPage.getByRole("searchbox", { name: "Search players by name" }).fill(D.fullName);
    await expect(rivalPage.getByText(/No free agents match/)).toBeVisible();
    await expect(rivalPage.getByRole("button", { name: `Invite ${D.fullName}` })).toHaveCount(0);

    // after leaving, Test FC shows under his previous teams, and he can be invited again
    const dPerson = (await teamMembers(testFcId)).find(
      (m) => m.people.full_name === D.fullName,
    )!.person_id;
    await freePage.goto(`/players/${dPerson}`);
    await freePage.getByRole("button", { name: "Leave team" }).click();
    await freePage.getByRole("dialog").getByRole("button", { name: "Leave team" }).click();
    await expect(freePage.getByRole("button", { name: "Leave team" })).toHaveCount(0);
    await freePage.reload();
    const teams = freePage.getByRole("region", { name: "Teams" });
    await expect(teams.getByText("Free agent: not in a team right now.")).toBeVisible();
    await expect(teams.getByRole("link", { name: new RegExp(testFc) })).toHaveAttribute(
      "href",
      `/teams/${testFcId}`,
    );
    await expectNoSidewaysScroll(freePage);

    await rivalPage.getByRole("searchbox", { name: "Search players by name" }).fill("");
    await rivalPage.getByRole("searchbox", { name: "Search players by name" }).fill(D.fullName);
    await expect(rivalPage.getByRole("button", { name: `Invite ${D.fullName}` })).toBeVisible();
  });

  await test.step("Real C signs up, finds his profile, claims it; captain B approves; C edits it and keeps his photo", async () => {
    realC = await createTestUser(`Gate Claimant ${tag}`);
    const cPage = await open(realC, "light");
    await cPage.goto("/me");
    await expect(cPage).toHaveURL(/\/onboarding$/);
    await expect(
      cPage.getByRole("heading", { name: "Has someone already added you?" }),
    ).toBeVisible();
    await cPage.getByLabel("Batch").selectOption("2011");
    await cPage.getByRole("combobox", { name: /haven't claimed/ }).fill(cName);
    await cPage.getByRole("option", { name: new RegExp(cName) }).click();
    await expect(cPage.getByRole("heading", { name: "Is this you?" })).toBeVisible();
    await cPage.getByLabel("Message (optional)").fill("It's me, batch 2011, I play up front.");
    await cPage.getByRole("button", { name: "Send claim request" }).click();
    await expect(cPage.getByRole("heading", { name: "Your claim is waiting" })).toBeVisible();
    await expect(
      cPage.getByText(`${testFc}'s captain or owner, or an admin, will check it.`),
    ).toBeVisible();
    await expectNoSidewaysScroll(cPage);

    await captainPage.goto(`/teams/${testFcId}/manage?tab=claims`);
    const claim = captainPage.getByRole("article", {
      name: `Claim for ${cName} by ${realC.fullName}`,
    });
    await expect(claim).toContainText("It's me, batch 2011");
    await expect(claim).not.toContainText(realC.email); // emails are for admins only
    await claim.getByRole("button", { name: `Approve the claim for ${cName}` }).click();
    await expect(claim).toBeHidden();
    await expectNoSidewaysScroll(captainPage);

    expect(await person(cPerson)).toMatchObject({ account_id: realC.id });
    const photoBefore = (await person(cPerson)).photo_path;

    await cPage.goto("/me/claims");
    await expect(
      cPage.getByRole("article", { name: `Claim for ${cName}: Approved` }),
    ).toBeVisible();
    await cPage.goto("/me");
    await expect(cPage.getByRole("heading", { name: "My profile" })).toBeVisible();
    await cPage.getByLabel("Nickname").fill("Striker");
    await cPage.getByRole("button", { name: "Save changes" }).click();
    await expect(cPage.getByRole("status")).toHaveText("Saved ✓");
    // his card shows the team and the photo the captain added
    const card = cPage.getByRole("figure", { name: /^Player card:/ });
    await expect(card.locator(".pc-ph img")).toHaveAttribute("src", /-cutout\.png$/);
    expect(await person(cPerson)).toMatchObject({ nickname: "Striker", photo_path: photoBefore });
  });

  await test.step('Admin creates "Old Boys FC" for an unclaimed owner; a captain runs it without the owner ever logging in', async () => {
    await adminPage.goto("/admin/teams");
    await adminPage.getByRole("button", { name: "Create team" }).click();
    const sheet = adminPage.getByRole("dialog", { name: "Create team" });
    await sheet.getByLabel("Team name").fill(oldBoys);
    await sheet.getByLabel("Short name").fill("GOB");
    await sheet.getByLabel("Team colour").fill(LIGHT);
    await sheet.getByRole("radio", { name: "New unclaimed owner" }).click();
    await sheet.getByLabel("Full name").fill(`Gate Absent Owner ${tag}`);
    await sheet.getByRole("button", { name: "Create team" }).click();
    await expect(sheet).toBeHidden();
    const team = await teamByName(oldBoys);
    expect(team?.owner?.account_id).toBeNull();
    oldBoysId = team!.id;

    // the admin brings in F and makes him captain; F then runs the squad himself
    const veteranPage = await open(F);
    await invite(adminPage, oldBoysId, F.fullName);
    await accept(veteranPage, oldBoys);
    await makeCaptain(adminPage, oldBoysId, F.fullName);
    await veteranPage.goto(`/teams/${oldBoysId}/manage`);
    await expect(veteranPage.getByText("You're the captain")).toBeVisible();
    await veteranPage.getByRole("button", { name: "Add player not on app" }).click();
    await veteranPage.getByRole("dialog").getByLabel("Full name").fill(`Gate Old Hand ${tag}`);
    await veteranPage.getByRole("radio", { name: /Defender/ }).click();
    await veteranPage.getByRole("button", { name: "Add to squad" }).click();
    const added = veteranPage.getByText("is in the squad.");
    const noneOfThese = veteranPage.getByRole("button", { name: /None of these/ });
    await expect(added.or(noneOfThese)).toBeVisible();
    if (await noneOfThese.isVisible()) await noneOfThese.click();
    await expect(added).toBeVisible();
    expect((await teamMembers(oldBoysId)).map((m) => m.people.full_name)).toContain(
      `Gate Old Hand ${tag}`,
    );
  });

  await test.step("Jersey numbers can't clash within a squad; a captain can't touch another team", async () => {
    await captainPage.goto(`/teams/${testFcId}/manage`);
    const jersey = captainPage.getByLabel(`Jersey number for ${B.fullName}`);
    await jersey.fill("7"); // C has 7
    await jersey.press("Enter");
    await expect(captainPage.getByText("Jersey number 7 is already taken.")).toBeVisible();

    // a separate tab: the 404 itself logs a failed request, which the error check would count
    const otherTeam = await captainPage.context().newPage();
    const response = await otherTeam.goto(`/teams/${oldBoysId}/manage`);
    expect(response?.status()).toBe(404);
    await otherTeam.close();
  });

  await test.step("Team colours: a very dark and a very light colour both stay readable", async () => {
    const visitor = await browser.newContext();
    const page = await visitor.newPage();
    pages.push(page);
    errorLists.push(collectErrors(page));
    for (const theme of ["dark", "light"] as const) {
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      // the dark team: its logo is an image, so check the colour bar's outline on navy
      await page.goto(`/teams/${testFcId}`);
      await expect(page.locator("header [data-outline]").first()).toBeAttached();
      // the light team: the short-name shield uses dark text
      await page.goto(`/teams/${oldBoysId}`);
      const shield = page.locator("header svg[role=img]").first();
      await expect(shield.locator("text")).toHaveAttribute("fill", readableTextOn(LIGHT));
      expect(readableTextOn(LIGHT)).toBe(NAVY_900);
      await expectNoSidewaysScroll(page);
    }
  });

  for (const errors of errorLists) expect(errors).toEqual([]);
  for (const page of pages) await page.context().close();
});
