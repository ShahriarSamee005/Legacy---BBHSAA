import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BirdMark } from "@/components/brand/bird-mark";
import { Wordmark } from "@/components/brand/wordmark";
import { getSignedInAccount } from "@/features/authentication/current-account";
import { createFootballId } from "@/features/people/actions";
import { ProfileForm } from "@/features/people/profile-form";
import { getMyPersonId, getMyProfile } from "@/features/people/queries";
import { OnboardingPhotoStep } from "@/features/player-cards/card-photo-step";

export const metadata: Metadata = {
  title: "Create your football ID · Legacy",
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

// Onboarding, create path (appflow.md 2 steps 3–5). The "Has someone already added you?" search
// arrives in 2.6 and the card reveal in 4.4. Step 3, the card photo, is `?step=photo` (1.7): the
// only part of /onboarding an account that already has an ID can open.
export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  const account = await getSignedInAccount();
  if (!account) redirect("/login");

  const { step } = await searchParams;
  const personId = await getMyPersonId();

  if (personId && step === "photo") {
    const profile = await getMyProfile();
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
              teamName: null,
              teamLogoUrl: null,
              teamShortName: null,
              teamColor: null,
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

  return (
    <div className="min-h-dvh">
      <OnboardingHeader />
      <main className="page-container max-w-xl pt-4 pb-16">
        <h1 className="font-display text-[28px] leading-8 font-bold sm:text-[32px] sm:leading-9">
          Create your football ID
        </h1>
        <p className="mt-2 mb-8 text-text-muted">
          One permanent ID for every tournament. Everyone starts with zero stats.
        </p>
        <ProfileForm
          mode="create"
          action={createFootballId}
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
