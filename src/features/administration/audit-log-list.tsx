"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useTransition } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { auditActionLabel, auditDetailLines, auditTarget } from "@/lib/utilities/audit-labels";
import { cn } from "@/lib/utils";

import type { AuditEntry, AuditFilters } from "./audit-queries";

// /admin/audit (appflow.md 13f, design.md 11.4; step 5.4): the filter row (Admin select; Match and
// Person chips with Clear) and the entries, newest first, with Older entries for the next page.
// Filters live in the URL; the select navigates (dimming the list while the next page loads).

const WHEN = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Dhaka",
});

export function auditHref(filters: Partial<AuditFilters>): string {
  const params = new URLSearchParams();
  if (filters.actor) params.set("actor", filters.actor);
  if (filters.match) params.set("match", filters.match);
  if (filters.person) params.set("person", filters.person);
  if (filters.before) params.set("before", String(filters.before));
  const query = params.toString();
  return query ? `/admin/audit?${query}` : "/admin/audit";
}

function Details({ label, value }: { label: string; value: unknown }) {
  const lines = auditDetailLines(value);
  if (lines.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium tracking-[0.04em] text-text-muted uppercase">
        {label}
      </span>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-mono text-xs">
        {lines.map((line) => (
          <div key={line.key} className="contents">
            <dt className="text-text-muted">{line.key}</dt>
            <dd className="min-w-0 break-all">{line.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function AuditEntryRow({ entry }: { entry: AuditEntry }) {
  const target = auditTarget(entry);
  const hasDetails =
    auditDetailLines(entry.before).length + auditDetailLines(entry.after).length > 0;
  return (
    <li className="flex flex-col gap-1.5 px-3 py-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-semibold">{auditActionLabel(entry)}</span>
        {target && (
          <Link href={target.href} className="text-[13px] font-medium text-primary hover:underline">
            {target.label}
          </Link>
        )}
      </div>
      <span className="text-[13px] text-text-muted">
        {entry.actorName ?? (entry.actor ? "Unknown account" : "System")} ·{" "}
        <time dateTime={entry.createdAt} className="tabular-nums">
          {WHEN.format(new Date(entry.createdAt))}
        </time>
      </span>
      {entry.reason && <p className="text-[15px] break-words">&ldquo;{entry.reason}&rdquo;</p>}
      {hasDetails && (
        <details className="group text-[13px]">
          <summary className="min-h-8 cursor-pointer text-text-muted select-none hover:text-text">
            Details
          </summary>
          <div className="mt-2 flex flex-col gap-3 rounded-md bg-muted/50 p-3">
            <Details label="Before" value={entry.before} />
            <Details label="After" value={entry.after} />
          </div>
        </details>
      )}
    </li>
  );
}

export function AuditLog({
  entries,
  filters,
  names,
  actors,
  hasMore,
}: {
  entries: AuditEntry[];
  filters: AuditFilters;
  names: { match: string | null; person: string | null };
  actors: { id: string; name: string }[];
  hasMore: boolean;
}) {
  const id = useId();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const go = (href: string) => startTransition(() => router.push(href));
  const filtered = Boolean(filters.actor || filters.match || filters.person);

  const chip = (label: string, clear: Partial<AuditFilters>) => (
    <button
      type="button"
      onClick={() => go(auditHref({ ...filters, ...clear, before: null }))}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 text-[13px] font-medium text-primary hover:bg-primary/15"
      aria-label={`Clear filter: ${label}`}
    >
      {label}
      <X aria-hidden className="size-3.5" strokeWidth={2} />
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-48 flex-col gap-1.5">
          <Label htmlFor={`${id}-actor`}>Admin</Label>
          <select
            id={`${id}-actor`}
            value={filters.actor ?? ""}
            onChange={(event) =>
              go(auditHref({ ...filters, actor: event.target.value || null, before: null }))
            }
            className="min-h-11 rounded-md border border-input bg-background px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <option value="">Anyone</option>
            {actors.map((actor) => (
              <option key={actor.id} value={actor.id}>
                {actor.name}
              </option>
            ))}
          </select>
        </div>
        {names.match && chip(`Match: ${names.match}`, { match: null })}
        {names.person && chip(`Person: ${names.person}`, { person: null })}
      </div>

      <div className={cn("flex flex-col gap-3", pending && "opacity-50 transition-opacity")}>
        {entries.length === 0 ? (
          filtered ? (
            <EmptyState
              message="Nothing in the log matches these filters."
              action={{ label: "Clear filters", href: "/admin/audit" }}
            />
          ) : (
            <EmptyState message="The log is empty. Admin actions show up here." />
          )
        ) : (
          <>
            <ul
              className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface"
              aria-label="Log entries"
            >
              {entries.map((entry) => (
                <AuditEntryRow key={entry.id} entry={entry} />
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              {filters.before && (
                <Button
                  variant="outline"
                  onClick={() => go(auditHref({ ...filters, before: null }))}
                >
                  Newest
                </Button>
              )}
              {hasMore && (
                <Button
                  variant="outline"
                  onClick={() => go(auditHref({ ...filters, before: entries.at(-1)!.id }))}
                >
                  Older entries
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
