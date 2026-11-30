import { BadgeCheck } from "lucide-react";

import { cn } from "@/lib/utils";

// Small check for claimed profiles; "Unclaimed" muted text otherwise (design.md 10.2).
export function ClaimedBadge({ claimed, className }: { claimed: boolean; className?: string }) {
  if (claimed) {
    return (
      <span title="Claimed profile" className={cn("inline-flex text-primary", className)}>
        <BadgeCheck aria-hidden className="size-5" strokeWidth={1.75} />
        <span className="sr-only">Claimed profile</span>
      </span>
    );
  }
  return <span className={cn("text-[13px] text-text-subtle", className)}>Unclaimed</span>;
}
