import { cn } from "@/lib/utils";

// The player card's diagonal stripes at 50% strength (design.md 8.3, 10.1), for hero headers.
// Fills its nearest positioned parent; put it first inside a `relative overflow-hidden` box.
export function StripePattern({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 bg-stripes", className)} />
  );
}
