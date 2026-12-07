"use client";

import { ShieldCheck, ShieldOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { PlayerAvatar } from "@/components/shared/player-avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/features/moderation/confirm-dialog";
import { searchPeople, type PersonSearchResult } from "@/features/people/actions";
import { PersonSearch } from "@/features/people/person-search";

import type { AdminResult, GrantCandidate } from "./admins-actions";
import type { AdminAccount } from "./admins-queries";

// /admin/admins (appflow.md 13f, design.md 11.4; step 5.4): the admins with Remove admin, and
// Grant admin through a search of claimed profiles. Both confirm with a reason (ConfirmDialog).
// Removing yourself sends you to /me, since the admin pages are gone for you.

type Actions = {
  setAdmin: (accountId: string, isAdmin: boolean, reason: string) => Promise<AdminResult>;
  lookup: (personId: string) => Promise<GrantCandidate | null>;
};

export function AdminList({
  admins,
  myAccountId,
  actions,
}: {
  admins: AdminAccount[];
  myAccountId: string | null;
  /** Server actions; leave out on /dev/design. */
  actions?: Actions;
}) {
  const router = useRouter();
  const [removing, setRemoving] = useState<AdminAccount | null>(null);
  const [picked, setPicked] = useState<{
    person: PersonSearchResult;
    candidate: GrantCandidate | null;
  } | null>(null);
  const [granting, setGranting] = useState(false);
  const [looking, startLookup] = useTransition();
  const activeAdmins = admins.filter((admin) => !admin.blocked).length;

  const unavailable = async () => ({ ok: false as const, error: "Not available here." });

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="admins-heading" className="flex flex-col gap-3">
        <h2 id="admins-heading" className="font-display text-xl font-bold">
          {admins.length === 1 ? "1 admin" : `${admins.length} admins`}
        </h2>
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {admins.map((admin) => {
            const me = admin.accountId === myAccountId;
            const last = !admin.blocked && activeAdmins <= 1;
            return (
              <li key={admin.accountId} className="flex flex-wrap items-center gap-3 px-3 py-3">
                <PlayerAvatar name={admin.name} photoUrl={admin.photoUrl} size={40} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold break-words">{admin.name}</span>
                    {me && (
                      <span className="rounded-sm bg-primary/15 px-1.5 py-0.5 text-xs font-semibold text-primary">
                        You
                      </span>
                    )}
                    {admin.blocked && (
                      <span className="rounded-sm bg-loss/15 px-1.5 py-0.5 text-xs font-semibold text-loss">
                        Blocked
                      </span>
                    )}
                  </span>
                  <span className="truncate text-[13px] text-text-muted">
                    {admin.email ?? "No email"}
                  </span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={last}
                  title={last ? "The last admin can't be removed." : undefined}
                  onClick={() => setRemoving(admin)}
                  className="min-h-11 border-loss/40 text-loss hover:bg-loss/10 hover:text-loss"
                  aria-label={`Remove admin: ${admin.name}`}
                >
                  <ShieldOff aria-hidden strokeWidth={1.75} />
                  Remove admin
                </Button>
              </li>
            );
          })}
        </ul>
        {activeAdmins <= 1 && (
          <p className="text-[13px] text-text-muted">
            There must always be one active admin. Grant someone else first to step down.
          </p>
        )}
      </section>

      <section aria-labelledby="grant-heading" className="flex max-w-xl flex-col gap-3">
        <h2 id="grant-heading" className="font-display text-xl font-bold">
          Grant admin
        </h2>
        <PersonSearch
          label="Find a player who has signed in"
          placeholder="Search by name"
          search={async (query) => (await searchPeople(query)).filter((person) => person.claimed)}
          onSelect={(person) => {
            setPicked({ person, candidate: null });
            startLookup(async () => {
              const candidate = actions ? await actions.lookup(person.id) : null;
              setPicked({ person, candidate });
            });
          }}
        />
        <p className="text-[13px] text-text-muted">
          Only profiles someone has claimed (signed in with) show here.
        </p>
        {picked && (
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
            <div className="flex items-center gap-3">
              <PlayerAvatar
                name={picked.person.fullName}
                photoUrl={picked.person.photoUrl}
                size={40}
              />
              <div className="flex min-w-0 flex-col">
                <span className="font-semibold break-words">{picked.person.fullName}</span>
                <span className="truncate text-[13px] text-text-muted">
                  {looking ? "Checking the login…" : (picked.candidate?.email ?? "No login found")}
                </span>
              </div>
            </div>
            {picked.candidate?.isAdmin ? (
              <p className="text-[15px] text-text-muted">Already an admin.</p>
            ) : picked.candidate?.blocked ? (
              <p className="text-[15px] text-loss">
                This account is blocked, so it can&apos;t be an admin.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button disabled={looking || !picked.candidate} onClick={() => setGranting(true)}>
                  <ShieldCheck aria-hidden strokeWidth={1.75} />
                  Grant admin
                </Button>
                <Button variant="outline" onClick={() => setPicked(null)}>
                  Cancel
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={removing ? `Remove ${removing.name} as admin?` : "Remove admin?"}
        consequences={
          removing?.accountId === myAccountId
            ? [
                "You lose access to the admin pages right away.",
                "Your profile and everything you entered stay.",
                "Another admin can grant it back.",
              ]
            : [
                "They lose access to the admin pages on their next page load.",
                "Their profile and everything they entered stay.",
              ]
        }
        confirmLabel="Remove admin"
        destructive
        onConfirm={(reason) =>
          removing && actions ? actions.setAdmin(removing.accountId, false, reason) : unavailable()
        }
        onDone={() => {
          if (removing?.accountId === myAccountId) router.push("/me");
          else router.refresh();
        }}
      />
      <ConfirmDialog
        open={granting}
        onOpenChange={setGranting}
        title={picked ? `Make ${picked.person.fullName} an admin?` : "Grant admin?"}
        consequences={[
          `${picked?.candidate?.email ?? "This login"} can run tournaments, matches, teams and moderation.`,
          "Admin shows in their menu on their next page load.",
          "Any admin can remove it again.",
        ]}
        confirmLabel="Grant admin"
        onConfirm={(reason) =>
          picked?.candidate && actions
            ? actions.setAdmin(picked.candidate.accountId, true, reason)
            : unavailable()
        }
        onDone={() => {
          setPicked(null);
          router.refresh();
        }}
      />
    </div>
  );
}
