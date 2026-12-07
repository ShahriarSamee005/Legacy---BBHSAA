"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

// Shown when the builder can't be loaded (design.md 11.5: inline message + Retry, nav stays).
export default function TournamentBuilderError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="page-container py-8">
      <EmptyState
        message="We couldn't load this tournament. Check your connection and try again."
        action={
          <Button type="button" onClick={reset}>
            Retry
          </Button>
        }
      />
    </div>
  );
}
