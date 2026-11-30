import Link from "next/link";

import { BirdMark } from "@/components/brand/bird-mark";
import { Wordmark } from "@/components/brand/wordmark";

// Legal pages (appflow.md 1 "LEGAL: public, static"). A minimal header with no account lookup, so
// /privacy and /data-deletion are built once as static pages (Facebook links to both).
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh">
      <header className="page-container flex h-16 items-center">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <BirdMark size={28} decorative />
          <Wordmark size="sm" />
        </Link>
      </header>
      <main id="main" className="page-container max-w-2xl pt-4 pb-16">
        {children}
      </main>
    </div>
  );
}
