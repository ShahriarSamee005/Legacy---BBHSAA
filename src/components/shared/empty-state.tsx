import Link from "next/link";
import type { ReactNode } from "react";

import { BirdMark } from "@/components/brand/bird-mark";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Bird mark + one line + one action (design.md 10.4, 11.5).
type EmptyStateProps = {
  message: ReactNode;
  /** One clear action: a link (href) or a custom element such as a button. */
  action?: { label: string; href: string } | ReactNode;
  className?: string;
};

function isLinkAction(
  action: EmptyStateProps["action"],
): action is { label: string; href: string } {
  return typeof action === "object" && action !== null && "href" in action && "label" in action;
}

export function EmptyState({ message, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-4 rounded-lg border border-border bg-surface px-6 py-10 text-center",
        className,
      )}
    >
      <BirdMark size={48} decorative className="opacity-90" />
      <p className="max-w-sm text-text-muted">{message}</p>
      {isLinkAction(action) ? (
        <Button asChild>
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : (
        action
      )}
    </div>
  );
}
