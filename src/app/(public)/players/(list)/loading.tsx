import { ListSkeleton, PageHeaderSkeleton } from "@/components/shared/skeletons";

// Shown while /players loads (design.md 11.5: skeletons shaped like the content).
export default function PlayersLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container pb-10">
        <ListSkeleton rows={8} />
      </div>
    </>
  );
}
