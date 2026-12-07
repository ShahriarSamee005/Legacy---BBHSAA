import { ListSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Home while it loads (design.md 11.5; step 5.5): a banner-shaped block, then match rows. It sits
// in the (home) group so it doesn't wrap other public pages (their real 404s stay 404s).
export default function HomeLoading() {
  return (
    <div className="page-container flex flex-col gap-8 py-6" role="status" aria-label="Loading">
      <Skeleton className="h-36 w-full rounded-lg" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-7 w-40" />
        <ListSkeleton rows={4} />
      </div>
    </div>
  );
}
