import { EmptyState } from "@/components/shared/empty-state";

// Unknown match id (admins only reach this page; everyone else gets the admin area's 404).
export default function MatchNotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <EmptyState
        message="We couldn't find this match. It may have been deleted."
        action={{ label: "All tournaments", href: "/admin/tournaments" }}
      />
    </main>
  );
}
