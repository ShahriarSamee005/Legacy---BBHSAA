import { ListSkeleton, PageHeaderSkeleton } from "@/components/shared/skeletons";

// Shown while /tournaments loads (design.md 11.5: skeletons shaped like the content).
export default function TournamentsLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container pb-10">
        <ListSkeleton rows={4} />
      </div>
    </>
  );
}
