import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BirdMark } from "@/components/brand/bird-mark";
import { Wordmark } from "@/components/brand/wordmark";
import { getSignedInAccount } from "@/features/authentication/current-account";
import { createFootballId } from "@/features/people/actions";
import { ProfileForm } from "@/features/people/profile-form";
import { getMyPersonId } from "@/features/people/queries";

export const metadata: Metadata = {
  title: "Create your football ID · Legacy",
};

// Onboarding, create path (appflow.md 2 steps 3–5). The "Has someone already added you?" search
// arrives in 2.6, the card photo step in 1.7 and the card reveal in 1.6.
export default async function OnboardingPage() {
  const account = await getSignedInAccount();
  if (!account) redirect("/login");

  const personId = await getMyPersonId();
  if (personId) redirect(`/players/${personId}`);

  return (
    <div className="min-h-dvh">
      <header className="page-container flex h-16 items-center">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <BirdMark size={28} decorative />
          <Wordmark size="sm" />
        </Link>
      </header>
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
