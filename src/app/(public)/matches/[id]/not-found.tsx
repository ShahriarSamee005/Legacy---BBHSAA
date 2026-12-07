import { EmptyState } from "@/components/shared/empty-state";

// Unknown match, or one in a tournament that isn't published yet.
export default function MatchNotFound() {
  return (
    <div className="page-container py-8">
      <EmptyState
        message="We couldn't find this match."
        action={{ label: "See all tournaments", href: "/tournaments" }}
      />
    </div>
  );
}
