"use client";

import { WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";

// The thin amber bar on every app-shell screen while the browser is offline (design.md 11.5;
// step 5.5). The match console has its own, which also says that events wait on the phone.

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function useOffline() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine === false,
    () => false, // the server render assumes online
  );
}

export function OfflineBar({ forceVisible = false }: { forceVisible?: boolean }) {
  const offline = useOffline();
  if (!offline && !forceVisible) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-warning px-3 py-1 text-center text-[13px] font-semibold text-background"
    >
      <WifiOff aria-hidden className="size-4 shrink-0" strokeWidth={2} />
      You&apos;re offline. What you see may be out of date.
    </div>
  );
}
