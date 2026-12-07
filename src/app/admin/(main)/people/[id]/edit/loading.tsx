import { ListSkeleton, PageHeaderSkeleton } from "@/components/shared/skeletons";

// Shown while the person loads (design.md 11.5).
export default function EditPersonLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container pb-10">
        <ListSkeleton rows={4} />
      </div>
    </>
  );
}
