import type { Metadata } from "next";

import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { getSignedInAccount } from "@/features/authentication/current-account";

// Any URL that matches no route, and notFound() outside a segment with its own not-found page
// (design.md 11.5: empty state with one action, the nav stays; step 5.5).
export const metadata: Metadata = {
  title: "Page not found · Legacy",
  robots: { index: false, follow: false },
};

export default async function NotFound() {
  const account = await getSignedInAccount();
  return (
    <AppShell account={account}>
      <div className="page-container py-8">
        <EmptyState
          message="We couldn't find that page. The link may be old or mistyped."
          action={{ label: "Go to the home page", href: "/" }}
        />
      </div>
    </AppShell>
  );
}
