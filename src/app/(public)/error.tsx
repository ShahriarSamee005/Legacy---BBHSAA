"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

// Any public page that has no error screen of its own, home included (design.md 11.5: inline
// message + Retry, the nav stays; step 5.5). Error boundaries don't change status codes, so this
// can sit at the group level.
export default function PublicError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="page-container py-8">
      <EmptyState
        message="Something went wrong loading this page. Check your connection and try again."
        action={
          <Button type="button" onClick={() => retry()}>
            Retry
          </Button>
        }
      />
    </div>
  );
}
