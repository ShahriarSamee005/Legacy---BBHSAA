import { EmptyState } from "@/components/shared/empty-state";

// Unknown tournament id (admins only reach this page; everyone else gets the admin area's 404).
export default function TournamentNotFound() {
  return (
    <div className="page-container py-8">
      <EmptyState
        message="We couldn't find this tournament. It may have been deleted."
        action={{ label: "All tournaments", href: "/admin/tournaments" }}
      />
    </div>
  );
}
