"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_RATING_WEIGHTS,
  parseWeightFields,
  type RatingWeights,
  type WeightErrors,
  type WeightField,
  weightsToFields,
} from "@/features/statistics/rating";
import { cn } from "@/lib/utils";

import { RatingPreview } from "./rating-preview";
import { saveRatingWeights } from "./settings-actions";
import type { PreviewPlayer } from "./settings-queries";

// The rating weights form (/admin/settings; design.md 11.4; prd.md 6.4; step 4.6). Every weight
// in groups, the database's checks shown inline as you type, and the preview cards following the
// form. "Back to the starting formula" fills in the prd 6.4 weights; nothing is saved until Save.

const GROUPS: { title: string; fields: { field: WeightField; label: string; hint?: string }[] }[] =
  [
    {
      title: "Appearances",
      fields: [
        { field: "start", label: "Started", hint: "Points for a start" },
        { field: "sub", label: "Came on", hint: "Points for a sub who played" },
      ],
    },
    {
      title: "Goals by position",
      fields: [
        { field: "goal.GK", label: "Goalkeeper" },
        { field: "goal.DEF", label: "Defender" },
        { field: "goal.MID", label: "Midfielder" },
        { field: "goal.FWD", label: "Forward" },
      ],
    },
    {
      title: "Contributions",
      fields: [
        { field: "assist", label: "Assist" },
        { field: "clean_sheet", label: "Clean sheet" },
        {
          field: "saves_per_point",
          label: "Saves per point",
          hint: "+1 for every this many saves in a match",
        },
        { field: "motm", label: "Man of the Match" },
        { field: "best_defender", label: "Best Defender" },
      ],
    },
    {
      title: "Cards and own goals",
      fields: [
        { field: "yellow", label: "Yellow card" },
        { field: "red", label: "Red card" },
        { field: "own_goal", label: "Own goal" },
      ],
    },
    {
      title: "Formula",
      fields: [
        { field: "base", label: "Base", hint: "rating = base + scale × points ÷ (apps + k)" },
        { field: "scale", label: "Scale" },
        { field: "confidence_k", label: "Confidence k", hint: "Higher = slower to trust few apps" },
        { field: "min_apps", label: "Minimum appearances", hint: "Fewer shows NEW" },
        { field: "floor", label: "Floor", hint: "Lowest rating" },
        { field: "cap", label: "Cap", hint: "Highest rating" },
      ],
    },
  ];

export function RatingSettingsForm({
  initialWeights,
  players,
}: {
  initialWeights: RatingWeights;
  players: readonly PreviewPlayer[];
}) {
  const router = useRouter();
  const formId = useId();
  const [fields, setFields] = useState(() => weightsToFields(initialWeights));
  const [serverErrors, setServerErrors] = useState<WeightErrors>({});
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  // the preview keeps the last weights that passed the checks while a field is being fixed
  const [previewWeights, setPreviewWeights] = useState(initialWeights);

  const parsed = parseWeightFields(fields);
  const errors: WeightErrors = parsed.ok ? serverErrors : { ...serverErrors, ...parsed.errors };
  const saved = weightsToFields(initialWeights);
  const dirty = Object.entries(fields).some(([key, value]) => saved[key as WeightField] !== value);

  function change(field: WeightField, value: string) {
    const next = { ...fields, [field]: value };
    setFields(next);
    const result = parseWeightFields(next);
    if (result.ok) setPreviewWeights(result.weights);
    setServerErrors((current) => ({ ...current, [field]: undefined }));
    setMessage(null);
  }

  function save() {
    startTransition(async () => {
      const result = await saveRatingWeights(fields);
      if (result.ok) {
        setMessage({
          kind: "ok",
          text: `Saved. ${result.changed} ${result.changed === 1 ? "rating" : "ratings"} changed.`,
        });
        router.refresh();
      } else {
        setServerErrors(result.fieldErrors ?? {});
        setMessage({ kind: "error", text: result.error ?? "Fix the highlighted fields." });
      }
    });
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-start">
      <form
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        noValidate
      >
        {GROUPS.map((group) => (
          <fieldset key={group.title} className="flex flex-col gap-3">
            <legend className="mb-1 text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
              {group.title}
            </legend>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              {group.fields.map(({ field, label, hint }) => {
                const id = `${formId}-weight-${field.replace(".", "-")}`;
                const error = errors[field];
                return (
                  <div key={field} className="flex min-w-0 flex-col gap-1">
                    <Label htmlFor={id}>{label}</Label>
                    <Input
                      id={id}
                      type="number"
                      step="any"
                      value={fields[field]}
                      onChange={(event) => change(field, event.target.value)}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error || hint ? `${id}-note` : undefined}
                    />
                    {(error || hint) && (
                      <span
                        id={`${id}-note`}
                        className={cn("text-[12px]", error ? "text-loss" : "text-text-muted")}
                      >
                        {error ?? hint}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" disabled={pending || !parsed.ok || !dirty}>
            {pending ? "Saving…" : "Save weights"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => {
              setFields(weightsToFields(DEFAULT_RATING_WEIGHTS));
              setPreviewWeights(DEFAULT_RATING_WEIGHTS);
              setServerErrors({});
              setMessage(null);
            }}
          >
            <RotateCcw aria-hidden strokeWidth={1.75} />
            Back to the starting formula
          </Button>
        </div>
        <p
          role="status"
          className={cn(
            "min-h-5 text-[15px]",
            message?.kind === "error" ? "text-loss" : "text-success",
          )}
        >
          {message?.text}
        </p>
      </form>

      <section aria-labelledby="preview" className="flex flex-col gap-3 lg:sticky lg:top-24">
        <h2 id="preview" className="text-lg font-semibold">
          Preview
        </h2>
        {players.length === 0 ? (
          <EmptyState message="No rated players yet. The preview fills in after the first finished match." />
        ) : (
          <>
            <p className="text-[15px] text-text-muted">
              {parsed.ok
                ? "Ratings with the weights above, for the players with the most appearances."
                : "Fix the highlighted fields to update the preview."}
            </p>
            <RatingPreview players={players} weights={previewWeights} />
          </>
        )}
      </section>
    </div>
  );
}
