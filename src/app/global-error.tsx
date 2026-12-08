"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

import "@/styles/globals.css";

// When the root layout itself fails (design.md 11.5; step 5.5). It replaces the whole document, so
// it brings its own <html>, <body>, styles and theme (dark, the app's default); fonts fall back to
// the system's. Kept plain on purpose: anything it imports could be what failed.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  // the root layout failed, so no other boundary saw it: report it (plan.md 5.7)
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <title>Something went wrong · Legacy</title>
        <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="font-display text-2xl font-bold tracking-wide">LEGACY</p>
          <h1 className="text-lg font-semibold">Something went wrong</h1>
          <p className="text-[15px] text-text-muted">
            The app couldn&apos;t load. Check your connection and try again.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => retry()}
              className="min-h-11 rounded-md bg-primary px-4 font-semibold text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              Try again
            </button>
            {/* a full page load on purpose: the root layout failed, so client navigation can't help */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="inline-flex min-h-11 items-center rounded-md border border-border px-4 font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
