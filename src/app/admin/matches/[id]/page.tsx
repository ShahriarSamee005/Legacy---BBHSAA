import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MatchConsole } from "@/features/matches/match-console";
import { getConsoleMatch } from "@/features/matches/queries";

// /admin/matches/[id]: the match console (appflow.md 8; design.md 10.7, 11.4; step 3.4). Full
// screen with no app nav (it sits outside the admin (main) group); the admin check runs in
// src/app/admin/layout.tsx. No loading.tsx, so an unknown id is a real 404.

export async function generateMetadata({
  params,
}: PageProps<"/admin/matches/[id]">): Promise<Metadata> {
  const match = await getConsoleMatch((await params).id);
  if (!match) return { title: "Match not found · Legacy" };
  const teams = `${match.home?.shortName ?? "TBD"} v ${match.away?.shortName ?? "TBD"}`;
  return { title: `${teams} · Console · Legacy`, robots: { index: false, follow: false } };
}

export default async function MatchConsolePage({ params }: PageProps<"/admin/matches/[id]">) {
  const match = await getConsoleMatch((await params).id);
  if (!match) notFound();
  return <MatchConsole match={match} />;
}
