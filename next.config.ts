import { withSentryConfig } from "@sentry/nextjs/config";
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

/**
 * Content-Security-Policy in REPORT-ONLY mode (step 5.7; enforce after the 5.8 dry run shows no
 * violations): it blocks nothing, the browser only reports what it would have blocked, to Sentry's
 * security endpoint when a DSN is set. Sources: this site; Supabase (API, Realtime websocket,
 * Storage images); the self-hosted MediaPipe models (wasm, blob workers); Vercel Analytics and
 * Speed Insights (same-origin /_vercel/*, plus their script host in development). Inline scripts
 * and styles stay allowed until a nonce-based setup is worth the dynamic rendering it forces.
 */
function contentSecurityPolicyReportOnly(): string {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const realtime = supabase.replace(/^http/, "ws");
  const dev = process.env.NODE_ENV !== "production";
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      "'wasm-unsafe-eval'",
      ...(dev ? ["'unsafe-eval'", "https://va.vercel-scripts.com"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", supabase],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", supabase, realtime, ...(dev ? ["ws:"] : [])],
    "worker-src": ["'self'", "blob:"],
    "media-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const report = sentryCspReportUri();
  if (report) directives["report-uri"] = [report];
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values.filter(Boolean)].join(" "))
    .join("; ");
}

/** Sentry's CSP report endpoint for the DSN (…/api/{project}/security/?sentry_key=…), or null. */
function sentryCspReportUri(): string | null {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return null;
  try {
    const url = new URL(dsn);
    const project = url.pathname.replace(/^\//, "");
    return `${url.protocol}//${url.host}/api/${project}/security/?sentry_key=${url.username}`;
  } catch {
    return null;
  }
}

const nextConfig: NextConfig = {
  poweredByHeader: false,

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          ...SECURITY_HEADERS,
          { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicyReportOnly() },
        ],
      },
    ];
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

// Sentry (step 5.7, teckstack.md 11): the SDK setup lives in sentry.*.config.ts and
// src/instrumentation*.ts. At build time this only uploads source maps, and only when
// SENTRY_AUTH_TOKEN (with SENTRY_ORG and SENTRY_PROJECT) is set, i.e. on Vercel.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  widenClientFileUpload: true,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});
