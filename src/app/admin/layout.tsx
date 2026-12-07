import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { isAdmin } from "@/features/administration/queries";
import { getSignedInAccount } from "@/features/authentication/current-account";

export const metadata: Metadata = {
  title: "Admin · Legacy",
  robots: { index: false, follow: false },
};

const TABS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/teams", label: "Teams" },
  { href: "/admin/tournaments", label: "Tournaments" },
  { href: "/admin/people", label: "People" },
  { href: "/admin/blocked", label: "Blocked emails" },
] as const;

// Admin area (appflow.md 1, design.md 11.4). Admins only: everyone else gets a 404, so the pages
// aren't advertised. The database checks admin rights again on every function and read.
// No loading.tsx at this level (a loading boundary above a 404 turns it into a 200).
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const [account, admin] = await Promise.all([getSignedInAccount(), isAdmin()]);
  if (!account || !admin) notFound();

  return (
    <AppShell account={account}>
      <nav aria-label="Admin" className="page-container pt-4">
        <ul className="flex gap-1 overflow-x-auto border-b border-border">
          {TABS.map((tab) => (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className="flex min-h-11 items-center px-3 text-[15px] font-medium whitespace-nowrap text-text-muted hover:text-text focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {children}
    </AppShell>
  );
}
