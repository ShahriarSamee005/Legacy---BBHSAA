import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { BirdMark } from "@/components/brand/bird-mark";
import { Crest } from "@/components/brand/crest";
import { StripePattern } from "@/components/brand/stripe-pattern";
import { Wordmark } from "@/components/brand/wordmark";
import { AccountMenu } from "@/components/layout/account-menu";
import { BottomNav } from "@/components/layout/bottom-nav";
import { OfflineBar } from "@/components/layout/offline-bar";
import { PageHeader } from "@/components/layout/page-header";
import { TopNav } from "@/components/layout/top-nav";
import { BatchTag } from "@/components/shared/batch-tag";
import { ClaimedBadge } from "@/components/shared/claimed-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { PositionChip } from "@/components/shared/position-chip";
import { ListSkeleton, PageHeaderSkeleton, TileGridSkeleton } from "@/components/shared/skeletons";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { BLOCK_REASONS } from "@/features/authentication/account-status";
import { HomeFooter } from "@/app/(public)/(home)/home-footer";
import { SignInButtons } from "@/features/authentication/sign-in-buttons";
import { BlockedScreen } from "@/features/moderation/blocked-screen";
import { ModerationActions } from "@/features/moderation/moderation-actions";
import { UnblockButton } from "@/features/moderation/unblock-button";
import { ProfileForm } from "@/features/people/profile-form";
import { PlayerTeams } from "@/features/players/player-teams";
import { RegisterTeamForm } from "@/features/teams/register-team-form";
import { AdminTeamItem, ApprovalItem } from "@/features/administration/approval-item";
import type { AdminTeam } from "@/features/administration/queries";
import { AddPlayerSheet } from "@/features/teams/add-player-sheet";
import { InviteCard } from "@/features/teams/invite-card";
import { InvitePlayerSheet } from "@/features/teams/invite-player-sheet";
import { JerseyInput } from "@/features/teams/jersey-input";
import { LeaveTeamButton } from "@/features/teams/leave-team-button";
import { PendingInvites } from "@/features/teams/pending-invites";
import type { MyInvite, SquadMember } from "@/features/teams/queries";
import { SquadList } from "@/features/teams/squad-list";
import { SquadManager } from "@/features/teams/squad-manager";
import { TeamDetailsForm } from "@/features/teams/team-details-form";
import { TeamPreview } from "@/features/teams/team-preview";
import { TeamRequestCard } from "@/features/teams/team-request-card";
import { TeamTile } from "@/features/teams/team-tile";
import { TeamBadge, TEAM_BADGE_SIZES } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import { TournamentListItem } from "@/features/tournaments/tournament-list-item";
import { TournamentStatusBadge } from "@/features/tournaments/tournament-status-badge";
import { TournamentStepper } from "@/features/tournaments/tournament-stepper";

import { CardPhotoSamples, CardSamples } from "./card-samples";
import { AdminListSamples, AuditLogSamples } from "./audit-samples";
import { ClaimReviewSamples, ClaimSearchSample, ClaimStatusCardSamples } from "./claim-samples";
import { CompletionStepSamples, PlayerAwardsSamples } from "./completion-samples";
import {
  ImageUploadSample,
  OwnerPickerSample,
  PersonSearchSample,
  TeamColorPickerSample,
} from "./team-samples";
import {
  ConsoleHeaderSamples,
  EventPadSample,
  EventTimelineSample,
  FinishedSample,
  FullTimeSample,
  JerseySheetSamples,
  QueuedTimelineSample,
  SaveStatusSamples,
} from "./match-samples";
import {
  EditPersonSamples,
  MergeFormSamples,
  PeopleRowMenuSamples,
  PersonCompareSamples,
} from "./merge-samples";
import {
  AwardRowSamples,
  LineupListSample,
  LiveBadgeSamples,
  MatchCardSamples,
  MatchTimelineSample,
  ScoreboardSamples,
  TabLinksSample,
  TournamentTileSamples,
} from "./public-match-samples";
import { ProfileMenuSamples, ReportDialogSamples, ReportQueueSamples } from "./report-samples";
import {
  FormGuideSamples,
  RecentMatchesSample,
  StatGridSample,
  StatsEmptySample,
  StatTileSamples,
  TournamentStatsSample,
} from "./stats-samples";
import {
  BracketSamples,
  LeaderboardListSamples,
  StandingsTableSamples,
  TablesEmptySamples,
  TablesSkeletonSamples,
  TopScorersSample,
} from "./standings-samples";
import {
  RatingPreviewSample,
  RatingSettingsEmptySample,
  RatingSettingsFormSample,
} from "./settings-samples";
import {
  FixturesStepSample,
  PublishStepSamples,
  StagesStepSample,
  TournamentImageUploadSample,
} from "./tournament-samples";

// Component gallery (design.md 13.3, plan.md DoD: every new component goes here).
// Development only: 404 in production. CI sets ENABLE_DEV_DESIGN=1 so e2e can check it.
export const metadata: Metadata = {
  title: "Design system · Legacy",
  robots: { index: false, follow: false },
};

const SAMPLE_ACCOUNT = {
  displayName: "Rahim Chowdhury",
  email: "rahim@example.com",
  isAdmin: false,
  pendingInvites: 0,
};
// with two pending invites, so the badge shows (design.md 10.1)
const SAMPLE_ADMIN = { ...SAMPLE_ACCOUNT, isAdmin: true, pendingInvites: 2 };

