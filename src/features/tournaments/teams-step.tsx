"use client";

import { Check, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { TeamBadge } from "@/components/shared/team-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { setTournamentTeams } from "./actions";
import type { BuilderTeam } from "./queries";

// Teams step (appflow.md 7 step 3; prd.md R2, 6.1.5; step 3.3): tick the active teams that play.
// Pending teams never show up. A team in a group or with a fixture can't be taken out (the
// database refuses it and says why).

type TeamsStepProps = {
  tournamentId: string;
  activeTeams: BuilderTeam[];
  entered: BuilderTeam[];
};

export function TeamsStep({ tournamentId, activeTeams, entered }: TeamsStepProps) {
  const router = useRouter();
  const savedIds = useMemo(() => new Set(entered.map((team) => team.id)), [entered]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(savedIds));
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  // entered teams that are no longer active (archived later) still show, so they can be removed
  const teams = useMemo(() => {
    const byId = new Map(activeTeams.map((team) => [team.id, team]));
    for (const team of entered) if (!byId.has(team.id)) byId.set(team.id, team);
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [activeTeams, entered]);
  const term = search.trim().toLowerCase();
  const shown = term
    ? teams.filter(
        (team) =>
          team.name.toLowerCase().includes(term) || team.shortName.toLowerCase().includes(term),
      )
    : teams;

  const changed = selected.size !== savedIds.size || [...selected].some((id) => !savedIds.has(id));

  function toggle(id: string) {
    setSaved(false);
    setError(null);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await setTournamentTeams(tournamentId, [...selected]);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong. Please try again.");
        router.refresh();
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  if (teams.length === 0) {
    return (
      <EmptyState
        message="There are no active teams yet. Approve or create teams first."
        action={{ label: "Go to teams", href: "/admin/teams" }}
      />
    );
  }

  return (
    <div className="flex max-w-xl flex-col gap-4">
      <p className="text-[15px] text-text-muted">
        Only active teams can play. {selected.size} selected.
      </p>
      {teams.length > 8 && (
        <div>
          <label htmlFor="team-search" className="sr-only">
            Search teams
          </label>
          <Input
            id="team-search"
            type="search"
            placeholder="Search teams"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {shown.map((team) => {
          const checked = selected.has(team.id);
          return (
            <li key={team.id}>
              <label
                className={cn(
                  "flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  checked
                    ? "border-primary bg-primary/10"
                    : "border-border bg-surface hover:bg-surface-raised",
                )}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  disabled={pending}
                  onChange={() => toggle(team.id)}
                />
                <TeamBadge
                  name={team.name}
                  shortName={team.shortName}
                  logoUrl={team.logoUrl}
                  color={team.color}
                  size={28}
                />
                <span className="min-w-0 flex-1 font-medium break-words">{team.name}</span>
                <span
                  aria-hidden
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-md border",
                    checked ? "border-primary bg-primary text-primary-foreground" : "border-border",
                  )}
                >
                  {checked && <Check className="size-4" strokeWidth={2.5} />}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-[15px] text-loss">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={save} disabled={pending || !changed}>
          {pending && <Loader2 aria-hidden className="animate-spin" />}
          {pending ? "Saving…" : "Save teams"}
        </Button>
        {saved && !changed && (
          <p role="status" className="text-[15px] font-medium text-success">
            Saved ✓
          </p>
        )}
      </div>
    </div>
  );
}
