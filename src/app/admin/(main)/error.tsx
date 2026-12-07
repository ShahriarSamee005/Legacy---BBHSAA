"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

// Any admin page without an error screen of its own, the overview included (design.md 11.5:
// inline message + Retry, the nav and admin tabs stay; step 5.5).
export default function AdminError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="page-container py-8">
      <EmptyState
        message="Something went wrong loading this admin page. Check your connection and try again."
        action={
          <Button type="button" onClick={() => retry()}>
            Retry
          </Button>
        }
      />
    </div>
  );
}
