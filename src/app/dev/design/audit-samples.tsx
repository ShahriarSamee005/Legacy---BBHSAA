"use client";

import { AdminList } from "@/features/administration/admin-list";
import { AuditLog } from "@/features/administration/audit-log-list";
import type { AuditEntry } from "@/features/administration/audit-queries";

// Admins and audit log samples for /dev/design (step 5.4). Sample data: Remove / Grant answer
// "Not available here", and the filters navigate to the real /admin/audit.

const ADMINS = [
  {
    accountId: "00000000-0000-4000-8000-0000000000a1",
    name: "Rahim Chowdhury",
    email: "rahim.c@example.com",
    photoUrl: null,
    personId: null,
    blocked: false,
  },
  {
    accountId: "00000000-0000-4000-8000-0000000000a2",
    name: "Tanvir Hasan",
    email: "tanvir@example.com",
    photoUrl: null,
    personId: null,
    blocked: false,
  },
  {
    accountId: "00000000-0000-4000-8000-0000000000a3",
    name: "Old Committee Member",
    email: "old.member@example.com",
    photoUrl: null,
    personId: null,
    blocked: true,
  },
];

const base = { actor: "a1", actorEmail: "rahim.c@example.com", reason: null };

const ENTRIES: AuditEntry[] = [
  {
    ...base,
    id: 5,
    actorName: "Rahim Chowdhury",
    action: "match.live",
    table_name: "matches",
    row_id: "00000000-0000-4000-8000-0000000000d1",
    before: { status: "finished" },
    after: { status: "live" },
    reason: "Wrong goal scorer",
    createdAt: "2026-12-07T10:15:00Z",
  },
  {
    ...base,
    id: 4,
    actorName: "Rahim Chowdhury",
    action: "person.merge",
    table_name: "people",
    row_id: "00000000-0000-4000-8000-0000000000f1",
    before: { drop_id: "00000000-0000-4000-8000-0000000000f2", drop_name: "Rahim C." },
    after: { lineups: 7, memberships: 2, account_moves: false },
    reason: "Same player, two IDs",
    createdAt: "2026-12-07T09:02:00Z",
  },
  {
    ...base,
    id: 3,
    actorName: "Tanvir Hasan",
    action: "account.admin_grant",
    table_name: "accounts",
    row_id: "00000000-0000-4000-8000-0000000000a1",
    before: { is_admin: false },
    after: { is_admin: true },
    reason: "Runs the Alumni Cup",
    createdAt: "2026-12-06T18:40:00Z",
  },
  {
    ...base,
    id: 2,
    actor: null,
    actorName: null,
    actorEmail: null,
    action: "rating_config.update",
    table_name: "rating_config",
    row_id: "football",
    before: null,
    after: null,
    createdAt: "2026-12-06T12:00:00Z",
  },
];

export function AdminListSamples() {
  return <AdminList admins={ADMINS} myAccountId={ADMINS[0]!.accountId} />;
}

export function AuditLogSamples() {
  return (
    <AuditLog
      entries={ENTRIES}
      filters={{
        actor: null,
        match: null,
        person: "00000000-0000-4000-8000-0000000000f1",
        before: null,
      }}
      names={{ match: null, person: "Rahim Chowdhury" }}
      actors={ADMINS.map((admin) => ({ id: admin.accountId, name: admin.name }))}
      hasMore
    />
  );
}
