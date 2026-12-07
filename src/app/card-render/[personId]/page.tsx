import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getPlayer } from "@/features/people/queries";
import { getCardNumbersFor } from "@/features/player-cards/card-data";
import { cardStatValues } from "@/features/player-cards/card-stats";
import { PlayerCard } from "@/features/player-cards/player-card";
import { getPlayerTeams } from "@/features/teams/queries";
import { cardTeamProps } from "@/lib/utilities/player-teams";

import { OG_CARD_WIDTH, OgLayout, STORY_CARD_WIDTH, StoryLayout } from "./story-layout";

// /card-render/[personId] (appflow.md 1; teckstack.md 7; step 4.5): the page the server
// screenshots for the story PNG (1080 × 1920) and, with ?format=og, the link preview
// (1200 × 630). Not linked anywhere and not indexed. Shows only what the public card shows, read
// as a visitor (RLS applies), with the static card: no motion. Unknown or deleted → 404.

export const metadata: Metadata = {
  title: "Card render · Legacy",
  robots: { index: false, follow: false },
};

export default async function CardRenderPage({
  params,
  searchParams,
}: PageProps<"/card-render/[personId]">) {
  const [{ personId }, { format }] = await Promise.all([params, searchParams]);
  const [player, teams, numbers] = await Promise.all([
    getPlayer(personId),
    getPlayerTeams(personId),
    getCardNumbersFor(personId),
  ]);
  if (!player) notFound();

  const og = format === "og";
  const card = (
    <PlayerCard
      name={player.fullName}
      {...cardTeamProps(teams.current)}
      position={player.position}
      rating={numbers.rating}
      batchYear={player.batchYear}
      photo={numbers.photo}
      stats={cardStatValues(player.position, numbers.career)}
      width={og ? OG_CARD_WIDTH : STORY_CARD_WIDTH}
    />
  );
  return og ? <OgLayout card={card} /> : <StoryLayout card={card} />;
}
