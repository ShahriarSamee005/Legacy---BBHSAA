import { PageHeaderSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// /me while it loads (design.md 11.5; step 5.5): the header, the card and the form's fields.
// The /me sub-pages keep their own skeletons.
export default function MeLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container flex flex-col gap-6 pb-12" role="status" aria-label="Loading">
        <Skeleton className="aspect-[5/7] w-full max-w-[280px] rounded-xl" />
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-11 w-full max-w-xl" />
          </div>
        ))}
      </div>
    </>
  );
}
