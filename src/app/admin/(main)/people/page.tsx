import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { BatchTag } from "@/components/shared/batch-tag";
import { EmptyState } from "@/components/shared/empty-state";
import { PlayerAvatar } from "@/components/shared/player-avatar";
import { PositionChip } from "@/components/shared/position-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ADMIN_PEOPLE_LIMIT, getAdminPeople } from "@/features/administration/queries";
import { ModerationActions } from "@/features/moderation/moderation-actions";
import { matchHistoryOf } from "@/features/moderation/queries";

// /admin/people (design.md 11.4, appflow.md 13b): name search, A–Z, first 50; each row has the
// Moderate menu (Delete is disabled for a profile with match history, 5.1). Deleted profiles aren't
// listed. Edit and Merge arrive in 5.2.
export default async function AdminPeoplePage({ searchParams }: PageProps<"/admin/people">) {
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.slice(0, 80) : "";
  const people = await getAdminPeople(search);
  const history = await matchHistoryOf(people.map((person) => person.id));

  return (
    <>
      <PageHeader title="People" subtitle="Moderate a profile from its row menu." />
      <div className="page-container flex flex-col gap-5 pb-12">
        <form action="/admin/people" role="search" className="flex gap-2">
          <label htmlFor="admin-q" className="sr-only">
            Search people by name
          </label>
          <Input
            id="admin-q"
            name="q"
            type="search"
            placeholder="Search by name"
            defaultValue={search}
          />
          <Button type="submit">Search</Button>
        </form>

        {people.length === 0 ? (
          search ? (
            <EmptyState
              message="Nobody matches that name."
              action={{ label: "Clear search", href: "/admin/people" }}
            />
          ) : (
            <EmptyState message="No profiles yet." />
          )
        ) : (
          <>
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
              {people.map((person) => (
                <li key={person.id} className="flex items-center gap-3 px-3 py-2">
                  <PlayerAvatar name={person.fullName} photoUrl={person.photoUrl} size={40} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <Link
                      href={`/players/${person.id}`}
                      className="truncate font-semibold hover:underline"
                    >
                      {person.fullName}
                    </Link>
                    <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-text-muted">
                      {person.position && <PositionChip position={person.position} />}
                      <BatchTag year={person.batchYear} />
                      {person.account ? (
                        <span className="truncate" title={person.account.email ?? undefined}>
                          {person.account.email ?? "Claimed"}
                        </span>
                      ) : (
                        <span>Unclaimed</span>
                      )}
                    </div>
                  </div>
                  {person.account?.isAdmin ? (
                    <span className="shrink-0 rounded-sm bg-primary/15 px-2 py-1 text-[13px] font-medium text-primary">
                      Admin
                    </span>
                  ) : (
                    <ModerationActions
                      person={{
                        id: person.id,
                        fullName: person.fullName,
                        hasPhoto: person.hasPhoto,
                        claimedBy: person.account ? { email: person.account.email } : null,
                        hasMatchHistory: history.has(person.id),
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
            {people.length === ADMIN_PEOPLE_LIMIT && (
              <p className="text-[13px] text-text-muted">
                Showing the first {ADMIN_PEOPLE_LIMIT}. Search by name to find someone else.
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}
