import * as Sentry from "@sentry/nextjs";

// Sentry in the edge runtime (plan.md 5.7). Same rules as sentry.server.config.ts: off without a
// DSN, errors only, no personal data.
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
});
