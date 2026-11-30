"use client";

import { LogOut, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/features/authentication/actions";
import type { SignedInAccount } from "@/features/authentication/current-account";

// Desktop avatar menu for a signed-in user (design.md 10.1 TopNav "avatar menu").
// Admin shows for admins (appflow.md 1 Navigation, step 1.8). More links join with their steps.
function initials(account: SignedInAccount) {
  const source = account.displayName?.trim() || account.email || "?";
  const words = source.split(/\s+/).filter(Boolean);
  const letters =
    words.length > 1 ? `${words[0]![0]}${words[words.length - 1]![0]}` : source.slice(0, 2);
  return letters.toUpperCase();
}

export function AccountMenu({ account }: { account: SignedInAccount }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account"
        className="flex size-11 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-navy-700 text-[13px] font-semibold text-white">
          {initials(account)}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="truncate font-semibold">{account.displayName ?? "Signed in"}</span>
          {account.email && (
            <span className="truncate text-xs font-normal text-text-muted">{account.email}</span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="min-h-11">
          <Link href="/me">
            <UserRound aria-hidden strokeWidth={1.75} />
            My profile
          </Link>
        </DropdownMenuItem>
        {account.isAdmin && (
          <DropdownMenuItem asChild className="min-h-11">
            <Link href="/admin">
              <ShieldCheck aria-hidden strokeWidth={1.75} />
              Admin
            </Link>
          </DropdownMenuItem>
        )}
        <form action={signOut}>
          <DropdownMenuItem asChild className="min-h-11 w-full">
            <button type="submit">
              <LogOut aria-hidden strokeWidth={1.75} />
              Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
