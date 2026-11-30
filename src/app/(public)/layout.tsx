import { AppShell } from "@/components/layout/app-shell";
import { getSignedInAccount } from "@/features/authentication/current-account";

// Every public page gets the app navigation (design.md 10.1), signed-in or not.
export default async function PublicLayout({ children }: LayoutProps<"/">) {
  const account = await getSignedInAccount();
  return <AppShell account={account}>{children}</AppShell>;
}
