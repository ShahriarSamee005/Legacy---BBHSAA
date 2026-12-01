import Image from "next/image";

import { needsOutlineOnNavy, readableTextOn } from "@/lib/utilities/color";
import { teamInitials } from "@/lib/utilities/team-initials";
import { cn } from "@/lib/utils";
import { DEFAULT_TEAM_COLOR } from "@/lib/validations/team";

// Team logo, or the short name on a shield in the team colour (design.md 10.2, 8.8).
// The shield is the card's shield (player-card.tsx) in small sizes; its white outline keeps it
// visible on navy, and a dark colour also gets the 3.4 outline when drawn as a shape.
export const TEAM_BADGE_SIZES = [20, 28, 40, 64] as const;
export type TeamBadgeSize = (typeof TEAM_BADGE_SIZES)[number];

type TeamBadgeProps = {
  name: string;
  /** 3–4 letters; initials from the name are the safety net (design.md 8.8). */
  shortName?: string | null;
  /** Public logo URL, or null for the shield. */
  logoUrl?: string | null;
  /** teams.primary_color; null → the default royal-500. */
  color?: string | null;
  size?: TeamBadgeSize;
  className?: string;
};

export function TeamBadge({
  name,
  shortName,
  logoUrl,
  color,
  size = 40,
  className,
}: TeamBadgeProps) {
  if (logoUrl) {
    return (
      <Image
        src={logoUrl}
        alt={name}
        width={size}
        height={size}
        unoptimized
        className={cn("shrink-0 rounded-sm object-contain", className)}
        style={{ width: size, height: size }}
      />
    );
  }

  const fill = color ?? DEFAULT_TEAM_COLOR;
  const label = (shortName || teamInitials(name)).toUpperCase();
  // The mock's white 3 px outline (design.md 8.8) already keeps a dark shield visible on navy, so
  // the 3.4 outline rule is met by the stroke itself; it's scaled down a little for tiny badges.
  return (
    <svg
      role="img"
      aria-label={name}
      data-outline={needsOutlineOnNavy(fill) || undefined}
      className={cn("shrink-0", className)}
      width={size}
      height={size}
      viewBox="-5 0 84 84"
    >
      <path
        d="M37 2 L70 12 L70 42 Q70 68 37 82 Q4 68 4 42 L4 12Z"
        fill={fill}
        stroke="#fff"
        strokeWidth={size < 40 ? 1.5 : 2.5}
        vectorEffect="non-scaling-stroke"
      />
      <text
        x="37"
        y="53"
        textAnchor="middle"
        fontFamily="var(--font-barlow-condensed), 'Barlow Condensed', system-ui, sans-serif"
        fontWeight="800"
        fontStyle="italic"
        fontSize={label.length > 3 ? 26 : 32}
        fill={readableTextOn(fill)}
      >
        {label}
      </text>
    </svg>
  );
}
