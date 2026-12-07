import { EmptyState } from "@/components/shared/empty-state";

// Unknown slug, or a tournament that isn't published yet (drafts are never public).
export default function TournamentNotFound() {
  return (
    <div className="page-container py-8">
      <EmptyState
        message="We couldn't find this tournament."
        action={{ label: "See all tournaments", href: "/tournaments" }}
      />
    </div>
  );
}
