import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ReportQueue } from "@/features/moderation/report-drawer";
import { getReportQueue, REPORT_QUEUE_LIMIT } from "@/features/moderation/queries";

// /admin/reports (design.md 11.4, appflow.md 13b; step 5.1): the profiles with open reports, the
// most recent report first; each opens a drawer with every open report on it and the moderation
// actions.
export default async function AdminReportsPage() {
  const profiles = await getReportQueue();
  const total = profiles.reduce((sum, profile) => sum + profile.reports.length, 0);

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={
          profiles.length === 0
            ? "Profiles reported by players."
            : `${total} open ${total === 1 ? "report" : "reports"} on ${profiles.length} ${
                profiles.length === 1 ? "profile" : "profiles"
              }.`
        }
      />
      <div className="page-container flex flex-col gap-3 pb-12">
        {profiles.length === 0 ? (
          <EmptyState message="No open reports. When a player reports a profile, it shows up here." />
        ) : (
          <>
            <ReportQueue profiles={profiles} />
            {total === REPORT_QUEUE_LIMIT && (
              <p className="text-[13px] text-text-muted">
                Showing the latest {REPORT_QUEUE_LIMIT} reports. Resolve some to see older ones.
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}
