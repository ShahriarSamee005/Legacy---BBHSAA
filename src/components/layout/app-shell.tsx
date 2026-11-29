import type { ReactNode } from "react";

import { BottomNav } from "./bottom-nav";
import { TopNav } from "./top-nav";

// Top nav (≥ 768 px) or bottom tab bar (< 768 px) around the page content (design.md 10.1).
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <TopNav />
      <main id="main" className="flex-1 pb-bottom-nav md:pb-0">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
