"use client";

import { useState } from "react";

import { ImageUpload, type TeamImage } from "@/features/teams/image-upload";
import { FixturesStep } from "@/features/tournaments/fixtures-step";
import { PublishStep } from "@/features/tournaments/publish-step";
import type { BuilderMatch, BuilderStage, BuilderTeam } from "@/features/tournaments/queries";
import { StagesStep } from "@/features/tournaments/stages-step";

// Tournament builder samples for /dev/design (step 3.3). Sample data only: saving does nothing
// useful here (you aren't acting as an admin on a real tournament).

const ID = "00000000-0000-4000-8000-0000000000d1";

export const SAMPLE_TEAMS: BuilderTeam[] = [
  {
    id: "00000000-0000-4000-8000-0000000000c1",
    name: "Blue Birds United",
    shortName: "BBU",
    logoUrl: null,
    color: "#2460A8",
  },
  {
    id: "00000000-0000-4000-8000-0000000000c2",
    name: "Night Owls FC",
    shortName: "NOFC",
    logoUrl: null,
    color: "#0B1020",
  },
  {
    id: "00000000-0000-4000-8000-0000000000c3",
    name: "Lemon Lions",
    shortName: "LEM",
    logoUrl: null,
    color: "#FFF4B0",
  },
  {
    id: "00000000-0000-4000-8000-0000000000c4",
    name: "Old Boys FC",
    shortName: "OBFC",
    logoUrl: null,
    color: "#C2410C",
  },
];
const [bbu, owls, lions, oldBoys] = SAMPLE_TEAMS;

const STAGES: BuilderStage[] = [
  {
    id: "00000000-0000-4000-8000-0000000000e1",
    name: "Group stage",
    type: "league",
    orderNo: 1,
    groups: [
      { id: "00000000-0000-4000-8000-0000000000f1", name: "Group A", teamIds: [bbu.id, owls.id] },
      { id: "00000000-0000-4000-8000-0000000000f2", name: "Group B", teamIds: [lions.id] },
    ],
  },
  {
    id: "00000000-0000-4000-8000-0000000000e2",
    name: "Knockouts",
    type: "knockout",
    orderNo: 2,
    groups: [],
  },
];

const base = {
  roundNo: null,
  venue: "School ground",
  homeScore: 0,
  awayScore: 0,
  nextMatchId: null,
  nextMatchSide: null,
} satisfies Partial<BuilderMatch>;

const MATCHES: BuilderMatch[] = [
  {
    ...base,
    id: "00000000-0000-4000-8000-00000000aa01",
    stageId: STAGES[0].id,
    groupId: STAGES[0].groups[0].id,
    roundLabel: "Matchday 1",
    matchNo: 1,
    homeTeamId: bbu.id,
    awayTeamId: owls.id,
    kickoffAt: "2026-12-20T03:00:00Z",
    status: "finished",
    homeScore: 2,
    awayScore: 1,
  },
  {
    ...base,
    id: "00000000-0000-4000-8000-00000000aa02",
    stageId: STAGES[0].id,
    groupId: STAGES[0].groups[0].id,
    roundLabel: "Matchday 2",
    matchNo: 2,
    homeTeamId: owls.id,
    awayTeamId: bbu.id,
    kickoffAt: "2026-12-20T05:00:00Z",
    status: "scheduled",
  },
  {
    ...base,
    id: "00000000-0000-4000-8000-00000000aa03",
    stageId: STAGES[0].id,
    groupId: STAGES[0].groups[0].id,
    roundLabel: "Matchday 3",
    matchNo: 3,
    homeTeamId: bbu.id,
    awayTeamId: owls.id,
    kickoffAt: null,
    venue: null,
    status: "cancelled",
  },
  {
    ...base,
    id: "00000000-0000-4000-8000-00000000aa05",
    stageId: STAGES[1].id,
    groupId: null,
    roundLabel: "Final",
    roundNo: 2,
    matchNo: 5,
    homeTeamId: null,
    awayTeamId: null,
    kickoffAt: "2026-12-21T04:00:00Z",
    status: "scheduled",
  },
  {
    ...base,
    id: "00000000-0000-4000-8000-00000000aa04",
    stageId: STAGES[1].id,
    groupId: null,
    roundLabel: "Semi-final 1",
    roundNo: 1,
    matchNo: 4,
    homeTeamId: lions.id,
    awayTeamId: null,
    kickoffAt: "2026-12-21T02:00:00Z",
    status: "scheduled",
    nextMatchId: "00000000-0000-4000-8000-00000000aa05",
    nextMatchSide: "home",
  },
];

export function TournamentImageUploadSample() {
  const [logo, setLogo] = useState<TeamImage | null>(null);
  const [banner, setBanner] = useState<TeamImage | null>(null);
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <ImageUpload
        kind="tournamentLogo"
        label="Logo"
        hint="Square, 512 px"
        value={logo}
        onChange={setLogo}
      />
      <ImageUpload
        kind="banner"
        label="Banner"
        hint="16:9, 1600 × 900"
        value={banner}
        onChange={setBanner}
      />
    </div>
  );
}

export function StagesStepSample() {
  return (
    <StagesStep
      tournamentId={ID}
      stages={STAGES}
      teams={[bbu, owls, lions, oldBoys]}
      matches={MATCHES}
    />
  );
}

export function FixturesStepSample() {
  return <FixturesStep tournamentId={ID} stages={STAGES} teams={SAMPLE_TEAMS} matches={MATCHES} />;
}

export function PublishStepSamples() {
  return (
    <div className="flex flex-col gap-8">
      <PublishStep
        tournamentId={ID}
        name="Alumni Cup 2026"
        status="draft"
        problems={["Every group needs at least 2 teams.", "Add at least one fixture."]}
        hasStartedMatch={false}
      />
      <PublishStep
        tournamentId={ID}
        name="Alumni Cup 2026"
        status="upcoming"
        problems={[]}
        hasStartedMatch={false}
      />
    </div>
  );
}
