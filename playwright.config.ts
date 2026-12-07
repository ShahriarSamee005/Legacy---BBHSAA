import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const isCI = !!process.env.CI;

// End-to-end tests (teckstack.md 10). Every page must work at 360 px wide (plan.md DoD),
// so the default project is a 360 px phone viewport.
export default defineConfig({
  testDir: "./e2e",
  // e2e/visual runs only in the Playwright Docker image (pnpm test:visual, step 4.5)
  testIgnore: ["**/visual/**"],
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "mobile-360",
      use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 780 } },
    },
  ],
  webServer: {
    command: isCI ? "pnpm start" : "pnpm dev",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
