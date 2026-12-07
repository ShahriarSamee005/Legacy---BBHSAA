import Link from "next/link";

import { AwardIcon, StarIcon } from "@/components/brand/icons/football-icons";

// AwardRow (design.md 10.5; step 3.6): Man of the Match or Best Defender of the Match and the
// player, linking to the profile. The icons are the card's MOM star and BDF award (no laurel
// asset exists yet; design.md 14 lists the football icons still to come).

export function AwardRow({
  type,
  personId,
  name,
  teamShortName,
}: {
  type: "motm" | "best_defender";
  personId: string;
  name: string;
  teamShortName?: string | null;
}) {
  const Icon = type === "motm" ? StarIcon : AwardIcon;
  return (
    <div className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface px-4 py-2">
      <Icon aria-hidden className="size-6 shrink-0 text-primary" />
      <div className="flex min-w-0 flex-col">
        <span className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
          {type === "motm" ? "Man of the Match" : "Best Defender of the Match"}
        </span>
        <Link
          href={`/players/${personId}`}
          className="truncate text-[15px] font-semibold hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {name}
          {teamShortName && <span className="font-normal text-text-muted"> · {teamShortName}</span>}
        </Link>
      </div>
    </div>
  );
}
