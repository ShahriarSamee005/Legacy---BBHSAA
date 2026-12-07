import Link from "next/link";

import { AwardIcon } from "@/components/brand/icons/football-icons";

import type { PlayerAward } from "./queries";

// Awards on the player profile (appflow.md 9, design.md 11.1; step 5.3): one row per
// end-of-tournament award of a completed tournament, newest season first, each linking to the
// tournament. The page leaves the section out when there are none.

/** "Alumni Cup 2026" already names its season; "Winter Sixes" gets "· 2026". */
function tournamentTitle(name: string, seasonYear: number) {
  return name.includes(String(seasonYear)) ? name : `${name} · ${seasonYear}`;
}

export function PlayerAwards({
  awards,
  headingLevel = 2,
}: {
  awards: PlayerAward[];
  /** 2 on the profile; 3 under another h2 (/dev/design) */
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section aria-labelledby="awards" className="flex flex-col gap-3">
      <Heading id="awards" className="text-lg font-semibold">
        Awards
      </Heading>
      <ul className="grid gap-2 sm:grid-cols-2">
        {awards.map((award) => (
          <li key={`${award.tournament.slug}:${award.award}`}>
            <Link
              href={`/tournaments/${award.tournament.slug}`}
              className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface px-4 py-2 transition-colors duration-[120ms] hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <AwardIcon aria-hidden className="size-6 shrink-0 text-primary" />
              <span className="flex min-w-0 flex-col">
                <span className="text-[15px] font-semibold">{award.label}</span>
                <span className="truncate text-[13px] text-text-muted">
                  {tournamentTitle(award.tournament.name, award.tournament.seasonYear)}
                </span>
                {award.note && <span className="text-[13px] text-text-muted">{award.note}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
