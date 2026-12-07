import { PageHeader } from "@/components/layout/page-header";
import { AdminList } from "@/features/administration/admin-list";
import { lookupGrantCandidate, setAdmin } from "@/features/administration/admins-actions";
import { getAdmins, getMyAccountId } from "@/features/administration/admins-queries";

// /admin/admins (appflow.md 13f, design.md 11.4; step 5.4): who the admins are, Remove admin and
// Grant admin, each with a reason. admin_set_admin refuses removing the last active admin.
export default async function AdminAdminsPage() {
  const [admins, myAccountId] = await Promise.all([getAdmins(), getMyAccountId()]);
  return (
    <>
      <PageHeader title="Admins" subtitle="Who can run tournaments, matches and moderation." />
      <div className="page-container flex flex-col gap-6 pb-12">
        <AdminList
          admins={admins}
          myAccountId={myAccountId}
          actions={{ setAdmin, lookup: lookupGrantCandidate }}
        />
      </div>
    </>
  );
}
