"use client";

import { Loader2, Share2 } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ShareCardButton (design.md 10.3, 8.9; prd.md P6; step 4.5): fetches the story PNG
// (/api/card/[id]/story.png, rendered on the first share of a card_version, cached after) and
// opens the phone's share sheet with the file (Web Share API level 2); without file sharing it
// downloads the PNG. Cancelling the share sheet is not an error.
//
// Safari only allows navigator.share() right after a tap. If the image took long enough that the
// tap no longer counts (NotAllowedError), the button turns into "Share now" for a second tap with
// the image already in hand.

type State =
  { kind: "idle" } | { kind: "loading" } | { kind: "ready"; file: File } | { kind: "error" };

function fileName(name: string) {
  const first = (name.trim().split(/\s+/)[0] ?? "player").toLowerCase().replace(/[^a-z0-9]+/g, "");
  return `legacy-${first || "player"}-card.png`;
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ShareCardButton({
  personId,
  name,
  className,
}: {
  personId: string;
  name: string;
  className?: string;
}) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const busy = useRef(false);

  /** Shares (or downloads) a file; true when done, false when the tap no longer counts. */
  async function deliver(file: File): Promise<boolean> {
    if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `${name} · Legacy` });
      } catch (error) {
        if (error instanceof DOMException && error.name === "NotAllowedError") return false;
        if (!(error instanceof DOMException && error.name === "AbortError")) throw error;
      }
      return true;
    }
    download(file);
    return true;
  }

  async function onClick() {
    if (busy.current) return;
    busy.current = true;
    try {
      if (state.kind === "ready") {
        await deliver(state.file);
        setState({ kind: "idle" });
        return;
      }
      setState({ kind: "loading" });
      const response = await fetch(`/api/card/${personId}/story.png`);
      if (!response.ok) throw new Error(`The card image answered ${response.status}.`);
      const file = new File([await response.blob()], fileName(name), { type: "image/png" });
      setState((await deliver(file)) ? { kind: "idle" } : { kind: "ready", file });
    } catch {
      setState({ kind: "error" });
    } finally {
      busy.current = false;
    }
  }

  const loading = state.kind === "loading";
  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <Button size="lg" onClick={onClick} disabled={loading} aria-busy={loading}>
        {loading ? (
          <Loader2
            aria-hidden
            strokeWidth={1.75}
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <Share2 aria-hidden strokeWidth={1.75} />
        )}
        {loading
          ? "Making your card…"
          : state.kind === "ready"
            ? "Share now"
            : state.kind === "error"
              ? "Retry"
              : "Share to story"}
      </Button>
      <p role="status" className="min-h-5 text-[13px] text-text-muted">
        {state.kind === "error" && (
          <span className="text-loss">Couldn&apos;t make the card. Try again.</span>
        )}
        {state.kind === "ready" && "Your card is ready."}
      </p>
    </div>
  );
}
