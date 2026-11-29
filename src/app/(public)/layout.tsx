import { AppShell } from "@/components/layout/app-shell";

// Every public page gets the app navigation (design.md 10.1).
export default function PublicLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
