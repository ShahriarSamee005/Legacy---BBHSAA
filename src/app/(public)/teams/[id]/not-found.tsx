import { EmptyState } from "@/components/shared/empty-state";

// Unknown team, or one that isn't active (pending, rejected, archived: plan.md 2.4).
export default function TeamNotFound() {
  return (
    <div className="page-container py-8">
      <EmptyState
        message="We couldn't find this team."
        action={{ label: "See all teams", href: "/teams" }}
      />
    </div>
  );
}
