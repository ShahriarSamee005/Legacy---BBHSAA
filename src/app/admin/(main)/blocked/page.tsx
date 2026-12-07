import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { getBlockedEmails } from "@/features/administration/queries";
import { UnblockButton } from "@/features/moderation/unblock-button";
import { APP_TIMEZONE } from "@/lib/validations/profile";

// /admin/blocked (appflow.md 13d, design.md 11.4): email, reason, date, admin, linked profile,
// and Unblock with a reason.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

export default async function AdminBlockedPage() {
  const blocked = await getBlockedEmails();

  return (
    <>
      <PageHeader
        title="Blocked emails"
        subtitle="These emails can't sign in, create or claim a profile."
      />
      <div className="page-container flex flex-col gap-5 pb-12">
        {blocked.length === 0 ? (
          <EmptyState message="No blocked emails." />
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
            {blocked.map((row) => (
              <li
                key={row.email}
                className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-start"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-semibold break-all">{row.email}</span>
                  <span className="text-[15px]">{row.reason}</span>
                  <span className="text-[13px] text-text-muted">
                    {dateFormat.format(new Date(row.blockedAt))}
                    {row.blockedByName ? ` · by ${row.blockedByName}` : ""}
                  </span>
                  {row.person && (
                    <span className="text-[13px] text-text-muted">
                      Profile:{" "}
                      {row.person.deleted ? (
                        <>
                          {row.person.name} <span className="text-loss">(deleted)</span>
                        </>
                      ) : (
                        <Link
                          href={`/players/${row.person.id}`}
                          className="text-primary hover:underline"
                        >
                          {row.person.name}
                        </Link>
                      )}
                    </span>
                  )}
                </div>
                <UnblockButton email={row.email} hadDeletedProfile={row.person?.deleted ?? false} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
