import { ListSkeleton, PageHeaderSkeleton } from "@/components/shared/skeletons";

// Shown while a tournament page loads (design.md 11.5: skeletons shaped like the content).
export default function TournamentLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container pt-4 pb-10">
        <ListSkeleton rows={5} />
      </div>
    </>
  );
}
