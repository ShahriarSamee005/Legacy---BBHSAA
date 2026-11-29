import { cn } from "@/lib/utils";

// Working-name wordmark (design.md 2): display font, uppercase, letter-spacing 0.04em.
// Replace when the final app name is chosen (prd.md 10).
export const APP_NAME = "BBHSAAFT";

const sizes = {
  sm: "text-xl leading-none",
  md: "text-2xl leading-none",
  lg: "text-[40px] leading-[44px] sm:text-5xl sm:leading-[52px]",
} as const;

type WordmarkProps = {
  size?: keyof typeof sizes;
  className?: string;
};

export function Wordmark({ size = "md", className }: WordmarkProps) {
  return (
    <span
      className={cn("font-display font-bold tracking-[0.04em] uppercase", sizes[size], className)}
    >
      {APP_NAME}
    </span>
  );
}
