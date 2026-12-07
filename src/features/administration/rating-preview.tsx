import { PlayerCard } from "@/features/player-cards/player-card";
import { ratePlayer, type RatingWeights } from "@/features/statistics/rating";
import { cn } from "@/lib/utils";

import type { PreviewPlayer } from "./settings-queries";

// The rating settings' live preview (design.md 11.4; step 4.6): three real players as 200 px
// static cards. Each rating is worked out here from his match lines with the weights being edited
// (rating.ts, the app's copy of the database formula), with the stored rating as "was …".

export function RatingPreview({
  players,
  weights,
  className,
}: {
  players: readonly PreviewPlayer[];
  weights: RatingWeights;
  className?: string;
}) {
  return (
    <ul className={cn("flex flex-wrap justify-center gap-4", className)}>
      {players.map((player) => {
        const { rating } = ratePlayer(player.lines, weights);
        const before = player.currentRating === null ? "NEW" : String(player.currentRating);
        const after = rating === null ? "NEW" : String(rating);
        return (
          <li key={player.personId} className="flex w-[200px] flex-col items-center gap-2">
            <PlayerCard
              name={player.name}
              teamName={player.teamName}
              teamLogoUrl={player.teamLogoUrl}
              teamShortName={player.teamShortName}
              teamColor={player.teamColor}
              position={player.position}
              rating={rating}
              batchYear={player.batchYear}
              photo={player.photo}
              stats={player.stats}
              width={200}
            />
            <p className="text-center text-[13px] text-text-muted">
              <span className="font-semibold text-text">{after}</span>
              {after !== before ? <> · was {before}</> : <> · unchanged</>}
              <span className="block">{player.lines.length} apps</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
