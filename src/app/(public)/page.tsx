import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";

// Placeholder home page. The real dashboard (live now, upcoming, results) arrives in step 3.6.
export default function Home() {
  return (
    <>
      <PageHeader variant="hero" title="BBHSAAFT" subtitle="Your alumni football ID." />
      <div className="page-container py-6">
        <EmptyState message="Fixtures, results and player cards are coming soon." />
      </div>
    </>
  );
}
