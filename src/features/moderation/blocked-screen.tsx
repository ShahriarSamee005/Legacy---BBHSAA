import Link from "next/link";
import type { ReactNode } from "react";

import { Crest } from "@/components/brand/crest";
import { StripePattern } from "@/components/brand/stripe-pattern";
import { Button } from "@/components/ui/button";
import type { BlockReason } from "@/features/authentication/account-status";
import { SignInButtons } from "@/features/authentication/sign-in-buttons";
import { cn } from "@/lib/utils";

// Full-page message for blocked accounts (design.md 10.1, appflow.md 13c). The user is already
// signed out when this shows. One message per reason; an admin's written reason is never shown.
const MESSAGES: Record<BlockReason, { title: string; body: string }> = {
  no_email: {
    title: "We need an email",
    body: "We need an email. Please continue with Google.",
  },
  blocklisted: {
    title: "This account can't be used",
    body: "This account can't be used. Contact the alumni association if you think this is a mistake.",
  },
  admin: {
    title: "This account can't be used",
    body: "This account can't be used. Contact the alumni association if you think this is a mistake.",
  },
  duplicate_email: {
    title: "Use your first sign-in",
    body: "This email is already linked to another sign-in. Please use the one you first signed up with.",
  },
  missing_account: {
    title: "Something went wrong",
    body: "We couldn't finish setting up your account. Please try again, or contact the alumni association.",
  },
};

type BlockedScreenProps = {
  reason: BlockReason;
  /** Gallery previews pass a fixed height instead of filling the screen. */
  className?: string;
};

export function BlockedScreen({ reason, className }: BlockedScreenProps) {
  const { title, body } = MESSAGES[reason];

  let action: ReactNode;
  if (reason === "no_email") {
    action = <SignInButtons />;
  } else {
    action = (
      <Button asChild variant="outline" size="lg" className="w-full">
        <Link href="/">Back to home</Link>
      </Button>
    );
  }

  return (
    <div
      role="alert"
      // Always the navy look (design.md 11.2), in light mode too: `dark` scopes the dark tokens here.
      className={cn(
        "dark relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-4 py-10 text-foreground",
        className,
      )}
    >
      <StripePattern />
      <div className="relative flex w-full max-w-sm flex-col items-center gap-6 text-center">
        <Crest height={96} eager />
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[28px] leading-8 font-bold">{title}</h1>
          <p className="text-text-muted">{body}</p>
        </div>
        {action}
      </div>
    </div>
  );
}
