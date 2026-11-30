import { Ban, ChevronRight, Users } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { getAdminCounts } from "@/features/administration/queries";

// Admin home (design.md 11.4). Phase 1: People and Blocked emails. The queue tiles (pending
// teams, claims, open reports, today's matches) arrive with their steps (2.3, 2.6, 5.1, 3.x).
export default async function AdminHomePage() {
  const counts = await getAdminCounts();
  const tiles = [
    { href: "/admin/people", label: "People", count: counts.people, icon: Users },
    { href: "/admin/blocked", label: "Blocked emails", count: counts.blocked, icon: Ban },
  ];

  return (
    <>
      <PageHeader title="Admin" subtitle="Moderate profiles and manage blocked emails." />
      <div className="page-container grid gap-3 pb-12 sm:grid-cols-2">
        {tiles.map(({ href, label, count, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex min-h-20 items-center gap-4 rounded-lg border border-border bg-surface p-4 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Icon aria-hidden className="size-6 text-primary" strokeWidth={1.75} />
            <span className="flex flex-1 flex-col">
              <span className="font-display text-2xl leading-6 font-bold tabular-nums">
                {count}
              </span>
              <span className="text-text-muted">{label}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 text-text-subtle" strokeWidth={1.75} />
          </Link>
        ))}
      </div>
    </>
  );
}
