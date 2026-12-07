import { ListSkeleton, PageHeaderSkeleton } from "@/components/shared/skeletons";

// Shown while the list loads (design.md 11.5: skeletons shaped like the content). The admin
// check runs in the layout above, so a non-admin still gets a real 404.
export default function AdminTournamentsLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container pb-10">
        <ListSkeleton rows={4} />
      </div>
    </>
  );
}
