import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { completeTournament, saveTournamentAward } from "@/features/tournaments/completion-actions";
import { CompletionStep } from "@/features/tournaments/completion-step";
import { DetailsForm } from "@/features/tournaments/details-form";
import { FixturesStep } from "@/features/tournaments/fixtures-step";
import { PublishStep } from "@/features/tournaments/publish-step";
import { getBuilderTournament, getCompletionData } from "@/features/tournaments/queries";
import { SettingsForm } from "@/features/tournaments/settings-form";
import { StagesStep } from "@/features/tournaments/stages-step";
import { TeamsStep } from "@/features/tournaments/teams-step";
import { formatDateRange } from "@/features/tournaments/tournament-list-item";
import { TournamentStatusBadge } from "@/features/tournaments/tournament-status-badge";
import { StepFooter, TournamentStepper } from "@/features/tournaments/tournament-stepper";
import { BUILDER_STEPS, stepHref, type BuilderStep } from "@/lib/validations/tournament";

// /admin/tournaments/[id]: the builder (appflow.md 7; design.md 11.4; step 3.3). One page, the
// step in the URL. A draft walks through a numbered stepper; once published, the same sections
// are tabs (the last one is Status). No loading.tsx here, so an unknown id is a real 404 (the
// list's skeleton lives in the (list) route group for the same reason). On a live or completed
// tournament the Status tab holds the awards and Mark complete (step 5.3).

export async function generateMetadata({
  params,
}: PageProps<"/admin/tournaments/[id]">): Promise<Metadata> {
  const tournament = await getBuilderTournament((await params).id);
  return {
    title: tournament ? `${tournament.name} · Admin · Legacy` : "Tournament not found · Legacy",
    robots: { index: false, follow: false },
  };
}

function parseStep(value: string | string[] | undefined, fallback: BuilderStep): BuilderStep {
  return typeof value === "string" && (BUILDER_STEPS as readonly string[]).includes(value)
    ? (value as BuilderStep)
    : fallback;
}

const STAGE_PROBLEMS = [
  "Add at least one stage.",
  "Every league stage needs a group.",
  "Every group needs at least 2 teams.",
];

export default async function TournamentBuilderPage({
  params,
  searchParams,
}: PageProps<"/admin/tournaments/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const tournament = await getBuilderTournament(id);
  if (!tournament) notFound();

  const draft = tournament.status === "draft";
  const step = parseStep(query.step, draft ? "details" : "fixtures");
  const nextStep = BUILDER_STEPS[BUILDER_STEPS.indexOf(step) + 1];
  const nextHref = draft && nextStep ? stepHref(tournament.id, nextStep) : undefined;
  const dates = formatDateRange(tournament.startDate, tournament.endDate);
  const finishing =
    step === "publish" && (tournament.status === "live" || tournament.status === "completed");
  const completion = finishing ? await getCompletionData(tournament.id) : null;

  return (
    <>
      <PageHeader
        title={tournament.name}
        subtitle={[`Season ${tournament.seasonYear}`, dates].filter(Boolean).join(" · ")}
        actions={
          <TournamentStatusBadge status={tournament.status} className="h-8 px-3 text-[15px]" />
        }
      />
      <div className="page-container flex flex-col gap-6 pb-12">
        <Link
          href="/admin/tournaments"
          className="-mt-2 inline-flex min-h-11 w-fit items-center gap-1 text-[15px] font-medium text-text-muted hover:text-text focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ArrowLeft aria-hidden className="size-4" />
          All tournaments
        </Link>

        <TournamentStepper
          tournamentId={tournament.id}
          current={step}
          mode={draft ? "stepper" : "tabs"}
          done={{
            details: true,
            settings: true,
            teams: tournament.teams.length >= 2,
            stages:
              tournament.stages.length > 0 &&
              !tournament.publishProblems.some((problem) => STAGE_PROBLEMS.includes(problem)),
            fixtures: tournament.matches.length > 0,
          }}
        />

        <section aria-label="Current step" className="flex flex-col gap-6">
          {step === "details" && (
            <DetailsForm
              tournamentId={tournament.id}
              published={!draft}
              logoUrl={tournament.logoUrl}
              bannerUrl={tournament.bannerUrl}
              nextHref={nextHref}
              defaultValues={{
                name: tournament.name,
                seasonYear: String(tournament.seasonYear),
                slug: tournament.slug,
                startDate: tournament.startDate ?? "",
                endDate: tournament.endDate ?? "",
              }}
            />
          )}
          {step === "settings" && (
            <SettingsForm
              tournamentId={tournament.id}
              defaultValues={tournament.settings}
              locked={tournament.hasStartedMatch}
              nextHref={nextHref}
            />
          )}
          {step === "teams" && (
            <TeamsStep
              tournamentId={tournament.id}
              activeTeams={tournament.activeTeams}
              entered={tournament.teams}
            />
          )}
          {step === "stages" && (
            <StagesStep
              tournamentId={tournament.id}
              stages={tournament.stages}
              teams={tournament.teams}
              matches={tournament.matches}
            />
          )}
          {step === "fixtures" && (
            <FixturesStep
              tournamentId={tournament.id}
              stages={tournament.stages}
              teams={tournament.teams}
              matches={tournament.matches}
            />
          )}
          {completion && (tournament.status === "live" || tournament.status === "completed") && (
            <CompletionStep
              status={tournament.status}
              data={completion}
              actions={{
                saveAward: saveTournamentAward.bind(null, tournament.id),
                complete: completeTournament.bind(null, tournament.id),
              }}
            />
          )}
          {step === "publish" && !completion && (
            <PublishStep
              tournamentId={tournament.id}
              name={tournament.name}
              status={tournament.status}
              problems={tournament.publishProblems}
              hasStartedMatch={tournament.hasStartedMatch}
            />
          )}

          {draft && (step === "teams" || step === "stages" || step === "fixtures") && (
            <StepFooter tournamentId={tournament.id} current={step} />
          )}
        </section>
      </div>
    </>
  );
}
