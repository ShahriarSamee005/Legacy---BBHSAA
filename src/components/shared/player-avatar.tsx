import Image from "next/image";

import { cn } from "@/lib/utils";

// Circle avatar (design.md 10.2, 6): the original photo cropped square, or initials on navy-700.
const SIZES = {
  24: "text-[10px]",
  32: "text-xs",
  40: "text-[13px]",
  56: "text-lg",
  96: "text-3xl",
} as const;
type AvatarSize = keyof typeof SIZES;

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0]![0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]![0] ?? "") : (words[0]![1] ?? "");
  return `${first}${last}`.toUpperCase();
}

type PlayerAvatarProps = {
  name: string;
  /** Public photo URL, or null for initials. */
  photoUrl?: string | null;
  size?: AvatarSize;
  /** Optional jersey number badge (squads, team sheets). */
  jerseyNumber?: number | null;
  className?: string;
};

export function PlayerAvatar({
  name,
  photoUrl,
  size = 40,
  jerseyNumber,
  className,
}: PlayerAvatarProps) {
  return (
    <span
      className={cn("relative inline-flex shrink-0", className)}
      style={{ width: size, height: size }}
    >
      {photoUrl ? (
        <Image
          src={photoUrl}
          alt={name}
          width={size}
          height={size}
          unoptimized
          className="size-full rounded-full bg-navy-700 object-cover"
        />
      ) : (
        // An image named by the person; the initials inside are hidden from screen readers (they
        // read the name instead), and an img role isn't named from its content, so the visible
        // "RC" doesn't have to appear in the name (step 5.5; WCAG 2.5.3 covers controls, not images)
        <span
          role="img"
          aria-label={name}
          className={cn(
            "flex size-full items-center justify-center rounded-full bg-navy-700 font-semibold text-white",
            SIZES[size],
          )}
        >
          <span aria-hidden>{initialsOf(name)}</span>
        </span>
      )}
      {jerseyNumber != null && (
        <span className="absolute -right-1 -bottom-1 flex min-w-5 items-center justify-center rounded-full border-2 border-background bg-primary px-1 font-display text-[11px] leading-4 font-bold text-primary-foreground tabular-nums">
          {jerseyNumber}
        </span>
      )}
    </span>
  );
}
