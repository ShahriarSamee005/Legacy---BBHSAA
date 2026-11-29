import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// Loading placeholders shaped like the content, never spinners for lists (design.md 11.5).
// Each set is announced once to screen readers as "Loading".

function Loading({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-label="Loading" aria-busy="true" className={className}>
      {children}
    </div>
  );
}

/** A list of rows: avatar + name + meta (players, squads, results). */
export function ListSkeleton({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <Loading className={cn("divide-y divide-border rounded-lg border border-border", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-5 w-8" />
        </div>
      ))}
    </Loading>
  );
}

/** A page title + subtitle, matching <PageHeader>. */
export function PageHeaderSkeleton({ className }: { className?: string }) {
  return (
    <Loading className={cn("page-container flex flex-col gap-3 pt-6 pb-4 sm:pt-8", className)}>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-64 max-w-full" />
    </Loading>
  );
}

/** A grid of tiles (teams, tournaments, stat tiles): 2 columns on mobile, 4 on desktop. */
export function TileGridSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <Loading className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-lg border border-border p-4">
          <Skeleton className="size-10 rounded-md" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </Loading>
  );
}
