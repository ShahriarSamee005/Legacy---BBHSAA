import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is off on purpose: pages read fresh data per request (sign-in cookies,
  // live scores, stats after corrections). Revisit for public pages in step 5.5 if needed.

  // Don't let `next dev` write AGENTS.md; CLAUDE.md points at the bundled Next.js docs instead.
  agentRules: false,

  // Team logo + jersey (two square WebPs, ≤ 800 px) travel inside the register_team server action
  // (step 2.2); the default cap is 1 MB. Card photos still go straight to Storage (teckstack.md 7).
  experimental: {
    serverActions: {
      bodySizeLimit: "3mb",
    },
  },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
