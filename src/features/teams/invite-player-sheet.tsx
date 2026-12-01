"use client";

import { Check, Loader2, Mail, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";

import { BatchTag } from "@/components/shared/batch-tag";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { ResponsivePanel } from "./add-player-sheet";
import { invitePlayer, searchFreeAgents, type FreeAgentResult } from "./squad-actions";

// "Invite player" (appflow.md 6a): search shows free agents who have signed up; Invite sends one.
// The player accepts or declines on /me/invites. The database checks everything again.

const SEARCH_DELAY_MS = 250;

export function InvitePlayerSheet({ teamId }: { teamId: string }) {
  const id = useId();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FreeAgentResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const term = query.trim();
  useEffect(() => {
    if (term.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(false);
      try {
        const found = await searchFreeAgents(teamId, term);
        if (!cancelled) setResults(found);
      } catch {
        if (!cancelled) setSearchError(true);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [teamId, term]);

  function change(next: boolean) {
    setOpen(next);
    if (!next) {
      if (sentIds.size > 0) router.refresh();
      setQuery("");
      setResults([]);
      setSentIds(new Set());
      setErrors({});
    }
  }

  function invite(person: FreeAgentResult) {
    setBusyId(person.id);
    startTransition(async () => {
      const result = await invitePlayer(teamId, person.id);
      setBusyId(null);
      if (result.ok) {
        setSentIds((current) => new Set(current).add(person.id));
        setErrors((current) => {
          const next = { ...current };
          delete next[person.id];
          return next;
        });
      } else {
        setErrors((current) => ({ ...current, [person.id]: result.error }));
      }
    });
  }

  const shown = term.length < 2 ? [] : results;

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Mail aria-hidden strokeWidth={1.75} />
        Invite player
      </Button>
      <ResponsivePanel
        open={open}
        onOpenChange={change}
        title="Invite player"
        description="Players who have signed up and aren't in a team. They accept or decline from their invites."
      >
        <div className="flex flex-col gap-4">
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted"
            />
            <label htmlFor={`${id}-q`} className="sr-only">
              Search players by name
            </label>
            <Input
              id={`${id}-q`}
              type="search"
              autoComplete="off"
              placeholder="Search by name"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-9"
            />
          </div>

          <div aria-live="polite" className="flex flex-col gap-3">
            {term.length < 2 ? (
              <p className="text-[15px] text-text-muted">Type at least 2 letters of a name.</p>
            ) : searching && shown.length === 0 ? (
              <p className="flex items-center gap-2 text-[15px] text-text-muted">
                <Loader2 aria-hidden className="size-4 animate-spin" /> Searching…
              </p>
            ) : searchError ? (
              <p role="alert" className="text-[15px] text-loss">
                Couldn&apos;t search. Check your connection and try again.
              </p>
            ) : shown.length === 0 ? (
              <p className="text-[15px] text-text-muted">
                No free agents match. Players already in a team, and people who haven&apos;t signed
                up, don&apos;t show here; add someone who isn&apos;t on the app with{" "}
                <strong>Add player not on app</strong>.
              </p>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                {shown.map((person) => {
                  const sent = person.invited || sentIds.has(person.id);
                  return (
                    <li key={person.id} className="flex flex-col gap-1 px-3 py-3">
                      <div className="flex items-center gap-3">
                        <PlayerAvatar name={person.fullName} photoUrl={person.photoUrl} size={40} />
                        <span className="min-w-0 flex-1 truncate font-semibold">
                          {person.fullName}
                        </span>
                        <BatchTag
                          year={person.batchYear}
                          className="hidden min-[380px]:inline-flex"
                        />
                        {sent ? (
                          <span className="inline-flex h-9 items-center gap-1 px-2 text-[15px] text-win">
                            <Check aria-hidden className="size-4" /> Invited
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId !== null}
                            onClick={() => invite(person)}
                            aria-label={`Invite ${person.fullName}`}
                          >
                            {busyId === person.id && (
                              <Loader2 aria-hidden className="animate-spin" />
                            )}
                            Invite
                          </Button>
                        )}
                      </div>
                      {errors[person.id] && (
                        <p role="alert" className="text-[13px] text-loss">
                          {errors[person.id]}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </ResponsivePanel>
    </>
  );
}
