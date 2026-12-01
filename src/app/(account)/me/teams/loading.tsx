import { ListSkeleton, PageHeaderSkeleton } from "@/components/shared/skeletons";

// Shown while /me/teams loads (design.md 11.5).
export default function MyTeamsLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container max-w-2xl pb-10">
        <ListSkeleton rows={3} />
      </div>
    </>
  );
}
