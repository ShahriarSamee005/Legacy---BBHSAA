import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests for business logic (teckstack.md 10). Component tests (React Testing Library)
// are added when the first components arrive in step 1.2. E2E lives in e2e/ (Playwright).
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
