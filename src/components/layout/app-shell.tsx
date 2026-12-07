import type { ReactNode } from "react";

import type { SignedInAccount } from "@/features/authentication/current-account";

import { BottomNav } from "./bottom-nav";
import { OfflineBar } from "./offline-bar";
import { TopNav } from "./top-nav";

// Top nav (≥ 768 px) or bottom tab bar (< 768 px) around the page content (design.md 10.1).
// `account` is the signed-in user (null for visitors), read once per request by the layout. The
// offline bar sits on top while the browser is offline (design.md 11.5, step 5.5).
export function AppShell({
  account,
  children,
}: {
  account: SignedInAccount | null;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <OfflineBar />
      <TopNav account={account} />
      <main id="main" className="flex-1 pb-bottom-nav md:pb-0">
        {children}
      </main>
      <BottomNav signedIn={account !== null} inviteCount={account?.pendingInvites ?? 0} />
    </div>
  );
}
