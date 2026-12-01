import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { getSignedInAccount } from "@/features/authentication/current-account";
import { getMyPersonId } from "@/features/people/queries";
import { registerTeam } from "@/features/teams/actions";
import { getMyTeamRequests, teamImageUrl } from "@/features/teams/queries";
import { RegisterTeamForm } from "@/features/teams/register-team-form";
import { TeamRequestCard } from "@/features/teams/team-request-card";

export const metadata: Metadata = {
  title: "Register a team · Legacy",
};

// /teams/register (appflow.md 4a, design.md 11.3). Needs a football ID first (prd.md T1).
// `?submitted=<id>` right after registering shows that team as Pending in place of the form.
export default async function RegisterTeamPage({ searchParams }: PageProps<"/teams/register">) {
  // independent reads run together (teckstack.md 11 "Function region")
  const [account, personId, requests, { submitted }] = await Promise.all([
    getSignedInAccount(),
    getMyPersonId(),
    getMyTeamRequests(),
    searchParams,
  ]);
  if (!account) redirect("/login");
  if (!personId) redirect("/onboarding");

  const justSubmitted =
    typeof submitted === "string" ? requests.find((r) => r.id === submitted) : undefined;
  const earlier = requests.filter((r) => r.id !== justSubmitted?.id);

  return (
    <>
      <PageHeader
        title={justSubmitted ? "Team registered" : "Register a team"}
        subtitle={
          justSubmitted
            ? "An admin will review it. You'll find it here until then."
            : "You become the owner. The team stays pending until an admin approves it."
        }
      />
      <div className="page-container flex max-w-xl flex-col gap-8 pb-12">
        {justSubmitted && (
          <section aria-labelledby="submitted" className="flex flex-col gap-4">
            <h2 id="submitted" className="sr-only">
              Your new team
            </h2>
            <TeamRequestCard
              request={justSubmitted}
              logoUrl={teamImageUrl("team-logos", justSubmitted.logoPath)}
              highlight
            />
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline">
                <Link href="/teams/register">Register another team</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/me">Back to my profile</Link>
              </Button>
            </div>
          </section>
        )}

        {earlier.length > 0 && (
          <section aria-labelledby="your-requests" className="flex flex-col gap-3">
            <h2 id="your-requests" className="text-lg font-semibold">
              Your teams
            </h2>
            {earlier.map((request) => (
              <TeamRequestCard
                key={request.id}
                request={request}
                logoUrl={teamImageUrl("team-logos", request.logoPath)}
              />
            ))}
          </section>
        )}

        {!justSubmitted && (
          <section aria-labelledby="register-form" className="flex flex-col gap-4">
            <h2
              id="register-form"
              className={earlier.length > 0 ? "text-lg font-semibold" : "sr-only"}
            >
              New team
            </h2>
            <RegisterTeamForm action={registerTeam} />
          </section>
        )}
      </div>
    </>
  );
}
