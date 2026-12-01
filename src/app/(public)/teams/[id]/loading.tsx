import { ListSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Shown while a team page loads (design.md 11.5): header with badge, then squad rows.
export default function TeamLoading() {
  return (
    <div className="flex flex-col gap-8 pb-10">
      <div
        role="status"
        aria-label="Loading"
        aria-busy="true"
        className="border-b border-border bg-surface"
      >
        <Skeleton className="h-1 w-full rounded-none" />
        <div className="page-container flex items-center gap-4 py-6 sm:py-8">
          <Skeleton className="size-16 shrink-0 rounded-md" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-8 w-56 max-w-full" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-36" />
          </div>
        </div>
      </div>
      <div className="page-container flex flex-col gap-4">
        <Skeleton className="h-6 w-28" />
        <ListSkeleton rows={6} />
      </div>
    </div>
  );
}