const sampleMember = (
  personId: string,
  fullName: string,
  position: SquadMember["position"],
  jerseyNumber: number | null,
  extra: Partial<SquadMember> = {},
): SquadMember => ({
  personId,
  fullName,
  nickname: null,
  batchYear: 2012,
  photoPath: null,
  position,
  jerseyNumber,
  claimed: true,
  cardCutoutPath: null,
  cardPhotoMode: "cutout",
  cardCrop: null,
  ...extra,
});

const SAMPLE_SQUAD: SquadMember[] = [
  sampleMember("00000000-0000-0000-0000-0000000000b4", "Sabbir Ahmed", "FWD", 9),
  sampleMember("00000000-0000-0000-0000-0000000000b1", "Arif Rahman", "GK", 1, {
    nickname: "Arif",
    claimed: false,
    batchYear: 2009,
  }),
  sampleMember("00000000-0000-0000-0000-0000000000b2", "Rahim Chowdhury", "DEF", 4, {
    nickname: "Rahim",
  }),
  sampleMember("00000000-0000-0000-0000-0000000000b3", "Imran Hossain", "MID", 8, {
    batchYear: 2014,
  }),
  sampleMember("00000000-0000-0000-0000-0000000000b5", "Fahim Uddin", "DEF", null, {
    batchYear: null,
  }),
];

// Squad management samples (step 2.5). The ids don't exist, so every save fails here by design.
const SAMPLE_TEAM_ID = "00000000-0000-0000-0000-0000000000c9";
const SAMPLE_CARD_TEAM = {
  name: "Blue Birds United",
  shortName: "BBU",
  logoUrl: null,
  color: "#2460A8",
};
const SAMPLE_INVITE_TEAM = { id: SAMPLE_TEAM_ID, ...SAMPLE_CARD_TEAM };
const SAMPLE_INVITES: MyInvite[] = (["pending", "accepted", "declined", "cancelled"] as const).map(
  (status, index) => ({
    id: `00000000-0000-0000-0000-0000000000e${index}`,
    status,
    createdAt: "2026-11-28T10:00:00Z",
    respondedAt: status === "pending" ? null : "2026-11-29T10:00:00Z",
    team: index === 3 ? null : SAMPLE_INVITE_TEAM,
  }),
);

function isEnabled() {
  return process.env.NODE_ENV === "development" || process.env.ENABLE_DEV_DESIGN === "1";
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-border py-8">
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Sample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
        {label}
      </span>
      {children}
    </div>
  );
}

const SAMPLE_OWNER: NonNullable<AdminTeam["owner"]> = {
  id: "00000000-0000-0000-0000-000000000001",
  fullName: "Rahim Chowdhury",
  batchYear: 2012,
  photoUrl: null,
  claimed: true,
  hasFootballId: true,
};
const SAMPLE_TEAM: AdminTeam = {
  id: "00000000-0000-0000-0000-0000000000a1",
  name: "Blue Bird Old Boys",
  shortName: "BBOB",
  logoUrl: null,
  jerseyUrl: null,
  primaryColor: "#8B1E3F",
  status: "pending",
  rejectReason: null,
  createdAt: "2026-12-01T08:00:00Z",
  reviewedAt: null,
  selfRegistered: true,
  owner: SAMPLE_OWNER,
};

const COLOURS = [
  ["background", "bg-background"],
  ["surface", "bg-surface"],
  ["surface-raised", "bg-surface-raised"],
  ["border", "bg-border"],
  ["primary", "bg-primary"],
  ["accent", "bg-accent"],
  ["text", "bg-text"],
  ["text-muted", "bg-text-muted"],
  ["live", "bg-live"],
  ["win", "bg-win"],
  ["draw", "bg-draw"],
  ["loss", "bg-loss"],
  ["warning", "bg-warning"],
  ["success", "bg-success"],
  ["yellow-card", "bg-yellow-card"],
  ["red-card", "bg-red-card"],
] as const;

const TYPE = [
  ["display-xl", "font-display text-[56px] leading-[56px] font-extrabold sm:text-7xl", "2 – 1"],
  [
    "display-lg",
    "font-display text-[40px] leading-[44px] font-bold sm:text-5xl",
    "Alumni Cup 2026",
  ],
  ["display-md", "font-display text-[28px] leading-8 font-bold sm:text-[32px]", "Group A"],
  ["title", "text-lg leading-[26px] font-semibold", "Match details"],
  ["body", "", "Fixtures, results and player cards."],
  ["body-strong", "font-semibold", "Rahim Chowdhury"],
  ["label", "text-[13px] font-medium tracking-[0.04em] uppercase", "Position"],
  ["caption", "text-xs", "Updated 2 min ago"],
  ["stat", "font-display text-2xl leading-6 font-bold tabular-nums", "24"],
] as const;

