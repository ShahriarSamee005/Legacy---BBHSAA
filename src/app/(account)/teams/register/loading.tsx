import { PageHeaderSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Shown while /teams/register loads (design.md 11.5): the form's shape.
export default function RegisterTeamLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container flex max-w-xl flex-col gap-6 pb-12">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-32" />
        <Skeleton className="size-24" />
        <Skeleton className="size-32" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-14 w-full sm:w-40" />
      </div>
    </>
  );
}
