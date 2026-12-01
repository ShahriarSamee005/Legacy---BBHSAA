import { FileCheck, LogOut, Mail, Shield, ShieldCheck } from "lucide-react";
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
import { avatarUrl, getMyPersonId, getMyProfile } from "@/features/people/queries";
import { savedCardPhoto } from "@/features/player-cards/card-crop";
import { CardPhotoSheet } from "@/features/player-cards/card-photo-sheet";
import { PlayerCard } from "@/features/player-cards/player-card";
import { getPlayerTeams } from "@/features/teams/queries";
import { cardTeamProps } from "@/lib/utilities/player-teams";

export const metadata: Metadata = {
  title: "My profile · Legacy",
};

// /me (design.md 11.2): the player's own card + Change card photo (1.7), profile form, theme,
// sign out. Links to Invites (with the pending count), My teams (2.5) and Claims (2.6).
export default async function MePage() {
  // two rounds instead of four (teckstack.md 11 "Function region"); getMyProfile reuses the
  // cached person id
  const [account, personId] = await Promise.all([getSignedInAccount(), getMyPersonId()]);
  if (!account) redirect("/login");
  if (!personId) redirect("/onboarding");
  const [profile, { current: team }] = await Promise.all([
    getMyProfile(),
    getPlayerTeams(personId),
  ]);
  if (!profile) redirect("/onboarding");

  // The player's own card: his current team or free agent (2.7); NEW, no stats until 4.4
  // (design.md 8.8)
  const card = {
    name: profile.fullName,
    ...cardTeamProps(team),
    position: profile.position,
    rating: null,
    batchYear: profile.batchYear,
    stats: null,
  };
  const photo = savedCardPhoto({
    originalUrl: avatarUrl(profile.photoPath),
    cutoutUrl: avatarUrl(profile.cardCutoutPath),
    mode: profile.cardPhotoMode,
    crop: profile.cardCrop,
  });

  return (
    <>
      <PageHeader
        title="My profile"
        subtitle={account.email ?? undefined}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/players/${profile.personId}`}>View my profile</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/me/invites">
                <Mail aria-hidden strokeWidth={1.75} />
                Invites
                {account.pendingInvites > 0 && (
                  <span className="rounded-full bg-warning/15 px-2 text-[13px] font-semibold text-warning">
                    {account.pendingInvites}
                  </span>
                )}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/me/teams">
                <Shield aria-hidden strokeWidth={1.75} />
                My teams
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/me/claims">
                <FileCheck aria-hidden strokeWidth={1.75} />
                Claims
              </Link>
            </Button>
            {account.isAdmin && (
              <Button asChild variant="outline">
                <Link href="/admin">
                  <ShieldCheck aria-hidden strokeWidth={1.75} />
                  Admin
                </Link>
              </Button>
            )}
          </>
        }
      />
      <div className="page-container flex max-w-xl flex-col gap-10 pb-12">
        <section aria-labelledby="your-card" className="flex flex-col gap-4">
          <h2 id="your-card" className="text-lg font-semibold">
            Your card
          </h2>
          <PlayerCard {...card} photo={photo} width={328} className="self-center sm:self-start" />
          <div className="flex flex-col gap-2">
            <CardPhotoSheet personId={profile.personId} card={card} />
            {!photo && <p className="text-text-muted">Add a photo so teammates recognise you.</p>}
          </div>
        </section>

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
