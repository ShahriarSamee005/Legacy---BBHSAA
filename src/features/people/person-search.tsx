"use client";

import { useEffect, useRef, useState } from "react";

import { BatchTag } from "@/components/shared/batch-tag";
import { ClaimedBadge } from "@/components/shared/claimed-badge";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { TeamBadge } from "@/components/shared/team-badge";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";

import type { PersonSearchResult } from "./actions";

// PersonSearch (design.md 10.6): shadcn Command over a server-side name search. Each result shows
// avatar, name, batch, current team and claimed state; deleted profiles never come back (RLS).
// Used by the admin's owner picker (appflow.md 4b) and, from 2.6, the onboarding claim search.

/** Same minimum as searchPeople (features/people/actions.ts). */
export const PERSON_SEARCH_MIN = 2;
const DEBOUNCE_MS = 250;

type PersonSearchProps = {
  /** Runs the search; normally the searchPeople server action. */
  search: (query: string) => Promise<PersonSearchResult[]>;
  onSelect: (person: PersonSearchResult) => void;
  /** Accessible label for the input. */
  label: string;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
};

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; results: PersonSearchResult[] }
  | { kind: "error" };

export function PersonSearch({
  search,
  onSelect,
  label,
  placeholder = "Search by name",
  disabled,
  invalid,
  describedBy,
  className,
}: PersonSearchProps) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const latest = useRef(0);

  useEffect(() => {
    const term = query.trim();
    const request = ++latest.current;
    if (term.length < PERSON_SEARCH_MIN) return;
    const timer = setTimeout(() => {
      setState({ kind: "loading" });
      search(term).then(
        (results) => {
          if (request === latest.current) setState({ kind: "done", results });
        },
        () => {
          if (request === latest.current) setState({ kind: "error" });
        },
      );
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, search]);

  const short = query.trim().length < PERSON_SEARCH_MIN;
  const results = !short && state.kind === "done" ? state.results : [];

  return (
    <Command shouldFilter={false} label={label} className={cn(invalid && "border-loss", className)}>
      <CommandInput
        value={query}
        onValueChange={(next) => {
          setQuery(next);
          if (next.trim().length < PERSON_SEARCH_MIN) setState({ kind: "idle" });
        }}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      />
      {/* The listbox is hidden while it has no options (an empty listbox fails axe's
          aria-required-children, and the input's aria-controls needs it to exist; step 5.5).
          The hints and states sit beside it. */}
      {short ? (
        <p className="px-3 py-4 text-[13px] text-text-muted">
          Type at least {PERSON_SEARCH_MIN} letters of the name.
        </p>
      ) : state.kind === "loading" || state.kind === "idle" ? (
        <p role="status" className="px-3 py-4 text-[13px] text-text-muted">
          Searching…
        </p>
      ) : state.kind === "error" ? (
        <p role="alert" className="px-3 py-4 text-[13px] text-loss">
          Couldn&apos;t search. Check your connection and try again.
        </p>
      ) : state.results.length === 0 ? (
        <p role="status" className="px-3 py-4 text-[13px] text-text-muted">
          Nobody matches that name.
        </p>
      ) : null}
      <CommandList hidden={!results.length}>
        {results.length > 0 && (
          <CommandGroup>
            {results.map((person) => (
              <CommandItem key={person.id} value={person.id} onSelect={() => onSelect(person)}>
                <PersonSearchRow person={person} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  );
}

/** One person: avatar, name, batch, team, claimed state. Also used for the picked owner. */
export function PersonSearchRow({ person }: { person: PersonSearchResult }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <PlayerAvatar name={person.fullName} photoUrl={person.photoUrl} size={40} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-[15px] font-semibold">{person.fullName}</span>
        <span className="flex flex-wrap items-center gap-1.5 text-[13px] text-text-muted">
          <BatchTag year={person.batchYear} />
          {person.team ? (
            <span className="inline-flex min-w-0 items-center gap-1">
              <TeamBadge
                name={person.team.name}
                shortName={person.team.shortName}
                color={person.team.primaryColor}
                logoUrl={person.team.logoUrl}
                size={20}
              />
              <span className="truncate">{person.team.name}</span>
            </span>
          ) : (
            <span>No team</span>
          )}
        </span>
      </span>
      <ClaimedBadge claimed={person.claimed} className="shrink-0" />
    </span>
  );
}
