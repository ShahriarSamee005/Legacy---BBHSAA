import type { NextConfig } from "next";

// Security headers on every response (step 5.6, teckstack.md 5.6). No framing by other sites
// (clickjacking), no MIME sniffing, a referrer that keeps paths private to other sites, no
// microphone or location, and the camera only for this site (the card photo and team sheet inputs
// use `capture` to open the phone camera). A full
// Content-Security-Policy waits for step 5.7, when Sentry adds script sources.
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,

  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },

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

  // The visual card test runs in Docker and opens the dev server as host.docker.internal
  // (scripts/test-visual.mjs, step 4.5); dev-only setting.
  allowedDevOrigins: ["host.docker.internal"],

  // Card images (step 4.5, teckstack.md 7): the Chromium driver and binary stay out of the bundle,
  // and the binary pack (brotli files) is traced into the card routes' functions on Vercel.
  serverExternalPackages: ["playwright-core", "@sparticuz/chromium"],
  outputFileTracingIncludes: {
    "/api/card/**": ["./node_modules/@sparticuz/chromium/bin/**/*"],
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
