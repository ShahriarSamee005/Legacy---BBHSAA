import { PageHeaderSkeleton, TileGridSkeleton } from "@/components/shared/skeletons";

// Shown while /teams loads (design.md 11.5: skeletons shaped like the content).
export default function TeamsLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container pb-10">
        <TileGridSkeleton count={8} />
      </div>
    </>
  );
}
