import * as Sentry from "@sentry/nextjs";

// Sentry on the server (plan.md 5.7, teckstack.md 11). Off unless NEXT_PUBLIC_SENTRY_DSN is set, so
// local development and CI send nothing. Errors only (no performance tracing: the Developer plan's
// 5k events a month go further), no personal data (no IPs, cookies or request bodies).
// serveTunnelIntegration answers the browser's events at /monitoring and forwards them to Sentry,
// so ad blockers can't drop them.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: 0,
  // no personal data: no user info, cookies, headers, bodies, query strings or local variables
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    stackFrameVariables: false,
  },
  integrations: [Sentry.serveTunnelIntegration({ path: "/monitoring" })],
});
