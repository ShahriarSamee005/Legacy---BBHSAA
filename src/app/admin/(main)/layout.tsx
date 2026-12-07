import Link from "next/link";
import { notFound } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { getSignedInAccount } from "@/features/authentication/current-account";

const TABS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/teams", label: "Teams" },
  { href: "/admin/tournaments", label: "Tournaments" },
  { href: "/admin/people", label: "People" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/blocked", label: "Blocked emails" },
  { href: "/admin/admins", label: "Admins" },
  { href: "/admin/audit", label: "Log" },
  { href: "/admin/settings", label: "Settings" },
] as const;

// The admin pages with the app shell and the admin tabs (design.md 11.4). The admin check runs in
// the parent layout (src/app/admin/layout.tsx); the match console sits outside this group so it can
// be full-screen (step 3.4). No loading.tsx at this level (a loading boundary above a 404 turns it
// into a 200).
export default async function AdminMainLayout({ children }: { children: React.ReactNode }) {
  const account = await getSignedInAccount();
  if (!account) notFound();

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
