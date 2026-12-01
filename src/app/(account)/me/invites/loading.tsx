import { ListSkeleton, PageHeaderSkeleton } from "@/components/shared/skeletons";

// Shown while /me/invites loads (design.md 11.5).
export default function MyInvitesLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container max-w-2xl pb-10">
        <ListSkeleton rows={3} />
      </div>
    </>
  );
}
