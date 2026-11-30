import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/authentication/actions";
import { getSignedInAccount } from "@/features/authentication/current-account";
import { updateMyProfile } from "@/features/people/actions";
import { ProfileForm } from "@/features/people/profile-form";
import { getMyProfile } from "@/features/people/queries";

export const metadata: Metadata = {
  title: "My profile · Legacy",
};

// /me (design.md 11.2). Links to invites, claims, my teams, my card and card photo arrive with
// their steps (2.5, 2.6, 1.6, 1.7).
export default async function MePage() {
  const account = await getSignedInAccount();
  if (!account) redirect("/login");

  const profile = await getMyProfile();
  if (!profile) redirect("/onboarding");

  return (
    <>
      <PageHeader
        title="My profile"
        subtitle={account.email ?? undefined}
        actions={
          <Button asChild variant="outline">
            <Link href={`/players/${profile.personId}`}>View my profile</Link>
          </Button>
        }
      />
      <div className="page-container flex max-w-xl flex-col gap-10 pb-12">
        <ProfileForm
          mode="edit"
          action={updateMyProfile}
          defaultValues={{
            fullName: profile.fullName,
            nickname: profile.nickname ?? "",
            batchYear: profile.batchYear ? String(profile.batchYear) : "",
            position: profile.position,
            bio: profile.bio ?? "",
            phone: profile.phone ?? "",
          }}
        />

        <section
          aria-labelledby="appearance"
          className="flex flex-col gap-3 border-t border-border pt-6"
        >
          <h2 id="appearance" className="text-lg font-semibold">
            Appearance
          </h2>
          <div className="flex items-center justify-between gap-4">
            <p className="text-text-muted">Theme: system, dark or light</p>
            <ThemeToggle />
          </div>
        </section>

        <section className="border-t border-border pt-6">
          <form action={signOut}>
            <Button type="submit" variant="outline" size="lg" className="w-full sm:w-auto">
              <LogOut aria-hidden strokeWidth={1.75} />
              Sign out
            </Button>
          </form>
        </section>
      </div>
    </>
  );
}
