"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { createClient } from "@/lib/supabase/client";

// Live updates for the public pages (schema.md 9; teckstack.md 6.1; step 3.6). The page listens
// to Supabase Realtime and, when something changes, refreshes itself from the server, so what it
// shows is always the confirmed data (never a browser-made score).
// - match page: its `matches` row (score, status) and its `match_events` (new or changed events;
//   a delete carries only the event id, so any delete is checked against the events on screen).
// - home: every `matches` change (a filter on status = live would miss a match finishing).
// If the subscription is refused or drops (the Free plan allows 200 connections), the page polls
// every 15 s instead, and says so; it also refreshes when it comes back into view.

export const POLL_MS = 15_000;
const DEBOUNCE_MS = 400;

type LiveScope = { kind: "match"; matchId: string; eventIds: string[] } | { kind: "home" };

export function LiveUpdates({ scope }: { scope: LiveScope }) {
  const router = useRouter();
  const [mode, setMode] = useState<"connecting" | "realtime" | "polling">("connecting");
  const polling = mode === "polling";
  const eventIds = useRef(new Set<string>());
  const matchId = scope.kind === "match" ? scope.matchId : null;
  const ids = scope.kind === "match" ? scope.eventIds.join(",") : "";

  useEffect(() => {
    eventIds.current = new Set(ids ? ids.split(",") : []);
  }, [ids]);

  useEffect(() => {
    const supabase = createClient();
    let disposed = false;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    let poll: ReturnType<typeof setInterval> | undefined;
    const refresh = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => router.refresh(), DEBOUNCE_MS);
    };
    const startPolling = () => {
      if (poll) return;
      setMode("polling");
      poll = setInterval(() => {
        if (document.visibilityState === "visible") router.refresh();
      }, POLL_MS);
    };
    const stopPolling = () => {
      clearInterval(poll);
      poll = undefined;
      setMode("realtime");
    };

    let channel: RealtimeChannel;
    if (matchId) {
      channel = supabase
        .channel(`match:${matchId}`)
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "matches", filter: `id=eq.${matchId}` },
          refresh,
        )
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "match_events",
            filter: `match_id=eq.${matchId}`,
          },
          refresh,
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "match_events",
            filter: `match_id=eq.${matchId}`,
          },
          refresh,
        )
        .on(
          "postgres_changes",
          { event: "DELETE", schema: "public", table: "match_events" },
          (payload) => {
            const id = (payload.old as { id?: string }).id;
            if (id && eventIds.current.has(id)) refresh();
          },
        );
    } else {
      channel = supabase
        .channel("home:matches")
        .on("postgres_changes", { event: "*", schema: "public", table: "matches" }, refresh);
    }
    channel.subscribe((status) => {
      if (disposed) return; // removing the channel on the way out reports CLOSED
      if (status === "SUBSCRIBED") stopPolling();
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        startPolling();
      }
    });

    const visible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", visible);
      clearTimeout(debounce);
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [matchId, router]);

  return (
    <p
      role="status"
      data-live={mode}
      className={polling ? "text-center text-[13px] text-text-muted" : "sr-only"}
    >
      {polling ? "Live updates are busy: this page refreshes every 15 seconds." : ""}
    </p>
  );
}
