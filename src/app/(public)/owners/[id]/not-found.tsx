import { EmptyState } from "@/components/shared/empty-state";

// Unknown or deleted person, or someone who owns no active team (plan.md 2.4).
export default function OwnerNotFound() {
  return (
    <div className="page-container py-8">
      <EmptyState
        message="We couldn't find this team owner."
        action={{ label: "See all teams", href: "/teams" }}
      />
    </div>
  );
}
