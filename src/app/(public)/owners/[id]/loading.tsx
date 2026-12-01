import { Skeleton } from "@/components/ui/skeleton";

// Shown while an owner profile loads (design.md 11.5): avatar + name, then team sections.
export default function OwnerLoading() {
  return (
    <div
      role="status"
      aria-label="Loading"
      aria-busy="true"
      className="page-container flex flex-col gap-8 py-6 sm:py-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Skeleton className="size-24 shrink-0 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-56 max-w-full" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="flex flex-col gap-4 rounded-lg border border-border p-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-md" />
              <Skeleton className="h-5 w-40" />
            </div>
            <div className="flex gap-2">
              {Array.from({ length: 5 }, (_, j) => (
                <Skeleton key={j} className="size-10 rounded-full" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
