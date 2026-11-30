import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Crest } from "@/components/brand/crest";
import { StripePattern } from "@/components/brand/stripe-pattern";
import { Wordmark } from "@/components/brand/wordmark";
import { parseBlockReason } from "@/features/authentication/account-status";
import { SignInButtons } from "@/features/authentication/sign-in-buttons";
import { BlockedScreen } from "@/features/moderation/blocked-screen";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sign in · Legacy",
};

// Login (design.md 11.2). Also shows the blocked screen (?blocked=<reason>) and sign-in errors
// (?error=signin), appflow.md 1 and 13c.
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const blocked = parseBlockReason(params.blocked);
  if (blocked) return <BlockedScreen reason={blocked} />;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub) redirect("/");

  const failed = params.error === "signin";

  return (
    <main className="dark relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-4 py-10 text-foreground">
      <StripePattern />
      <div className="relative flex w-full max-w-sm flex-col items-center gap-6 text-center">
        <Crest height={120} eager />
        <div className="flex flex-col gap-2">
          <Wordmark size="lg" />
          <p className="text-text-muted">Your alumni football ID</p>
        </div>

        {failed && (
          <p
            role="alert"
            className="w-full rounded-md border border-loss/40 bg-loss/10 px-4 py-3 text-[15px] text-loss"
          >
            Sign-in didn&apos;t work. Please try again.
          </p>
        )}

        <SignInButtons />

        <p className="text-[13px] text-text-muted">
          We use your email to keep one profile per person.{" "}
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center text-primary underline underline-offset-2"
          >
            Privacy policy
          </Link>
        </p>
      </div>
    </main>
  );
}
