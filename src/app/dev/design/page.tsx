import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { BirdMark } from "@/components/brand/bird-mark";
import { Crest } from "@/components/brand/crest";
import { StripePattern } from "@/components/brand/stripe-pattern";
import { Wordmark } from "@/components/brand/wordmark";
import { AccountMenu } from "@/components/layout/account-menu";
import { BottomNav } from "@/components/layout/bottom-nav";
import { PageHeader } from "@/components/layout/page-header";
import { TopNav } from "@/components/layout/top-nav";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton, PageHeaderSkeleton, TileGridSkeleton } from "@/components/shared/skeletons";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { BLOCK_REASONS } from "@/features/authentication/account-status";
import { SignInButtons } from "@/features/authentication/sign-in-buttons";
import { BlockedScreen } from "@/features/moderation/blocked-screen";

// Component gallery (design.md 13.3, plan.md DoD: every new component goes here).
// Development only: 404 in production. CI sets ENABLE_DEV_DESIGN=1 so e2e can check it.
export const metadata: Metadata = {
  title: "Design system · Legacy",
  robots: { index: false, follow: false },
};

const SAMPLE_ACCOUNT = { displayName: "Rahim Chowdhury", email: "rahim@example.com" };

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
        <Sample label="AccountMenu">
          <div>
            <AccountMenu account={SAMPLE_ACCOUNT} />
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
