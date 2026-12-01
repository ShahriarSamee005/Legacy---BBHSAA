import { EmptyState } from "@/components/shared/empty-state";

// Unknown team, or one the signed-in user can't manage (only its owner, captain or an admin can).
export default function ManageTeamNotFound() {
  return (
    <div className="page-container py-8">
      <EmptyState
        message="We couldn't find this team, or you can't manage it."
        action={{ label: "My teams", href: "/me/teams" }}
      />
    </div>
  );
}
