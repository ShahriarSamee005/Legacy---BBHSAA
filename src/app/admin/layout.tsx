import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isAdmin } from "@/features/administration/queries";
import { getSignedInAccount } from "@/features/authentication/current-account";

export const metadata: Metadata = {
  title: "Admin · Legacy",
  robots: { index: false, follow: false },
};

// Admin area (appflow.md 1, design.md 11.4). Admins only: everyone else gets a 404, so the pages
// aren't advertised. The database checks admin rights again on every function and read.
// No chrome here: the admin pages get the app shell and tabs from (main)/layout.tsx, and the match
// console (/admin/matches/[id]) is full-screen without the app nav (design.md 11.4; step 3.4).
// No loading.tsx at this level (a loading boundary above a 404 turns it into a 200).
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const [account, admin] = await Promise.all([getSignedInAccount(), isAdmin()]);
  if (!account || !admin) notFound();
  return children;
}
