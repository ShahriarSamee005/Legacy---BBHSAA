import Link from "next/link";

// The home page footer (design.md 11.1 item 7, decided 2026-12-08): what Legacy is, and the privacy
// and data deletion links, so visitors find both without signing in. Everyone sees it.

const linkClass =
  "inline-flex min-h-11 items-center text-primary underline underline-offset-2 hover:text-primary/80";

export function HomeFooter() {
  return (
    <footer className="flex flex-col items-center gap-1 border-t border-border pt-6 text-center text-[13px] text-text-muted lg:col-span-2">
      <p className="max-w-prose">
        Legacy is the Blue Bird High School Alumni Association&apos;s football app: tournaments,
        results, stats and a player card for every alumnus.
      </p>
      <p className="flex items-center gap-3">
        <Link href="/privacy" className={linkClass}>
          Privacy policy
        </Link>
        <span aria-hidden>·</span>
        <Link href="/data-deletion" className={linkClass}>
          Data deletion
        </Link>
      </p>
    </footer>
  );
}
