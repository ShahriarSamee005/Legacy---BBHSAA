"use client";

import { ChevronRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { BatchTag } from "@/components/shared/batch-tag";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  REPORT_REASON_LABELS,
  REPORT_REASON_SHORT,
  REPORT_REASONS,
} from "@/lib/validations/moderation";

import { ModerationActions } from "./moderation-actions";
import type { ReportedProfile } from "./queries";

// /admin/reports (design.md 11.4, appflow.md 13b; step 5.1): one row per reported profile, the
// most recent report first; a row opens a drawer (right sheet from sm, bottom sheet below) with
// the profile, every open report on it and ModerationActions. A profile whose reports were all
// resolved drops out of the list after the refresh, which closes the drawer.

const WHEN = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Dhaka",
});

export function formatReportTime(iso: string) {
  return WHEN.format(new Date(iso));
}

const WIDE = "(min-width: 640px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useIsWide() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

function ReasonPills({ counts }: { counts: ReportedProfile["reasonCounts"] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {REPORT_REASONS.filter((reason) => counts[reason]).map((reason) => (
        <span
          key={reason}
          className={cn(
            "rounded-sm px-1.5 py-0.5 text-xs font-semibold",
            reason === "other" ? "bg-muted text-text-muted" : "bg-loss/15 text-loss",
          )}
        >
          {REPORT_REASON_SHORT[reason]}
          {counts[reason]! > 1 && ` ×${counts[reason]}`}
        </span>
      ))}
    </span>
  );
}

export function ReportRow({ profile, onOpen }: { profile: ReportedProfile; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open the reports on ${profile.fullName}`}
      className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
    >
      <PlayerAvatar name={profile.fullName} photoUrl={profile.photoUrl} size={40} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-semibold">{profile.fullName}</span>
          <BatchTag year={profile.batchYear} />
        </span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-text-muted">
          <ReasonPills counts={profile.reasonCounts} />
          <span>{profile.hasMatchHistory ? "Match history" : "No matches"}</span>
          <span aria-hidden>·</span>
          <span className="tabular-nums">{formatReportTime(profile.latestAt)}</span>
        </span>
        {profile.latestNote && (
          <span className="truncate text-[13px] text-text-muted italic">
            &ldquo;{profile.latestNote}&rdquo;
          </span>
        )}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-text-subtle" strokeWidth={1.75} />
    </button>
  );
}

export function ReportDetails({ profile }: { profile: ReportedProfile }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <PlayerAvatar name={profile.fullName} photoUrl={profile.photoUrl} size={56} />
        <div className="flex min-w-0 flex-col gap-1 text-[15px]">
          <div className="flex flex-wrap items-center gap-2">
            <BatchTag year={profile.batchYear} />
            {profile.account?.isAdmin && (
              <span className="rounded-sm bg-primary/15 px-2 py-0.5 text-[13px] font-medium text-primary">
                Admin
              </span>
            )}
          </div>
          <span className="break-words text-text-muted">
            {profile.account ? `Claimed by ${profile.account.email ?? "an account"}` : "Unclaimed"}
          </span>
          <span className="text-text-muted">
            {profile.hasMatchHistory ? "Has match history" : "No match history"}
          </span>
          <Link
            href={`/players/${profile.personId}`}
            target="_blank"
            className="inline-flex min-h-11 items-center gap-1 self-start font-medium text-primary hover:underline"
          >
            Public profile
            <ExternalLink aria-hidden className="size-4" strokeWidth={1.75} />
            <span className="sr-only">(opens in a new tab)</span>
          </Link>
        </div>
      </div>

      <section aria-labelledby={`reports-${profile.personId}`} className="flex flex-col gap-2">
        <h3 id={`reports-${profile.personId}`} className="font-semibold">
          {profile.reports.length === 1
            ? "1 open report"
            : `${profile.reports.length} open reports`}
        </h3>
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {profile.reports.map((report) => (
            <li key={report.id} className="flex flex-col gap-1 px-3 py-2 text-[15px]">
              <span className="font-medium">{REPORT_REASON_LABELS[report.reason]}</span>
              {report.note && (
                <p className="break-words whitespace-pre-line text-text-muted">{report.note}</p>
              )}
              <span className="text-[13px] break-words text-text-subtle">
                {[report.reporter.name, report.reporter.email, formatReportTime(report.createdAt)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Actions" className="flex flex-col gap-2">
        <ModerationActions
          layout="buttons"
          person={{
            id: profile.personId,
            fullName: profile.fullName,
            hasPhoto: profile.hasPhoto,
            claimedBy: profile.account ? { email: profile.account.email } : null,
            hasMatchHistory: profile.hasMatchHistory,
            isAdmin: profile.account?.isAdmin ?? false,
            openReports: {
              total: profile.reports.length,
              photo: profile.reasonCounts.inappropriate_photo ?? 0,
            },
          }}
        />
      </section>
    </div>
  );
}

export function ReportQueue({ profiles }: { profiles: ReportedProfile[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const isWide = useIsWide();
  const selected = profiles.find((profile) => profile.personId === openId) ?? null;

  return (
    <>
      <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
        {profiles.map((profile) => (
          <li key={profile.personId}>
            <ReportRow profile={profile} onOpen={() => setOpenId(profile.personId)} />
          </li>
        ))}
      </ul>

      <Sheet open={selected !== null} onOpenChange={(open) => !open && setOpenId(null)}>
        <SheetContent
          side={isWide ? "right" : "bottom"}
          className={cn(
            "overflow-y-auto",
            isWide ? "w-full sm:max-w-md" : "max-h-[90dvh] rounded-t-xl",
          )}
        >
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle className="font-display text-xl font-bold break-words">
                  {selected.fullName}
                </SheetTitle>
                <SheetDescription>Open reports and what you can do.</SheetDescription>
              </SheetHeader>
              <div className="px-4 pb-6">
                <ReportDetails profile={selected} />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
