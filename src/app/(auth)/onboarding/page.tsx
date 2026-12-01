import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { BirdMark } from "@/components/brand/bird-mark";
import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { getSignedInAccount } from "@/features/authentication/current-account";
import { createFootballId, searchPeople } from "@/features/people/actions";
import { getMyClaims } from "@/features/people/claim-queries";
import { ClaimSearch } from "@/features/people/claim-search";
import { ClaimStatusCard } from "@/features/people/claim-status-card";
import { ProfileForm } from "@/features/people/profile-form";
import { getMyPersonId, getMyProfile } from "@/features/people/queries";
import { OnboardingPhotoStep } from "@/features/player-cards/card-photo-step";
import { getPlayerTeams } from "@/features/teams/queries";
import { cardTeamProps } from "@/lib/utilities/player-teams";

export const metadata: Metadata = {
  title: "Your football ID · Legacy",
};

function OnboardingHeader() {
  return (
    <header className="page-container flex h-16 items-center">
      <Link
        href="/"
        className="flex min-h-11 items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <BirdMark size={28} decorative />
        <Wordmark size="sm" />
      </Link>
    </header>
  );
}

// Onboarding (appflow.md 2, design.md 11.2). An account with no ID sees step 1, "Has someone
// already added you?" (claim search, 2.6), or, with a pending claim, the wait screen. The create
// form is `?step=create` (asks to confirm when it cancels a pending claim). The card photo is
// `?step=photo` (1.7): the only part an account that already has an ID can open. The card reveal
// arrives in 4.4.
export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  // independent reads run together (teckstack.md 11 "Function region")
  const [account, personId, claims, { step }] = await Promise.all([
    getSignedInAccount(),
    getMyPersonId(),
    getMyClaims(),
    searchParams,
  ]);
  if (!account) redirect("/login");

  if (personId && step === "photo") {
    const [profile, teams] = await Promise.all([getMyProfile(), getPlayerTeams(personId)]);
    if (!profile) redirect(`/players/${personId}`);
    return (
      <div className="min-h-dvh">
        <OnboardingHeader />
        <main className="page-container max-w-xl pt-4 pb-16">
          <h1 className="font-display text-[28px] leading-8 font-bold sm:text-[32px] sm:leading-9">
            Add your card photo
          </h1>
          <p className="mt-2 mb-8 text-text-muted">
            Your photo sits on your player card. You can change it any time from your profile.
          </p>
          <OnboardingPhotoStep
            personId={profile.personId}
            doneHref={`/players/${profile.personId}`}
            card={{
              name: profile.fullName,
              ...cardTeamProps(teams.current),
              position: profile.position,
              rating: null,
              batchYear: profile.batchYear,
              stats: null,
            }}
          />
        </main>
      </div>
    );
  }

  if (personId) redirect(`/players/${personId}`);

  const pendingClaim = claims.find((claim) => claim.status === "pending") ?? null;
  const latest = claims[0] ?? null;

  if (step === "create") {
    return (
      <div className="min-h-dvh">
        <OnboardingHeader />
        <main className="page-container max-w-xl pt-4 pb-16">
          <BackLink href="/onboarding">
            {pendingClaim ? "Back to my claim" : "Back to search"}
          </BackLink>
          <h1 className="font-display text-[28px] leading-8 font-bold sm:text-[32px] sm:leading-9">
            Create your football ID
          </h1>
          <p className="mt-2 mb-8 text-text-muted">
            One permanent ID for every tournament. Everyone starts with zero stats.
          </p>
          <ProfileForm
            mode="create"
            action={createFootballId}
            pendingClaimFor={
              pendingClaim ? (pendingClaim.person?.fullName ?? "that profile") : undefined
            }
            defaultValues={{
              fullName: account.displayName ?? "",
              nickname: "",
              batchYear: "",
              position: "",
              phone: "",
            }}
          />
        </main>
      </div>
    );
  }

  if (pendingClaim) {
    return (
      <div className="min-h-dvh">
        <OnboardingHeader />
        <main className="page-container flex max-w-xl flex-col gap-6 pt-4 pb-16">
          <div>
            <h1 className="font-display text-[28px] leading-8 font-bold sm:text-[32px] sm:leading-9">
              Your claim is waiting
            </h1>
            <p className="mt-2 text-text-muted">
              We&apos;ll link the profile to your account once it&apos;s approved. Check back here
              or on your claims page.
            </p>
          </div>
          <ClaimStatusCard claim={pendingClaim} />
          <div className="flex flex-col gap-3 border-t border-border pt-5">
            <p className="text-[15px] text-text-muted">
              Not you after all? Withdraw the claim above, or start fresh with your own ID.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link href="/onboarding?step=create">Create my own ID instead</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/">Browse the app</Link>
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh">
      <OnboardingHeader />
      <main className="page-container flex max-w-xl flex-col gap-6 pt-4 pb-16">
        <div>
          <h1 className="font-display text-[28px] leading-8 font-bold sm:text-[32px] sm:leading-9">
            Your football ID
          </h1>
          <p className="mt-2 text-text-muted">
            One permanent ID for every tournament: claim the profile someone made for you, or create
            your own.
          </p>
        </div>
        {latest?.status === "rejected" && <ClaimStatusCard claim={latest} />}
        <ClaimSearch search={searchPeople} createHref="/onboarding?step=create" />
      </main>
    </div>
  );
}

function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mb-4 flex min-h-11 items-center gap-1 self-start text-[15px] text-primary hover:underline"
    >
      <ArrowLeft aria-hidden className="size-4" /> {children}
    </Link>
  );
}
