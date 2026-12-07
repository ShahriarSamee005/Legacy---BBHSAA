import { cn } from "@/lib/utils";
import type { TournamentStatus } from "@/lib/validations/tournament";

// Tournament status pill (step 3.3; colours from design.md 3.3): Draft is muted, Upcoming uses the
// primary colour, Live the --live red with the pulsing dot (design.md 7, item 5), Completed is
// quiet. Used in the admin list and the builder header.

const LABELS: Record<TournamentStatus, string> = {
  draft: "Draft",
  upcoming: "Upcoming",
  live: "Live",
  completed: "Completed",
};

const STYLES: Record<TournamentStatus, string> = {
  draft: "border-border text-text-muted",
  upcoming: "border-primary/40 bg-primary/10 text-primary",
  live: "border-live/40 bg-live/10 text-live",
  completed: "border-border bg-surface-raised text-text",
};

export function TournamentStatusBadge({
  status,
  className,
}: {
  status: TournamentStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-semibold",
        STYLES[status],
        className,
      )}
    >
      {status === "live" && (
        <span
          aria-hidden
          className="size-1.5 rounded-full bg-live motion-safe:animate-[pulse_1.6s_ease-in-out_infinite]"
        />
      )}
      {LABELS[status]}
    </span>
  );
}
