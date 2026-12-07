"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

// /me can't be loaded (design.md 11.5: inline message + Retry, the nav stays; step 5.5).
export default function MeError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="page-container py-8">
      <EmptyState
        message="We couldn't load your profile. Check your connection and try again."
        action={
          <Button type="button" onClick={() => retry()}>
            Retry
          </Button>
        }
      />
    </div>
  );
}