export default function DesignPage() {
  if (!isEnabled()) notFound();

  return (
    <div className="page-container pb-16">
      <div className="flex items-center justify-between gap-4 py-6">
        <div>
          <h1 className="font-display text-[28px] leading-8 font-bold">Design system</h1>
          <p className="text-text-muted">Every component in every state. Development only.</p>
        </div>
        <ThemeToggle />
      </div>

      <Section title="Colour">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {COLOURS.map(([name, cls]) => (
            <div key={name} className="flex items-center gap-2">
              <span className={`size-8 shrink-0 rounded-md border border-border ${cls}`} />
              <span className="truncate text-[13px]">{name}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography">
        <div className="flex flex-col gap-4">
          {TYPE.map(([name, cls, sample]) => (
            <Sample key={name} label={name}>
              <span className={cls}>{sample}</span>
            </Sample>
          ))}
        </div>
      </Section>

      <Section title="Brand">
        <div className="flex flex-wrap items-end gap-8">
          <Sample label="Crest 84 / 160">
            <div className="flex items-end gap-4">
              <Crest height={84} />
              <Crest height={160} />
            </div>
          </Sample>
          <Sample label="Bird mark 24 / 40 / 64">
            <div className="flex items-end gap-4">
              <BirdMark size={24} />
              <BirdMark size={40} />
              <BirdMark size={64} />
            </div>
          </Sample>
          <Sample label="Wordmark sm / md / lg">
            <div className="flex flex-col gap-2">
              <Wordmark size="sm" />
              <Wordmark size="md" />
              <Wordmark size="lg" />
            </div>
          </Sample>
        </div>
        <Sample label="Stripe pattern">
          <div className="relative h-32 overflow-hidden rounded-lg border border-border bg-surface">
            <StripePattern />
          </div>
        </Sample>
      </Section>

      <Section title="Buttons">
        {(["default", "outline", "secondary", "ghost", "destructive", "link"] as const).map(
          (variant) => (
            <Sample key={variant} label={variant}>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant={variant} size="sm">
                  Small
                </Button>
                <Button variant={variant}>Default</Button>
                <Button variant={variant} size="lg">
                  Large (console)
                </Button>
                <Button variant={variant} disabled>
                  Disabled
                </Button>
              </div>
            </Sample>
          ),
        )}
      </Section>

      <Section title="Navigation">
        <p className="text-text-muted">
          Live app: top nav from 768 px, bottom bar below. Both shown here at any width.
        </p>
        <Sample label="TopNav · signed out">
          <div className="overflow-hidden rounded-lg border border-border">
            <TopNav account={null} className="static block" />
          </div>
        </Sample>
        <Sample label="TopNav · signed in">
          <div className="overflow-hidden rounded-lg border border-border">
            <TopNav account={SAMPLE_ACCOUNT} className="static block" />
          </div>
        </Sample>
        <Sample label="BottomNav · signed out">
          <div className="overflow-hidden rounded-lg border border-border">
            <BottomNav signedIn={false} className="static md:block" />
          </div>
        </Sample>
        <Sample label="BottomNav · signed in">
          <div className="overflow-hidden rounded-lg border border-border">
            <BottomNav signedIn className="static md:block" />
          </div>
        </Sample>
        <Sample label="BottomNav · signed in with 2 pending invites (badge dot on Me)">
          <div className="overflow-hidden rounded-lg border border-border">
            <BottomNav signedIn inviteCount={2} className="static md:block" />
          </div>
        </Sample>
        <Sample label="AccountMenu · player / admin with 2 pending invites">
          <div className="flex gap-4">
            <AccountMenu account={SAMPLE_ACCOUNT} />
            <AccountMenu account={SAMPLE_ADMIN} />
          </div>
        </Sample>
        <Sample label="ThemeToggle">
          <div>
            <ThemeToggle />
          </div>
        </Sample>
      </Section>

      <Section title="Sign-in">
        <p className="text-text-muted">
          One button per provider in providers.ts (Google only until step 1.9).
        </p>
        <Sample label="SignInButtons">
          <div className="dark max-w-sm rounded-lg bg-background p-4">
            <SignInButtons />
          </div>
        </Sample>
        <Sample label="HomeFooter">
          <div className="max-w-md rounded-lg bg-background p-4">
            <HomeFooter />
          </div>
        </Sample>
        {BLOCK_REASONS.map((reason) => (
          <Sample key={reason} label={`BlockedScreen · ${reason}`}>
            <div className="overflow-hidden rounded-lg border border-border">
              <BlockedScreen reason={reason} className="min-h-0 py-8" />
            </div>
          </Sample>
        ))}
      </Section>

      <Section title="PageHeader">
        <div className="-mx-4 flex flex-col gap-6 sm:-mx-6 lg:-mx-8">
          <PageHeader
            title="Teams"
            subtitle="All active teams"
            actions={<Button variant="outline">Register a team</Button>}
          />
          <PageHeader
            variant="hero"
            title="Alumni Cup 2026"
            subtitle="Groups + knockout · 8 teams"
          />
        </div>
      </Section>

      <Section title="EmptyState">
        <div className="grid gap-4 sm:grid-cols-2">
          <EmptyState
            message="No tournaments yet."
            action={{ label: "Create your football ID", href: "/" }}
          />
          <EmptyState message="No matches today." />
        </div>
      </Section>

      <Section title="System states">
        <p className="text-text-muted">
          design.md 11.5 (step 5.5). The offline bar shows on every app-shell screen while the
          browser is offline (shown here forced on); the match console has its own.
        </p>
        <Sample label="OfflineBar">
          <div className="relative overflow-hidden rounded-md border border-border">
            <OfflineBar forceVisible />
          </div>
        </Sample>
      </Section>

      <Section title="Identity">
        <Sample label="PlayerAvatar 24 / 32 / 40 / 56 / 96 (initials, photo, jersey badge)">
          <div className="flex flex-wrap items-end gap-4">
            <PlayerAvatar name="Rahim Chowdhury" size={24} />
            <PlayerAvatar name="Rahim Chowdhury" size={32} />
            <PlayerAvatar name="Rahim Chowdhury" size={40} />
            <PlayerAvatar name="Imran" size={56} />
            <PlayerAvatar name="Rahim Chowdhury" size={96} />
            <PlayerAvatar name="Bird photo" photoUrl="/brand/bird.png" size={56} />
            <PlayerAvatar name="Rahim Chowdhury" size={40} jerseyNumber={7} />
            <PlayerAvatar name="Rahim Chowdhury" size={40} jerseyNumber={10} />
          </div>
        </Sample>
        <Sample label="PositionChip">
          <div className="flex flex-wrap gap-2">
            <PositionChip position="GK" />
            <PositionChip position="DEF" />
            <PositionChip position="MID" />
            <PositionChip position="FWD" />
          </div>
        </Sample>
        <Sample label="BatchTag (none renders nothing)">
          <div className="flex flex-wrap gap-2">
            <BatchTag year={2019} />
            <BatchTag year={1998} />
            <BatchTag year={null} />
          </div>
        </Sample>
        <Sample label="ClaimedBadge">
          <div className="flex items-center gap-4">
            <ClaimedBadge claimed />
            <ClaimedBadge claimed={false} />
          </div>
        </Sample>
      </Section>

      <Section title="Profile form">
        <p className="text-text-muted">Previews only: saving is turned off here.</p>
        <Sample label="Create (onboarding), empty">
          <div className="max-w-xl">
            <ProfileForm
              mode="create"
              defaultValues={{
                fullName: "Rahim Chowdhury",
                nickname: "",
                batchYear: "",
                position: "",
                phone: "",
              }}
            />
          </div>
        </Sample>
        <Sample label="Edit (/me), filled">
          <div className="max-w-xl">
            <ProfileForm
              mode="edit"
              defaultValues={{
                fullName: "Rahim Chowdhury",
                nickname: "Rahim",
                batchYear: "2012",
                position: "DEF",
                bio: "Left-footed centre back.",
                phone: "+880 1712-345678",
              }}
            />
          </div>
        </Sample>
        <Sample label="Create with a pending claim (Create asks to confirm; saving is off)">
          <div className="max-w-xl">
            <ProfileForm
              mode="create"
              pendingClaimFor="Rahim Chowdhury"
              defaultValues={{
                fullName: "Rahim Chowdhury",
                nickname: "",
                batchYear: "2012",
                position: "DEF",
                phone: "",
              }}
            />
          </div>
        </Sample>
      </Section>

      <Section title="Filters">
        <p className="text-text-muted">
          design.md 11.5 (step 2.8). A tapped chip turns active at once while the URL changes; this
          gallery doesn&apos;t read the URL, so the chip goes back once the page has reloaded.
        </p>
        {/* FilterChips reads the URL (useSearchParams): a static page needs a Suspense boundary
            around it, or the production build stops (ENABLE_DEV_DESIGN=1, as CI's e2e job builds) */}
        <Sample label="FilterChips with toggle (positions on /players)">
          <Suspense fallback={null}>
            <FilterChips
              name="sample-position"
              label="Sample position"
              toggle
              value={null}
              options={["GK", "DEF", "MID", "FWD"].map((p) => ({ value: p, label: p }))}
            />
          </Suspense>
        </Sample>
        <Sample label="FilterChips with an All option (status on /admin/teams)">
          <Suspense fallback={null}>
            <FilterChips
              name="sample-status"
              label="Sample status"
              value={null}
              options={[
                { value: null, label: "All" },
                { value: "pending", label: "Pending" },
                { value: "active", label: "Active" },
              ]}
            />
          </Suspense>
        </Sample>
        <Sample label="PageHeader with six actions wraps at 360 px (like /me)">
          <PageHeader
            title="My profile"
            subtitle="someone@example.com"
            actions={["View my profile", "Invites", "My teams", "Claims", "Admin", "Sign out"].map(
              (label) => (
                <Button key={label} variant="outline">
                  {label}
                </Button>
              ),
            )}
          />
        </Sample>
      </Section>

      <Section title="Teams">
        <Sample label="TeamBadge 20 / 28 / 40 / 64: logo, shield (short name), initials fallback, dark colour">
          <div className="flex flex-wrap items-end gap-4">
            {TEAM_BADGE_SIZES.map((size) => (
              <TeamBadge
                key={`logo-${size}`}
                name="Blue Bird Old Boys"
                shortName="BBOB"
                logoUrl="/brand/crest.png"
                size={size}
              />
            ))}
            {TEAM_BADGE_SIZES.map((size) => (
              <TeamBadge
                key={`shield-${size}`}
                name="Test FC"
                shortName="TFC"
                color="#8B1E3F"
                size={size}
              />
            ))}
            <TeamBadge name="Green Valley Rovers" shortName={null} color="#2E7D32" size={40} />
            <TeamBadge name="Phoenix" shortName="PHNX" color="#FACC15" size={40} />
            <TeamBadge name="Navy FC" shortName="NVY" color="#13224D" size={64} />
          </div>
        </Sample>
        <Sample label="TeamColorBar (default, light colour, navy-dark colour with the 3.4 outline)">
          <div className="flex items-center gap-6 rounded-md bg-navy-900 p-4">
            <TeamColorBar color={null} height={32} />
            <TeamColorBar color="#FACC15" height={32} />
            <TeamColorBar color="#13224D" height={32} />
            <TeamColorBar color="#8B1E3F" height={32} />
          </div>
        </Sample>
        <Sample label="TeamTile (/teams grid): default colour, very dark colour, very light colour, long name">
          <ul className="grid max-w-3xl grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                id: "t1",
                name: "Blue Birds United",
                shortName: "BBU",
                color: "#2460A8",
                ownerName: "Rahim Chowdhury",
                squadCount: 6,
              },
              {
                id: "t2",
                name: "Night Owls FC",
                shortName: "NOFC",
                color: "#0B1020",
                ownerName: "Shafiqul Islam",
                squadCount: 1,
              },
              {
                id: "t3",
                name: "Lemon Lions",
                shortName: "LEM",
                color: "#FFF4B0",
                ownerName: null,
                squadCount: 0,
              },
              {
                id: "t4",
                name: "Abdullah Al Mamun Memorial Football Club",
                shortName: "AAMM",
                color: "#8B1E3F",
                ownerName: "Abdullah Al Mamun Chowdhury",
                squadCount: 14,
              },
            ].map((team) => (
              <li key={team.id} className="flex">
                <TeamTile {...team} logoUrl={null} className="w-full" />
              </li>
            ))}
          </ul>
        </Sample>
        <Sample label="SquadList: grouped GK → DEF → MID → FWD; rows on phones, 120 px mini cards from lg; captain crown, unclaimed, no number">
          <SquadList
            team={{ name: "Blue Birds United", shortName: "BBU", logoUrl: null, color: "#2460A8" }}
            members={SAMPLE_SQUAD}
            captainId="00000000-0000-0000-0000-0000000000b3"
          />
        </Sample>
        <Sample label="TeamPreview (live preview on the register page)">
          <div className="grid gap-4 sm:grid-cols-2">
            <TeamPreview
              name="Blue Bird Old Boys"
              shortName="BBOB"
              color="#8B1E3F"
              logoUrl={null}
            />
            <TeamPreview name="" shortName="" color={null} logoUrl="/brand/crest.png" />
          </div>
        </Sample>
        <Sample label="TeamColorPicker (dark colour, light colour)">
          <div className="grid gap-6 sm:grid-cols-2">
            <TeamColorPickerSample initial="#8B1E3F" />
            <TeamColorPickerSample initial="#FACC15" />
          </div>
        </Sample>
        <Sample label="ImageUpload + eyedropper (pick a real image to try it)">
          <ImageUploadSample />
        </Sample>
        <Sample label="TeamRequestCard: just submitted, pending, approved, rejected with reason">
          <div className="flex max-w-xl flex-col gap-3">
            {(
              [
                ["pending", true, null],
                ["pending", false, null],
                ["active", false, null],
                [
                  "rejected",
                  false,
                  "Not an alumni team. Only Blue Bird alumni teams can register.",
                ],
              ] as const
            ).map(([status, highlight, reason], index) => (
              <TeamRequestCard
                key={index}
                highlight={highlight}
                logoUrl={index === 2 ? "/brand/crest.png" : null}
                request={{
                  id: `sample-${index}`,
                  name: index === 2 ? "Blue Bird Old Boys" : "Test FC",
                  shortName: index === 2 ? "BBOB" : "TFC",
                  logoPath: null,
                  jerseyPath: null,
                  primaryColor: "#8B1E3F",
                  status,
                  rejectReason: reason,
                  createdAt: "2026-12-01T10:00:00Z",
                  reviewedAt: null,
                }}
              />
            ))}
          </div>
        </Sample>
        <Sample label="PersonSearch (sample data: try “ra”, “zz” for no match, “error” for a failure)">
          <div className="max-w-xl">
            <PersonSearchSample />
          </div>
        </Sample>
        <Sample label="OwnerPicker (Create team): existing person or new unclaimed owner">
          <div className="max-w-xl">
            <OwnerPickerSample />
          </div>
        </Sample>
        <Sample label="RegisterTeamForm (preview only: saving is turned off here)">
          <div className="max-w-xl">
            <RegisterTeamForm
              defaultValues={{
                name: "Blue Bird Old Boys",
                shortName: "BBOB",
                primaryColor: "#8B1E3F",
              }}
            />
          </div>
        </Sample>
      </Section>

      <Section title="Player profile">
        <p className="text-text-muted">
          The profile&apos;s Teams section (step 2.7). Links point at sample teams that don&apos;t
          exist.
        </p>
        <Sample label="Current team + previous teams (incl. a very light colour and a long name)">
          <PlayerTeams
            headingId="sample-teams-1"
            headingLevel={3}
            current={{
              id: "00000000-0000-0000-0000-0000000000f1",
              name: "Blue Birds United",
              shortName: "BBU",
              color: "#2460A8",
              logoUrl: null,
            }}
            previous={[
              {
                id: "00000000-0000-0000-0000-0000000000f2",
                name: "Lemon Lions",
                shortName: "LML",
                color: "#FEF08A",
                logoUrl: null,
              },
              {
                id: "00000000-0000-0000-0000-0000000000f3",
                name: "The Sylhet Old Boys Veterans Football Club",
                shortName: "SOBV",
                color: "#0B1530",
                logoUrl: null,
              },
            ]}
          />
        </Sample>
        <Sample label="Free agent with no history">
          <PlayerTeams headingId="sample-teams-2" headingLevel={3} current={null} previous={[]} />
        </Sample>
      </Section>

      <Section title="Player stats">
        <p className="text-text-muted">
          design.md 10.4, 11.1 (step 4.2): the profile&apos;s stats and the team page Record. Sample
          data; links lead nowhere.
        </p>
        <Sample label="StatTile: stat icon, card rectangle, result pill, trophy">
          <StatTileSamples />
        </Sample>
        <Sample label="StatGrid: career stats (prd.md P2), 2 columns on phones, 4 from lg">
          <StatGridSample />
        </Sample>
        <Sample label="FormGuide: five results, latest first / two results">
          <FormGuideSamples />
        </Sample>
        <Sample label="By tournament: closed rows; open one to see the list and the link">
          <TournamentStatsSample />
        </Sample>
        <Sample label="Recent matches: a final won on penalties (D), a win with a long opponent name, a loss off the bench">
          <RecentMatchesSample />
        </Sample>
        <Sample label="No matches yet">
          <StatsEmptySample />
        </Sample>
      </Section>

      <Section title="Rating settings">
        <p className="text-text-muted">
          design.md 11.4 (step 4.6): the /admin/settings form and its live preview. Sample players;
          saving from here is refused (not an admin).
        </p>
        <Sample label="RatingPreview: the stored rating as 'was …', a NEW player">
          <RatingPreviewSample />
        </Sample>
        <Sample label="RatingSettingsForm: change a weight to see the preview move; an invalid value shows its reason">
          <RatingSettingsFormSample />
        </Sample>
        <Sample label="No rated players yet">
          <RatingSettingsEmptySample />
        </Sample>
      </Section>

      <Section title="Squad management">
        <p className="text-text-muted">
          appflow.md 5, 6; design.md 11.3. Saving fails here: the sample team doesn&apos;t exist.
        </p>
        <Sample label="SquadManager: inline jersey, captain crown, flagged missing number, row menu (owner view)">
          <SquadManager
            teamId={SAMPLE_TEAM_ID}
            team={SAMPLE_CARD_TEAM}
            captainId="00000000-0000-0000-0000-0000000000b3"
            canAppointCaptain
            members={SAMPLE_SQUAD.map((member) => ({
              ...member,
              photoUrl: null,
              cardPhotoUrl: null,
            }))}
          />
        </Sample>
        <Sample label="JerseyInput: with a number / empty">
          <div className="flex gap-6">
            <JerseyInput
              teamId={SAMPLE_TEAM_ID}
              personId="00000000-0000-0000-0000-0000000000b1"
              playerName="Arif Rahman"
              value={1}
            />
            <JerseyInput
              teamId={SAMPLE_TEAM_ID}
              personId="00000000-0000-0000-0000-0000000000b5"
              playerName="Fahim Uddin"
              value={null}
            />
          </div>
        </Sample>
        <Sample label="InvitePlayerSheet · AddPlayerSheet (buttons open the panels) · LeaveTeamButton">
          <div className="flex flex-wrap gap-2">
            <InvitePlayerSheet teamId={SAMPLE_TEAM_ID} />
            <AddPlayerSheet teamId={SAMPLE_TEAM_ID} team={SAMPLE_CARD_TEAM} />
            <LeaveTeamButton teamId={SAMPLE_TEAM_ID} teamName="Blue Birds United" />
          </div>
        </Sample>
        <Sample label="PendingInvites (manage page, Invites tab)">
          <PendingInvites
            teamId={SAMPLE_TEAM_ID}
            invites={[
              {
                id: "00000000-0000-0000-0000-0000000000f1",
                createdAt: "2026-11-30T09:00:00Z",
                person: {
                  id: "00000000-0000-0000-0000-0000000000b2",
                  fullName: "Tanvir Hasan",
                  batchYear: 2016,
                  photoUrl: null,
                },
              },
            ]}
          />
        </Sample>
        <Sample label="InviteCard (/me/invites): pending, accepted, declined, cancelled (team no longer listed)">
          <div className="flex max-w-2xl flex-col gap-3">
            {SAMPLE_INVITES.map((invite) => (
              <InviteCard key={invite.id} invite={invite} />
            ))}
          </div>
        </Sample>
        <Sample label="TeamDetailsForm (manage page, Team tab; pending team)">
          <div className="max-w-xl">
            <TeamDetailsForm
              teamId={SAMPLE_TEAM_ID}
              defaultValues={{
                name: "Blue Birds United",
                shortName: "BBU",
                primaryColor: "#2460A8",
              }}
              currentLogoUrl="/brand/crest.png"
              currentJerseyUrl={null}
              pending
            />
          </div>
        </Sample>
      </Section>

      <Section title="Admin approvals">
        <p className="text-text-muted">
          design.md 10.6. Approve and Reject fail here: these teams don&apos;t exist.
        </p>
        <Sample label="ApprovalItem (generic)">
          <ApprovalItem
            label="Sample approval"
            leading={<TeamBadge name="Phoenix" shortName="PHNX" color="#FACC15" size={40} />}
            title="Phoenix"
            meta={<span>Something waiting for an admin</span>}
            actions={<Button variant="outline">Look</Button>}
          />
        </Sample>
        <Sample label="AdminTeamItem: pending (self-registered), active (admin-created for an unclaimed owner), rejected">
          <div className="flex flex-col gap-3">
            <AdminTeamItem team={SAMPLE_TEAM} />
            <AdminTeamItem
              team={{
                ...SAMPLE_TEAM,
                id: "00000000-0000-0000-0000-0000000000a2",
                name: "Old Boys FC",
                shortName: "OBFC",
                primaryColor: "#13224D",
                status: "active",
                selfRegistered: false,
                reviewedAt: "2026-12-01T09:00:00Z",
                owner: {
                  ...SAMPLE_OWNER,
                  fullName: "Shafiqul Islam",
                  batchYear: 1998,
                  claimed: false,
                  hasFootballId: false,
                },
              }}
            />
            <AdminTeamItem
              team={{
                ...SAMPLE_TEAM,
                id: "00000000-0000-0000-0000-0000000000a3",
                name: "Weekend Kickers",
                shortName: "WKK",
                primaryColor: "#FACC15",
                status: "rejected",
                rejectReason: "Not an alumni team.",
                reviewedAt: "2026-12-01T10:00:00Z",
              }}
            />
          </div>
        </Sample>
      </Section>

      <Section title="Claims">
        <p className="text-text-muted">
          Step 2.6 (appflow.md 2–3). Sample data: sending, withdrawing and reviewing are off.
        </p>
        <Sample label="ClaimSearch (onboarding step 1): try “rahim”, pick the owner to see the position step">
          <ClaimSearchSample />
        </Sample>
        <Sample label="ClaimStatusCard: pending, approved, rejected with reason, cancelled (profile gone)">
          <ClaimStatusCardSamples />
        </Sample>
        <Sample label="ClaimReviewItem: a squad player (captain view, no email); an owner with no position (admin view)">
          <ClaimReviewSamples />
        </Sample>
      </Section>

      <Section title="Player card">
        <p className="text-text-muted">
          The locked card (design.md 8). Not themed: it looks the same in dark and light.
        </p>
        <CardSamples />
      </Section>

      <Section title="Card photo step">
        <p className="text-text-muted">
          design.md 9. Pick a photo to try face finding and background removal on this device.
        </p>
        <CardPhotoSamples />
      </Section>

      <Section title="Moderation">
        <p className="text-text-muted">
          design.md 10.6. Open a menu item to see its ConfirmDialog (confirming fails here: you
          aren&apos;t acting as an admin on a real profile). Reports: step 5.1, appflow.md 13.
        </p>
        <Sample label="ModerationActions · claimed with photo / unclaimed without photo / match history (Delete disabled)">
          <div className="flex gap-4">
            <ModerationActions
              person={{
                id: "00000000-0000-4000-8000-000000000001",
                fullName: "Rahim Chowdhury",
                hasPhoto: true,
                claimedBy: { email: "rahim@example.com" },
                hasMatchHistory: false,
              }}
            />
            <ModerationActions
              person={{
                id: "00000000-0000-4000-8000-000000000002",
                fullName: "Arif Hossain",
                hasPhoto: false,
                claimedBy: null,
                hasMatchHistory: false,
              }}
            />
            <ModerationActions
              person={{
                id: "00000000-0000-4000-8000-000000000003",
                fullName: "Karim Ahmed",
                hasPhoto: true,
                claimedBy: { email: "karim@example.com" },
                hasMatchHistory: true,
              }}
            />
          </div>
        </Sample>
        <Sample label="ReportProfileDialog (step 5.1)">
          <ReportDialogSamples />
        </Sample>
        <Sample label="Player profile ⋯ menu · not reported / already reported">
          <ProfileMenuSamples />
        </Sample>
        <Sample label="/admin/reports queue · tap a row for the drawer (with match history, unclaimed, an admin)">
          <ReportQueueSamples />
        </Sample>
        <Sample label="Unblock · with a deleted profile">
          <div>
            <UnblockButton email="fake@example.com" hadDeletedProfile />
          </div>
        </Sample>
      </Section>

      <Section title="Admins and the log">
        <p className="text-text-muted">
          Step 5.4 (appflow.md 13f, design.md 11.4). Sample data: Remove and Grant answer &ldquo;Not
          available here&rdquo;; the filters open the real log.
        </p>
        <Sample label="AdminList · you, another admin, a blocked admin; Grant admin">
          <AdminListSamples />
        </Sample>
        <Sample label="AuditLog · person filter, reopen, merge, admin grant, a system write">
          <AuditLogSamples />
        </Sample>
      </Section>

      <Section title="Tournament completion">
        <p className="text-text-muted">
          Step 5.3 (appflow.md 7, design.md 11.1, 11.4). Sample data: Save and Mark complete do
          nothing here.
        </p>
        <Sample label="CompletionStep · live (Golden Boot on the top scorer) / completed">
          <CompletionStepSamples />
        </Sample>
        <Sample label="PlayerAwards · profile section">
          <PlayerAwardsSamples />
        </Sample>
      </Section>

      <Section title="Edit and merge people">
        <p className="text-text-muted">
          Step 5.2 (appflow.md 13e, design.md 11.4). Sample data: nothing is saved; the keep choice
          and Change navigate to the real merge page.
        </p>
        <Sample label="/admin/people row menu · player (Edit, Merge, Moderate) / admin (Edit, Merge)">
          <PeopleRowMenuSamples />
        </Sample>
        <Sample label="PersonCompareCard · kept / merged in">
          <PersonCompareSamples />
        </Sample>
        <Sample label="MergePeopleForm · picking the second / ready / blocked">
          <MergeFormSamples />
        </Sample>
        <Sample label="EditPersonForm · with a football ID / without">
          <EditPersonSamples />
        </Sample>
      </Section>

      <Section title="Tournaments">
        <p className="text-text-muted">
          Step 3.3 (appflow.md 7, design.md 11.4): the admin tournament builder. Sample data: saving
          does nothing here.
        </p>
        <Sample label="TournamentStatusBadge · draft, upcoming, live, completed">
          <div className="flex flex-wrap gap-2">
            {(["draft", "upcoming", "live", "completed"] as const).map((status) => (
              <TournamentStatusBadge key={status} status={status} />
            ))}
          </div>
        </Sample>
        <Sample label="TournamentListItem · a draft without a logo, a live tournament with a long name">
          <div className="flex max-w-2xl flex-col gap-3">
            <TournamentListItem
              tournament={{
                id: "00000000-0000-4000-8000-0000000000d1",
                name: "Winter Sixes",
                seasonYear: 2026,
                status: "draft",
                startDate: null,
                endDate: null,
                logoUrl: null,
                teamCount: 2,
                fixtureCount: 0,
              }}
            />
            <TournamentListItem
              tournament={{
                id: "00000000-0000-4000-8000-0000000000d2",
                name: "Blue Bird High School Alumni Association Grand Football Championship",
                seasonYear: 2026,
                status: "live",
                startDate: "2026-12-20",
                endDate: "2026-12-21",
                logoUrl: null,
                teamCount: 8,
                fixtureCount: 15,
              }}
            />
          </div>
        </Sample>
        <Sample label="TournamentStepper · draft on Stages (Details to Teams done) · published tabs on Fixtures">
          <div className="flex flex-col gap-4">
            <TournamentStepper
              tournamentId="00000000-0000-4000-8000-0000000000d1"
              current="stages"
              mode="stepper"
              done={{ details: true, settings: true, teams: true }}
            />
            <TournamentStepper
              tournamentId="00000000-0000-4000-8000-0000000000d1"
              current="fixtures"
              mode="tabs"
            />
          </div>
        </Sample>
        <Sample label="ImageUpload · tournament logo (square) and banner (16:9)">
          <TournamentImageUploadSample />
        </Sample>
        <Sample label="StagesStep · a league stage with two groups, a knockout stage">
          <StagesStepSample />
        </Sample>
        <Sample label="FixturesStep · finished, scheduled and cancelled group fixtures; a semi-final feeding a TBD final">
          <FixturesStepSample />
        </Sample>
        <Sample label="PublishStep · a draft that isn't ready · a published tournament">
          <PublishStepSamples />
        </Sample>
      </Section>

      <Section title="Public match pages">
        <p className="text-text-muted">
          Step 3.6 (design.md 10.5, 11.1): tournaments, match pages and the home dashboard. Sample
          data: the links lead nowhere.
        </p>
        <Sample label="MatchCard · scheduled (with a context line), live, won on penalties, cancelled, TBD without a date">
          <MatchCardSamples />
        </Sample>
        <Sample label="LiveBadge · plain · with the minute">
          <LiveBadgeSamples />
        </Sample>
        <Sample label="Scoreboard · live, won on penalties, scheduled with a TBD side">
          <ScoreboardSamples />
        </Sample>
        <Sample label="MatchTimeline · goal with assist, yellow card, an own goal each way (shown for the team it counts for)">
          <MatchTimelineSample />
        </Sample>
        <Sample label="LineupList · starters, subs, event icons, a sub who didn't come on">
          <LineupListSample />
        </Sample>
        <Sample label="AwardRow · Man of the Match, Best Defender">
          <AwardRowSamples />
        </Sample>
        <Sample label="TabLinks · URL tabs (sticky on the real pages)">
          <TabLinksSample />
        </Sample>
        <Sample label="TournamentTile · live with dates, upcoming without">
          <TournamentTileSamples />
        </Sample>
      </Section>

      <Section title="Tables and leaderboards">
        <p className="text-text-muted">
          Step 4.3 (design.md 10.4, 11.1): the tournament Standings and Leaderboards tabs and home
          Top scorers. Sample data: the links lead nowhere.
        </p>
        <Sample label="StandingsTable · a shared 3rd place (level after head-to-head) with the tiebreaker line · a group before its first match (GF and GA from sm)">
          <StandingsTableSamples />
        </Sample>
        <Sample label="Bracket · four teams (winner path, won on penalties, live final) · eight teams with a third-place match (Winner of… slots, cancelled) · a final waiting for its teams">
          <BracketSamples />
        </Sample>
        <Sample label="LeaderboardList · podium tiles for the top 3 from lg, a shared 2nd, a long name, a player without a team">
          <LeaderboardListSamples />
        </Sample>
        <Sample label="Top scorers (home) · top 5, compact">
          <TopScorersSample />
        </Sample>
        <Sample label="Empty states · no stages · an empty category">
          <TablesEmptySamples />
        </Sample>
        <Sample label="Skeletons · StandingsTable · Bracket · LeaderboardList">
          <TablesSkeletonSamples />
        </Sample>
      </Section>

      <Section title="Match console">
        <p className="text-text-muted">
          Step 3.4 (appflow.md 8, design.md 10.7): the admin match console. Sample data: saving
          fails here.
        </p>
        <Sample label="ConsoleHeader · live with MatchClock, scheduled with a TBD side, finished on penalties · MatchClock adjusted +2">
          <ConsoleHeaderSamples />
        </Sample>
        <Sample label="JerseySheetInput · a saved sheet (subs after 4, the scorer can't be removed) · an empty sheet: type 1, 23, 1">
          <JerseySheetSamples />
        </Sample>
        <Sample label="EventPad · team colours (a very dark one gets the outline); tap a button to open the PlayerPicker">
          <EventPadSample />
        </Sample>
        <Sample label="EventTimeline · goal with assist, yellow card, own goal (tap to edit)">
          <EventTimelineSample />
        </Sample>
        <Sample label="SaveStatus · Saving… · Saved ✓ · Pending sync (count) · Failed — Retry · OfflineBar (step 3.5)">
          <SaveStatusSamples />
        </Sample>
        <Sample label="EventTimeline with queued writes · a goal waiting to save, a refused red card, a delete waiting to save (step 3.5)">
          <QueuedTimelineSample />
        </Sample>
        <Sample label="FullTimeChecklist · a level knockout match: needs penalties and both awards">
          <FullTimeSample />
        </Sample>
        <Sample label="FinishedSummary · won on penalties, winner going to the final">
          <FinishedSample />
        </Sample>
      </Section>

      <Section title="Skeletons">
        <Sample label="PageHeaderSkeleton">
          <div className="-mx-4 sm:-mx-6 lg:-mx-8">
            <PageHeaderSkeleton />
          </div>
        </Sample>
        <Sample label="ListSkeleton">
          <ListSkeleton rows={3} />
        </Sample>
        <Sample label="TileGridSkeleton">
          <TileGridSkeleton />
        </Sample>
      </Section>
    </div>
  );
}
