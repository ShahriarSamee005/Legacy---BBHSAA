import { ListSkeleton, PageHeaderSkeleton } from "@/components/shared/skeletons";

// Shown while the two profiles and the preview load (design.md 11.5).
export default function MergeLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container pb-10">
        <ListSkeleton rows={4} />
      </div>
    </>
  );
}
