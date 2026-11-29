import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is off on purpose: pages read fresh data per request (sign-in cookies,
  // live scores, stats after corrections). Revisit for public pages in step 5.5 if needed.

  // Don't let `next dev` write AGENTS.md; CLAUDE.md points at the bundled Next.js docs instead.
  agentRules: false,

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
