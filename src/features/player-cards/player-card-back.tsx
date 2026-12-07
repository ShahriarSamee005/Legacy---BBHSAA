import { CirclePlay } from "lucide-react";
import type { CSSProperties } from "react";

import { Crest } from "@/components/brand/crest";

import { BatchMedal } from "./batch-medal";
import { BACK_STATS, type BackStatKey, type CardCareer, type CardStatKey } from "./card-stats";
import { fitName } from "./card-text-fit";
import { CardFrame, Sparkles, STAT_ICONS, TeamMark } from "./player-card";
import "./card.css";

// The back of the card (design.md 8.8 "Back of the card", 10.3; step 4.4). No mock exists, so it
// reuses the front's pieces: frame, body, gloss, sparkles, name and underline, plate (CAREER), the
// stats panel's rows for the P2 stats plus wins, previous teams as small logo rings, the batch
// medal and crest, with the member-since year between them.

export type BackTeam = {
  id: string;
  name: string;
  shortName: string | null;
  logoUrl: string | null;
  color: string | null;
};

/** What the back needs beyond the front's props. */
export type PlayerCardBackData = {
  /** null = no finished match yet: every stat shows 0 */
  career: CardCareer | null;
  /** most recently left first; only the first 5 show */
  previousTeams: BackTeam[];
  /** the year the profile was created */
  memberSince: number;
};

export type PlayerCardBackProps = PlayerCardBackData & {
  name: string;
  batchYear: number | null;
  width?: number;
  className?: string;
};

const BASE_WIDTH = 600;
const ZERO: CardCareer = {
  appearances: 0,
  starts: 0,
  goals: 0,
  assists: 0,
  cleanSheets: 0,
  saves: 0,
  motm: 0,
  bestDefender: 0,
  yellows: 0,
  reds: 0,
  wins: 0,
};

function BackIcon({ stat }: { stat: BackStatKey }) {
  if (stat === "STA") return <CirclePlay size={28} strokeWidth={1.9} />;
  if (stat === "YC" || stat === "RC") {
    return <span className={stat === "YC" ? "pc-card pc-card--yellow" : "pc-card pc-card--red"} />;
  }
  const Icon = STAT_ICONS[stat as CardStatKey];
  return <Icon size={28} />;
}

export function PlayerCardBack({
  name,
  batchYear,
  career,
  previousTeams,
  memberSince,
  width = 360,
  className,
}: PlayerCardBackProps) {
  const fittedName = fitName(name);
  const totals = career ?? ZERO;
  const teams = previousTeams.slice(0, 5);
  const left = BACK_STATS.slice(0, 6);
  const right = BACK_STATS.slice(6);

  return (
    <figure
      className={["player-card", "pc-back", className].filter(Boolean).join(" ")}
      style={{ "--card-scale": width / BASE_WIDTH } as CSSProperties}
      aria-label={`Back of ${name}'s card: career stats`}
    >
      <ul className="sr-only">
        {BACK_STATS.map((stat) => (
          <li key={stat.key}>
            {stat.name}: {stat.value(totals)}
          </li>
        ))}
        <li>
          Previous teams: {teams.length ? teams.map((team) => team.name).join(", ") : "none yet"}
        </li>
        <li>Member since {memberSince}</li>
      </ul>

      <div className="pc-stage" aria-hidden>
        <CardFrame />

        <div className="pc-nm pc-back-nm" style={{ fontSize: fittedName.size }}>
          {fittedName.text}
        </div>
        <div className="pc-ln pc-back-ln" />
        <div className="pc-tm pc-back-tm">
          <span>CAREER</span>
        </div>
        <div className="pc-tmline pc-back-tmline" />

        <div className="pc-sts pc-back-sts">
          <div className="pc-c">
            {left.map((stat) => (
              <div key={stat.key} className="pc-r">
                <BackIcon stat={stat.key} />
                <span className="pc-lb">{stat.key}</span>
                <span className="pc-v">{stat.value(totals)}</span>
              </div>
            ))}
          </div>
          <div className="pc-d" />
          <div className="pc-c">
            {right.map((stat) => (
              <div key={stat.key} className="pc-r">
                <BackIcon stat={stat.key} />
                <span className="pc-lb">{stat.key}</span>
                <span className="pc-v">{stat.value(totals)}</span>
              </div>
            ))}
            {/* six rows on both sides keep the rows the same height */}
            <div className="pc-r" />
          </div>
        </div>

        <div className="pc-back-label pc-back-teams-label">PREVIOUS TEAMS</div>
        {teams.length > 0 ? (
          <ul className="pc-back-teams">
            {teams.map((team) => (
              <li key={team.id} className="pc-ring">
                <div>
                  <div className="pc-ring-mark">
                    <TeamMark
                      teamName={team.name}
                      logoUrl={team.logoUrl}
                      shortName={team.shortName}
                      color={team.color}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="pc-back-none">None yet</div>
        )}

        <BatchMedal batchYear={batchYear} />
        <div className="pc-back-since">
          <span className="pc-back-label">MEMBER SINCE</span>
          <b>{memberSince}</b>
        </div>
        <Crest height={84} className="pc-cr" />

        <Sparkles />
      </div>
    </figure>
  );
}
