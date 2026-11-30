import { AppShell } from "@/components/layout/app-shell";
import { getSignedInAccount } from "@/features/authentication/current-account";

// Signed-in account pages (/me, …) get the same app navigation as public pages.
export default async function AccountLayout({ children }: LayoutProps<"/">) {
  const account = await getSignedInAccount();
  return <AppShell account={account}>{children}</AppShell>;
}
