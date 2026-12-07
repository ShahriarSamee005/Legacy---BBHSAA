import { ListSkeleton, PageHeaderSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// The admin overview while it loads (design.md 11.5; step 5.5): the count tiles, then the queues.
// In the (overview) group so it doesn't wrap the builder or other admin pages (their real 404s
// stay 404s).
export default function AdminOverviewLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container flex flex-col gap-8 pb-12" role="status" aria-label="Loading">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
        <ListSkeleton rows={3} />
      </div>
    </>
  );
}
