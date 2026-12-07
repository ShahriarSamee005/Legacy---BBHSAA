import { ListSkeleton, PageHeaderSkeleton } from "@/components/shared/skeletons";

// Shown while the settings load (design.md 11.5). The admin check runs in the layout above, so a
// non-admin still gets a real 404.
export default function AdminSettingsLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="page-container pb-10">
        <ListSkeleton rows={6} />
      </div>
    </>
  );
}
