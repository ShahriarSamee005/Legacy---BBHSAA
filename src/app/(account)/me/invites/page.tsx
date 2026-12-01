import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { getSignedInAccount } from "@/features/authentication/current-account";
import { getMyPersonId } from "@/features/people/queries";
import { InviteCard } from "@/features/teams/invite-card";
import { getMyInvites } from "@/features/teams/queries";

export const metadata: Metadata = {
  title: "Invites · Legacy",
};

// /me/invites (appflow.md 1, 6a; design.md 11.2): the player's team invites, pending first, with
// Accept / Decline; answered and cancelled ones stay listed as history.
export default async function MyInvitesPage() {
  // independent reads run together (teckstack.md 11 "Function region")
  const [account, personId, invites] = await Promise.all([
    getSignedInAccount(),
    getMyPersonId(),
    getMyInvites(),
  ]);
  if (!account) redirect("/login");
  if (!personId) redirect("/onboarding");

  const waiting = invites.filter((invite) => invite.status === "pending").length;

  return (
    <>
      <PageHeader
        title="Invites"
        subtitle={
          waiting === 0
            ? "Teams that invite you show here."
            : `${waiting} ${waiting === 1 ? "invite is" : "invites are"} waiting for you.`
        }
      />
      <div className="page-container flex max-w-2xl flex-col gap-3 pb-10">
        {invites.length === 0 ? (
          <EmptyState
            message="No invites yet. A team's captain or owner can invite you while you're not in a team."
            action={{ label: "See all teams", href: "/teams" }}
          />
        ) : (
          invites.map((invite) => <InviteCard key={invite.id} invite={invite} />)
        )}
      </div>
    </>
  );
}
