import * as Sentry from "@sentry/nextjs";

// Loads Sentry for the server runtime in use (plan.md 5.7) and reports errors thrown while
// rendering, in route handlers and in server actions (onRequestError). Lives in src/ because the
// app uses a src folder; the configs sit in the project root.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("../sentry.server.config");
  if (process.env.NEXT_RUNTIME === "edge") await import("../sentry.edge.config");
}

export const onRequestError = Sentry.captureRequestError;
