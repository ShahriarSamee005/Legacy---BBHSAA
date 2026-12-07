"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

// Shown when the console can't be loaded (design.md 11.5: inline message + Retry).
export default function MatchConsoleError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <EmptyState
        message="We couldn't load this match. Check your connection and try again."
        action={
          <Button type="button" onClick={reset}>
            Retry
          </Button>
        }
      />
    </main>
  );
}
