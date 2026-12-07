import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import {
  addMember,
  createActiveTeamFor,
  createKnockoutTournament,
  createPlayerFor,
  createTestUser,
  createUnclaimedPlayer,
  deleteTestUser,
  localRead,
  makeAdmin,
  runLocalSql,
  signInAs,
  type TestUser,
} from "./helpers/session";

// Tournament completion (step 5.3; prd.md R9, appflow.md 7 "Complete", design.md 11.4). Needs
// local Supabase. A knockout tournament whose semi-final is played (as postgres) and whose final
// never is: the admin picks awards, completes it, and the awards reach the Overview and the
// winner's profile; the semi-final can't be reopened after that.

test.describe.configure({ timeout: 90_000 });

const suffix = () => Math.random().toString(36).slice(2, 8);

let adminUser: TestUser;

async function signedIn(browser: Browser, user: TestUser): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await signInAs(context, user);
  return [context, await context.newPage()];
}

test.beforeEach(async () => {
  adminUser = await createTestUser(`E2E Admin ${suffix()}`);
  await makeAdmin(adminUser);
});

test.afterEach(async () => {
  await deleteTestUser(adminUser).catch(() => {});
});

test("an admin picks awards and completes a tournament", async ({ browser, page: visitor }) => {
  const tag = suffix();
  const adminPersonId = await createPlayerFor(adminUser);
  const home = await createActiveTeamFor(adminPersonId, `E2E Kites ${tag}`, "KIT");
  const away = await createActiveTeamFor(adminPersonId, `E2E Gulls ${tag}`, "GUL");
  const scorerName = `E2E Scorer ${tag}`;
  const keeperName = `E2E Keeper ${tag}`;
  const scorer = await createUnclaimedPlayer(adminUser, scorerName, "FWD");
  const keeper = await createUnclaimedPlayer(adminUser, keeperName, "GK");
  await addMember(home, scorer, 9);
  await addMember(away, keeper, 1);
  const name = `E2E Complete Cup ${tag}`;
  const { tournamentId, semiId } = await createKnockoutTournament(adminUser, name, home, away);
  const [{ slug }] = await localRead<{ slug: string }[]>(
    `tournaments?id=eq.${tournamentId}&select=slug`,
  );

  // the semi-final is played (1–0); the final never is
  runLocalSql(`
    update public.matches set status = 'live', started_at = now() where id = '${semiId}';
    update public.tournaments set status = 'live' where id = '${tournamentId}';
    insert into public.match_lineups (match_id, person_id, team_id, sheet_order, jersey_number, position, is_starter) values
      ('${semiId}', '${scorer}', '${home}', 1, 9, 'FWD', true),
      ('${semiId}', '${keeper}', '${away}', 1, 1, 'GK', true);
    insert into public.match_events (match_id, team_id, type, person_id, minute) values
      ('${semiId}', '${home}', 'goal', '${scorer}', 12);
    update public.matches set status = 'finished', finished_at = now(), winner_team_id = '${home}'
      where id = '${semiId}';
  `);

  const [context, admin] = await signedIn(browser, adminUser);
  const errors: string[] = [];
  admin.on("pageerror", (err) => errors.push(err.message));
  await admin.goto(`/admin/tournaments/${tournamentId}?step=publish`);
  await expect(admin.getByRole("heading", { name: "Awards" })).toBeVisible();

  // Golden Boot starts on the top scorer
  const goldenBoot = admin
    .getByRole("listitem")
    .filter({ has: admin.getByRole("heading", { name: "Golden Boot" }) });
  await expect(goldenBoot.getByLabel("Player")).toHaveValue(scorer);
  await expect(goldenBoot.getByText(`Top scorer: ${scorerName}, 1 goal`)).toBeVisible();
  await goldenBoot.getByLabel("Note (optional)").fill("The only goal");
  await goldenBoot.getByRole("button", { name: "Save Golden Boot" }).click();
  await expect(goldenBoot.getByText("Saved")).toBeVisible();

  const keeperAward = admin
    .getByRole("listitem")
    .filter({ has: admin.getByRole("heading", { name: "Best Goalkeeper" }) });
  await keeperAward.getByLabel("Player").selectOption(keeper);
  await keeperAward.getByRole("button", { name: "Save Best Goalkeeper" }).click();
  await expect(keeperAward.getByText("Saved")).toBeVisible();

  // a live tournament keeps its awards to itself
  await visitor.goto(`/tournaments/${slug}`);
  await expect(visitor.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(visitor.getByRole("heading", { name: "Tournament awards" })).toHaveCount(0);

  // Mark complete, with the unplayed final in the warning
  await admin.getByRole("button", { name: "Mark complete" }).click();
  const dialog = admin.getByRole("dialog", { name: "Mark the tournament complete?" });
  await expect(
    dialog.getByText("1 fixture was never played; it stays on the fixture list."),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Mark complete" }).click();
  await expect(dialog).toBeHidden();
  await expect(
    admin.getByText("Completed. Matches can't be reopened.", { exact: false }),
  ).toBeVisible();
  await expect(admin.getByRole("button", { name: "Mark complete" })).toHaveCount(0);
  const [row] = await localRead<{ status: string }[]>(
    `tournaments?id=eq.${tournamentId}&select=status`,
  );
  expect(row?.status).toBe("completed");

  // the Overview and the winner's profile show the awards
  await visitor.reload();
  const awards = visitor.getByRole("region", { name: "Tournament awards" });
  await expect(awards.getByRole("link", { name: scorerName })).toBeVisible();
  await expect(awards.getByText("Golden Boot")).toBeVisible();
  await expect(awards.getByRole("link", { name: keeperName })).toBeVisible();
  await visitor.goto(`/players/${scorer}`);
  const profileAwards = visitor.getByRole("region", { name: "Awards" });
  await expect(profileAwards.getByText("Golden Boot")).toBeVisible();
  await expect(profileAwards.getByRole("link", { name: /E2E Complete Cup/ })).toHaveAttribute(
    "href",
    `/tournaments/${slug}`,
  );

  // completed is final: the semi-final can't be reopened
  await admin.goto(`/admin/matches/${semiId}`);
  await admin.getByRole("button", { name: "Reopen match" }).click();
  const reopen = admin.getByRole("dialog", { name: "Reopen this match?" });
  await reopen.getByLabel("Reason").fill("Wrong scorer");
  await reopen.getByRole("button", { name: "Reopen", exact: true }).click();
  await expect(
    reopen.getByText("This tournament is completed, so its matches can't be reopened."),
  ).toBeVisible();
  const [semi] = await localRead<{ status: string }[]>(`matches?id=eq.${semiId}&select=status`);
  expect(semi?.status).toBe("finished");

  expect(errors).toEqual([]);
  await context.close();
});
