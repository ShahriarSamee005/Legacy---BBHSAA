import { ListSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Shown while a match page loads (design.md 11.5): the scoreboard's shape, then the timeline.
export default function MatchLoading() {
  return (
    <>
      <div className="border-b border-border bg-surface">
        <div className="page-container flex flex-col items-center gap-4 py-6 sm:py-10">
          <Skeleton className="h-5 w-24" />
          <div className="flex w-full max-w-2xl items-center justify-between gap-4">
            <Skeleton className="size-16 rounded-full" />
            <Skeleton className="h-14 w-32" />
            <Skeleton className="size-16 rounded-full" />
          </div>
        </div>
      </div>
      <div className="page-container pt-6 pb-10">
        <ListSkeleton rows={4} />
      </div>
    </>
  );
}
