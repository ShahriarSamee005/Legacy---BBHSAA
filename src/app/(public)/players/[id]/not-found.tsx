import { EmptyState } from "@/components/shared/empty-state";

// Unknown, deleted, or not a player (design.md 11.5 empty state, keeps the nav).
export default function PlayerNotFound() {
  return (
    <div className="page-container py-8">
      <EmptyState
        message="We couldn't find this player."
        action={{ label: "See all players", href: "/players" }}
      />
    </div>
  );
}
