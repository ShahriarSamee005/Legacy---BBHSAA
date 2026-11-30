import Image from "next/image";
import type { ComponentType, CSSProperties } from "react";

import { BirdMark } from "@/components/brand/bird-mark";
import { Crest } from "@/components/brand/crest";
import {
  AwardIcon,
  BallIcon,
  BallPlusIcon,
  BootIcon,
  GloveIcon,
  ShieldIcon,
  ShirtIcon,
  StarIcon,
  TrophyIcon,
} from "@/components/brand/icons/football-icons";
import { cn } from "@/lib/utils";
import { readableTextOn } from "@/lib/utilities/color";
import { teamInitials } from "@/lib/utilities/team-initials";
import type { Position } from "@/lib/validations/profile";

import { BatchMedal } from "./batch-medal";
import { cropStyle, type CardCrop } from "./card-crop";
import { cardStats, type CardStat, type CardStatKey, type CardStatValues } from "./card-stats";
import { fitName, fitTeamName } from "./card-text-fit";
import "./card.css";

// The locked player card (design.md 8, 10.3), ported from docs/card-mock.html.
// Pure and presentational: no data fetching, no state. Same look in light and dark mode.

export type { CardCrop };

export type CardPhoto = {
  url: string;
  mode: "cutout" | "original";
  crop: CardCrop | null;
};

export type PlayerCardProps = {
  name: string;
  /** null = free agent */
  teamName: string | null;
  teamLogoUrl: string | null;
  teamShortName: string | null;
  /** `teams.primary_color`; only used for the no-logo shield. */
  teamColor: string | null;
  position: Position;
  /** null until 3 appearances: the card shows "NEW". */
  rating: number | null;
  batchYear: number | null;
  photo: CardPhoto | null;
  /** The six values in the order of design.md 8.6 for `position`; null = placeholder (zeros). */
  stats: CardStatValues | null;
  /** Rendered width in px (default 360). Height follows the 600 × 944 base. */
  width?: number;
  className?: string;
};

const BASE_WIDTH = 600;
/** Shield colour when the team has none (design.md 8.8; same as the teams.primary_color default). */
const DEFAULT_TEAM_COLOR = "#2460A8";

const STAT_ICONS: Record<CardStatKey, ComponentType<{ size?: number }>> = {
  APP: ShirtIcon,
  GLS: BallIcon,
  AST: BootIcon,
  "G+A": BallPlusIcon,
  CS: ShieldIcon,
  SAV: GloveIcon,
  MOM: StarIcon,
  BDF: AwardIcon,
  WIN: TrophyIcon,
};

// [left, top, scale] of the 7 sparkles, from the mock (design.md 8.2).
const SPARKLES: readonly (readonly [number, number, number])[] = [
  [14, 20, 1],
  [-22, 250, 0.7],
  [566, 52, 0.8],
  [572, 600, 0.75],
  [500, 900, 0.7],
  [-20, 840, 0.55],
  [300, -26, 0.45],
];

const SPARKLE_PATH =
  "M23 0 C24 18 28 22 46 23 C28 24 24 28 23 46 C22 28 18 24 0 23 C18 22 22 18 23 0Z";

export function PlayerCard({
  name,
  teamName,
  teamLogoUrl,
  teamShortName,
  teamColor,
  position,
  rating,
  batchYear,
  photo,
  stats,
  width = 360,
  className,
}: PlayerCardProps) {
  const fittedName = fitName(name);
  const fittedTeam = fitTeamName(teamName ?? "Free agent");
  const shown = cardStats(position, stats);
  const ratingText = rating === null ? "NEW" : String(rating);

  return (
    <figure
      className={cn("player-card", className)}
      style={{ "--card-scale": width / BASE_WIDTH } as CSSProperties}
      aria-label={`Player card: ${name}, ${position}, rating ${ratingText}`}
    >
      <ul className="sr-only">
        <li>Team: {teamName ?? "Free agent"}</li>
        <li>Batch: {batchYear ?? "none"}</li>
        {shown.map((stat) => (
          <li key={stat.key}>
            {stat.name}: {stat.value}
          </li>
        ))}
      </ul>

      <div className="pc-stage" aria-hidden>
        <div className="pc-layer pc-f0" />
        <div className="pc-layer pc-f1" />
        <div className="pc-layer pc-f2" />
        <div className="pc-layer pc-in">
          <CardPhotoLayer photo={photo} />
          <div className="pc-gloss" />
        </div>

        <div className="pc-logo">
          <div>
            <TeamMark
              teamName={teamName}
              logoUrl={teamLogoUrl}
              shortName={teamShortName}
              color={teamColor}
            />
          </div>
        </div>

        <div className="pc-nm" style={{ fontSize: fittedName.size }}>
          {fittedName.text}
        </div>
        <div className="pc-ln" />
        <div className="pc-tm">
          <span style={{ fontSize: fittedTeam.size }}>{fittedTeam.text}</span>
        </div>
        <div className="pc-tmline" />
        <div className="pc-rt">
          <b>{position}</b>
          <i className={rating === null ? "pc-new" : undefined}>{ratingText}</i>
        </div>

        <div className="pc-sts">
          <StatColumn stats={shown.slice(0, 3)} />
          <div className="pc-d" />
          <StatColumn stats={shown.slice(3)} />
        </div>

        <BatchMedal batchYear={batchYear} />
        <Crest height={84} className="pc-cr" />

        {SPARKLES.map(([left, top, scale]) => (
          <svg
            key={`${left}-${top}`}
            className="pc-gl"
            style={{ left, top, transform: `scale(${scale})` }}
            width="54"
            height="54"
            viewBox="0 0 46 46"
          >
            <path d={SPARKLE_PATH} fill="#fff" />
          </svg>
        ))}
      </div>
    </figure>
  );
}

