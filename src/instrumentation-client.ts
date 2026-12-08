import * as Sentry from "@sentry/nextjs";

// Sentry in the browser (plan.md 5.7). Off unless NEXT_PUBLIC_SENTRY_DSN is set. Errors only: no
// performance tracing and no session replay (Developer plan, and replays would record players'
// screens). Events go to our own /monitoring route (the server forwards them), so ad blockers can't
// drop them.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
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
  tunnel: { path: "/monitoring" },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
