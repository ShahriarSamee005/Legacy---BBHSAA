// Lighthouse on the public pages (plan.md 5.5: "Lighthouse mobile ≥ 90 on public pages").
//
//   pnpm build && pnpm start          (a production build; dev mode scores far lower)
//   pnpm lighthouse                    (in another terminal)
//
// Uses Lighthouse's default mobile settings (a mid-range phone on slow 4G) and Playwright's own
// Chromium. Every page gets the four category scores; anything under 90 fails the run. The HTML
// reports land in test-results/lighthouse/ (git-ignored). Needs local Supabase with the seed
// (`pnpm db:start`), since the pages read real data. LIGHTHOUSE_BASE_URL points it elsewhere,
// e.g. a preview deployment.

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";

const BASE = (process.env.LIGHTHOUSE_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const MIN_SCORE = 90;
const PORT = 9333;
const OUT = join("test-results", "lighthouse");

// The public pages (seed data): home, lists, a tournament, a team, a player, a match, login, legal
const PAGES = [
  "/",
  "/tournaments",
  "/tournaments/founders-cup-2025",
  "/teams",
  "/teams/5eed0000-0000-0000-0000-0000000000c1",
  "/players",
  "/players/5eed0000-0000-0000-0000-000000000001",
  "/matches/5eed0000-0000-0000-0000-000000000b01",
  "/login",
  "/privacy",
];

const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];
const SHORT = { performance: "Perf", accessibility: "A11y", "best-practices": "BP", seo: "SEO" };

async function main() {
  try {
    const response = await fetch(BASE, { redirect: "manual" });
    if (response.status >= 500) throw new Error(`status ${response.status}`);
  } catch (error) {
    console.error(
      `Nothing answering at ${BASE} (${error.message}). Run \`pnpm build && pnpm start\` first.`,
    );
    process.exit(2);
  }

  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ args: [`--remote-debugging-port=${PORT}`] });
  const rows = [];
  let failed = false;
  try {
    for (const path of PAGES) {
      const result = await lighthouse(`${BASE}${path}`, {
        port: PORT,
        output: "html",
        logLevel: "error",
        onlyCategories: CATEGORIES,
      });
      if (!result) throw new Error(`Lighthouse gave no result for ${path}`);
      const scores = Object.fromEntries(
        CATEGORIES.map((id) => [id, Math.round((result.lhr.categories[id]?.score ?? 0) * 100)]),
      );
      const low = CATEGORIES.filter((id) => scores[id] < MIN_SCORE);
      if (low.length) failed = true;
      rows.push({
        path,
        ...Object.fromEntries(CATEGORIES.map((id) => [SHORT[id], scores[id]])),
        low,
      });
      const file = join(
        OUT,
        `${path.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home"}.html`,
      );
      await writeFile(file, result.report);
      console.log(
        `${low.length ? "✗" : "✓"} ${path}  ${CATEGORIES.map((id) => `${SHORT[id]} ${scores[id]}`).join("  ")}`,
      );
    }
  } finally {
    await browser.close();
  }

  console.log(`\nReports: ${OUT}/`);
  if (failed) {
    console.error(
      `\nUnder ${MIN_SCORE}: ${rows
        .filter((row) => row.low.length)
        .map((row) => `${row.path} (${row.low.join(", ")})`)
        .join("; ")}`,
    );
    process.exit(1);
  }
  console.log(`All pages ${MIN_SCORE}+ in every category.`);
}

await main();