function StatColumn({ stats }: { stats: CardStat[] }) {
  return (
    <div className="pc-c">
      {stats.map(({ key, value }) => {
        const Icon = STAT_ICONS[key];
        return (
          <div key={key} className="pc-r">
            <Icon size={28} />
            <span className="pc-lb">{key}</span>
            <span className="pc-v">{value}</span>
          </div>
        );
      })}
    </div>
  );
}

function CardPhotoLayer({ photo }: { photo: CardPhoto | null }) {
  if (!photo) {
    return (
      <div className="pc-ph pc-ph--cutout">
        <Silhouette />
      </div>
    );
  }
  // card_crop (design.md 8.5): cover + object-position + scale around the anchor; null = centred
  return (
    <div className={cn("pc-ph", photo.mode === "original" ? "pc-ph--original" : "pc-ph--cutout")}>
      <Image
        src={photo.url}
        alt=""
        fill
        sizes="600px"
        unoptimized
        draggable={false}
        style={cropStyle(photo.crop)}
      />
    </div>
  );
}

/**
 * No photo (design.md 8.8): a navy-700 head and shoulders in the head zone (8.5), in photo-box
 * coordinates (the box starts at card x 14, y 40): head centred on card x 300, crown at y ≈ 165,
 * ≈ 190 tall; shoulders run past the stats line (card y 626).
 */
function Silhouette() {
  return (
    <svg viewBox="0 0 572 650" preserveAspectRatio="none">
      <g fill="#1D2F63">
        <ellipse cx="286" cy="220" rx="74" ry="95" />
        <rect x="250" y="290" width="72" height="80" rx="24" />
        <path d="M52 650 Q62 450 196 408 L250 388 Q286 414 322 388 L376 408 Q510 450 520 650Z" />
      </g>
    </svg>
  );
}

function TeamMark({
  teamName,
  logoUrl,
  shortName,
  color,
}: {
  teamName: string | null;
  logoUrl: string | null;
  shortName: string | null;
  color: string | null;
}) {
  // Free agent: the bird mark (design.md 8.8).
  if (teamName === null) return <BirdMark size={60} decorative />;

  if (logoUrl) {
    return (
      <Image
        src={logoUrl}
        alt=""
        width={77}
        height={77}
        unoptimized
        draggable={false}
        className="pc-logo-img"
      />
    );
  }

  // No logo: short name on a shield in the team colour (the mock's shield).
  const fill = color ?? DEFAULT_TEAM_COLOR;
  // No short name: initials from the team name (design.md 8.8).
  const label = (shortName ?? teamInitials(teamName)).toUpperCase();
  return (
    <svg className="pc-shield" width="70" height="80" viewBox="0 0 74 84">
      <path
        d="M37 2 L70 12 L70 42 Q70 68 37 82 Q4 68 4 42 L4 12Z"
        fill={fill}
        stroke="#fff"
        strokeWidth="3"
      />
      <text
        x="37"
        y="52"
        textAnchor="middle"
        fontWeight="800"
        fontStyle="italic"
        fontSize={label.length > 3 ? 24 : 30}
        fill={readableTextOn(fill)}
      >
        {label}
      </text>
    </svg>
  );
}
