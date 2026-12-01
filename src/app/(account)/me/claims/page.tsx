import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { getSignedInAccount } from "@/features/authentication/current-account";
import { getMyClaims } from "@/features/people/claim-queries";
import { ClaimStatusCard } from "@/features/people/claim-status-card";
import { getMyPersonId } from "@/features/people/queries";

export const metadata: Metadata = {
  title: "Claims · Legacy",
};

// /me/claims (appflow.md 1, 2, 3; design.md 11.2): the account's claim requests, newest first,
// as status cards (pending can be withdrawn; rejected shows the reason; cancelled stays as
// history). Works before the account has a football ID, unlike the other /me pages.
export default async function MyClaimsPage() {
  const account = await getSignedInAccount();
  if (!account) redirect("/login");

  const [claims, personId] = await Promise.all([getMyClaims(), getMyPersonId()]);
  const pending = claims.some((claim) => claim.status === "pending");

  return (
    <>
      <PageHeader
        title="Claims"
        subtitle={
          pending
            ? "Your claim is waiting for review."
            : "Profiles you asked to link to your account."
        }
      />
      <div className="page-container flex max-w-2xl flex-col gap-3 pb-10">
        {claims.length === 0 ? (
          personId ? (
            <EmptyState
              message="You haven't claimed a profile. You already have your football ID."
              action={{ label: "View my profile", href: `/players/${personId}` }}
            />
          ) : (
            <EmptyState
              message="No claims yet. If a captain or admin added you before you signed up, find your profile and claim it."
              action={{ label: "Find my profile", href: "/onboarding" }}
            />
          )
        ) : (
          claims.map((claim) => <ClaimStatusCard key={claim.id} claim={claim} />)
        )}
      </div>
    </>
  );
}
