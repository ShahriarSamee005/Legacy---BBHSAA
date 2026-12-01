"use client";

import { Check, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { setJersey } from "./squad-actions";

// Inline jersey number (appflow.md 6d): saves on blur or Enter when it changed; Escape undoes.
// The database refuses a number already taken in the current squad and the message shows below.
type JerseyInputProps = {
  teamId: string;
  personId: string;
  playerName: string;
  value: number | null;
  className?: string;
};

export function JerseyInput({ teamId, personId, playerName, value, className }: JerseyInputProps) {
  const saved = value === null ? "" : String(value);
  const [text, setText] = useState(saved);
  const [lastSaved, setLastSaved] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  // a new value from the server (another manager, a refresh) replaces an untouched field
  if (saved !== lastSaved && !pending) {
    setLastSaved(saved);
    setText(saved);
  }

  function save() {
    const next = text.trim();
    if (next === lastSaved) {
      setError(null);
      return;
    }
    startTransition(async () => {
      const result = await setJersey(teamId, personId, next);
      if (result.ok) {
        setError(null);
        setLastSaved(next);
        setJustSaved(true);
        setTimeout(() => setJustSaved(false), 1500);
      } else {
        setError(result.error);
      }
    });
  }

  const errorId = `jersey-${personId}-error`;
  return (
    <div className={cn("flex flex-col items-center gap-1", className)}>
      <div className="relative">
        <Input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={2}
          value={text}
          placeholder="#"
          aria-label={`Jersey number for ${playerName}`}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          disabled={pending}
          onChange={(event) => setText(event.target.value.replace(/\D/g, ""))}
          onBlur={save}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            } else if (event.key === "Escape") {
              setText(lastSaved);
              setError(null);
            }
          }}
          className="h-11 w-14 px-1 text-center font-display text-xl font-bold tabular-nums"
        />
        {(pending || justSaved) && (
          <span className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-surface text-win">
            {pending ? (
              <Loader2 aria-hidden className="size-3 animate-spin text-text-muted" />
            ) : (
              <Check aria-label="Saved" className="size-3" strokeWidth={3} />
            )}
          </span>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="max-w-40 text-center text-[12px] text-loss">
          {error}
        </p>
      )}
    </div>
  );
}
