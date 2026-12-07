import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const isCI = !!process.env.CI;
const PHONE = { ...devices["Desktop Chrome"], viewport: { width: 360, height: 780 } };
const GATE_REHEARSALS = ["**/gate-3.spec.ts", "**/gate-4.spec.ts"];
// e2e/visual runs only in the Playwright Docker image (pnpm test:visual, step 4.5)
const VISUAL = "**/visual/**";

// End-to-end tests (teckstack.md 10). Every page must work at 360 px wide (plan.md DoD),
// so the default project is a 360 px phone viewport.
export default defineConfig({
  testDir: "./e2e",
  testIgnore: [VISUAL],
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  // The Gate 3 and Gate 4 rehearsals both build the same fixed-id "Gate 3 Cup" in the local
  // database, so they must never run at the same time. Each gets its own project, and gate-4
  // depends on gate-3, so Playwright runs them one after the other while everything else stays
  // fully parallel. (Running gate-4 alone runs gate-3 first; add --no-deps to skip that.)
  projects: [
    {
      name: "mobile-360",
      use: PHONE,
      // a project's testIgnore replaces the top-level one, so the visual folder is listed again
      testIgnore: [VISUAL, ...GATE_REHEARSALS],
    },
    { name: "gate-3", use: PHONE, testMatch: "**/gate-3.spec.ts" },
    { name: "gate-4", use: PHONE, testMatch: "**/gate-4.spec.ts", dependencies: ["gate-3"] },
  ],
  webServer: {
    command: isCI ? "pnpm start" : "pnpm dev",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
