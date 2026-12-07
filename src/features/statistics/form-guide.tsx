import { cn } from "@/lib/utils";

import { formLabel, RESULT_NAMES, type Result } from "./stats-format";

// FormGuide (design.md 3.3, 10.4, 12): the last results as W/D/L pills, latest first. Never colour
// alone: every pill has its letter. W and L are filled (navy text in dark mode, white in light, both
// ≥ 4.5:1); D is a tinted pill with an outline, since white or navy on --draw falls short in light.

export function ResultPill({ result, className }: { result: Result; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-md text-[13px] font-bold",
        result === "W" && "bg-win text-white dark:text-navy-900",
        result === "L" && "bg-loss text-white dark:text-navy-900",
        result === "D" && "border border-draw bg-draw/15 text-text",
        className,
      )}
    >
      <span aria-hidden>{result}</span>
      <span className="sr-only">{RESULT_NAMES[result]}</span>
    </span>
  );
}

export function FormGuide({
  results,
  className,
}: {
  results: readonly Result[];
  className?: string;
}) {
  if (results.length === 0) return null;
  return (
    <div role="group" aria-label={formLabel(results)} className={cn("flex gap-1.5", className)}>
      {results.map((result, i) => (
        <span key={i} aria-hidden>
          <ResultPill result={result} />
        </span>
      ))}
    </div>
  );
}
