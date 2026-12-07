import { defineConfig, devices } from "@playwright/test";

// The visual card test (teckstack.md 10 #19; step 4.5): runs ONLY inside the official Playwright
// Docker image (`pnpm test:visual`, scripts/test-visual.mjs), so fonts and anti-aliasing match
// the baseline. The image reaches the dev server on the host through host.docker.internal.
export default defineConfig({
  testDir: "./e2e/visual",
  snapshotPathTemplate: "{testDir}/__snapshots__/{arg}{ext}",
  reporter: "list",
  use: {
    baseURL: process.env.VISUAL_BASE_URL ?? "http://host.docker.internal:3000",
    deviceScaleFactor: 1,
  },
  projects: [
    {
      name: "visual",
      use: { ...devices["Desktop Chrome"], viewport: { width: 900, height: 1200 } },
    },
  ],
});
