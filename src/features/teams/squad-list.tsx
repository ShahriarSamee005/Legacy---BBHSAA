import { Crown } from "lucide-react";
import Link from "next/link";

import { BatchTag } from "@/components/shared/batch-tag";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { PositionChip, POSITION_NAMES } from "@/components/shared/position-chip";
import { avatarUrl } from "@/features/people/queries";
import { savedCardPhoto } from "@/features/player-cards/card-crop";
import { cardStatValues } from "@/features/player-cards/card-stats";
import { PlayerCard } from "@/features/player-cards/player-card";
import type { SquadMember } from "@/features/teams/queries";
import { groupSquad } from "@/lib/utilities/squad";
import { cn } from "@/lib/utils";
import type { Position } from "@/lib/validations/profile";

// A team's current squad (appflow.md 10, design.md 11.1): grouped GK / DEF / MID / FWD.
// Phone: rows with jersey number, photo, name, position, batch. Desktop (lg): a grid of 120 px
// mini cards (design.md 8.9) with the real rating and stats (step 4.4); static, no motion.

const GROUP_TITLES: Record<Position, string> = {
  GK: "Goalkeepers",
  DEF: "Defenders",
  MID: "Midfielders",
  FWD: "Forwards",
};

export type SquadTeam = {
  name: string;
  shortName: string;
  logoUrl: string | null;
  color: string;
};

type SquadListProps = {
  team: SquadTeam;
  members: SquadMember[];
  captainId: string | null;
  className?: string;
};

export function SquadList({ team, members, captainId, className }: SquadListProps) {
  const groups = groupSquad(members);
  return (
    <div className={cn("flex flex-col gap-6", className)}>
      {groups.map((group) => (
        <section key={group.position} aria-label={GROUP_TITLES[group.position]}>
          <h3 className="mb-2 font-display text-[15px] font-bold tracking-[0.04em] text-text-muted uppercase">
            {GROUP_TITLES[group.position]}{" "}
            <span className="font-normal">({group.members.length})</span>
          </h3>

          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface lg:hidden">
            {group.members.map((member) => (
              <li key={member.personId}>
                <SquadRow member={member} isCaptain={member.personId === captainId} />
              </li>
            ))}
          </ul>

          <ul className="hidden flex-wrap gap-4 lg:flex">
            {group.members.map((member) => (
              <li key={member.personId}>
                <SquadMiniCard
                  member={member}
                  team={team}
                  isCaptain={member.personId === captainId}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CaptainMark() {
  return (
    <span title="Captain" className="inline-flex shrink-0 items-center text-amber-500">
      <Crown aria-hidden className="size-4" strokeWidth={2} />
      <span className="sr-only">(Captain)</span>
    </span>
  );
}

function SquadRow({ member, isCaptain }: { member: SquadMember; isCaptain: boolean }) {
  return (
    <Link
      href={`/players/${member.personId}`}
      className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-[120ms] hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
    >
      <span
        className="w-7 shrink-0 text-center font-display text-xl leading-none font-bold tabular-nums"
        aria-label={member.jerseyNumber === null ? "No number" : `Number ${member.jerseyNumber}`}
      >
        {member.jerseyNumber ?? <span className="text-text-muted">–</span>}
      </span>
      <PlayerAvatar name={member.fullName} photoUrl={avatarUrl(member.photoPath)} size={40} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-semibold">{member.fullName}</span>
          {isCaptain && <CaptainMark />}
        </span>
        <span className="truncate text-[13px] text-text-muted">
          {[member.nickname ? `"${member.nickname}"` : null, member.claimed ? null : "Unclaimed"]
            .filter(Boolean)
            .join(" · ") || POSITION_NAMES[member.position]}
          {/* Below 380 px the batch tag is hidden, so the batch goes on this line (appflow.md 10) */}
          {member.batchYear !== null && (
            <span className="min-[380px]:hidden" aria-hidden>
              {` · B'${String(member.batchYear).slice(-2)}`}
            </span>
          )}
        </span>
      </span>
      <BatchTag year={member.batchYear} className="hidden min-[380px]:inline-flex" />
      <PositionChip position={member.position} />
    </Link>
  );
}

function SquadMiniCard({
  member,
  team,
  isCaptain,
}: {
  member: SquadMember;
  team: SquadTeam;
  isCaptain: boolean;
}) {
  const photo = savedCardPhoto({
    originalUrl: avatarUrl(member.photoPath),
    cutoutUrl: avatarUrl(member.cardCutoutPath),
    mode: member.cardPhotoMode,
    crop: member.cardCrop,
  });
  return (
    <Link
      href={`/players/${member.personId}`}
      className="flex w-[120px] flex-col items-center gap-2 rounded-md transition-transform duration-[120ms] hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <PlayerCard
        width={120}
        name={member.fullName}
        teamName={team.name}
        teamLogoUrl={team.logoUrl}
        teamShortName={team.shortName}
        teamColor={team.color}
        position={member.position}
        rating={member.rating ?? null}
        batchYear={member.batchYear}
        photo={photo}
        stats={cardStatValues(member.position, member.career ?? null)}
      />
      <span className="flex w-full items-center justify-center gap-1 text-[13px]">
        {member.jerseyNumber !== null && (
          <span className="font-display font-bold tabular-nums">#{member.jerseyNumber}</span>
        )}
        <span className="truncate text-text-muted">{member.fullName}</span>
        {isCaptain && <CaptainMark />}
      </span>
    </Link>
  );
}
