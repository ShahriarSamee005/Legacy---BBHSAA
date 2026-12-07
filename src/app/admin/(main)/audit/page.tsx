import { PageHeader } from "@/components/layout/page-header";
import { AuditLog } from "@/features/administration/audit-log-list";
import {
  AUDIT_PAGE_SIZE,
  getAuditActorOptions,
  getAuditEntries,
  getAuditFilterNames,
  type AuditFilters,
} from "@/features/administration/audit-queries";
import { accountIdSchema, personIdSchema } from "@/lib/validations/moderation";

// /admin/audit (appflow.md 13f, design.md 11.4; step 5.4): the audit log, newest first, filtered
// by admin, match or person (?actor=, ?match=, ?person=), ?before= for older pages. Bad values are
// ignored rather than shown as errors.

const id = (value: string | string[] | undefined) => {
  const parsed = personIdSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

export default async function AdminAuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const query = await searchParams;
  const actor = accountIdSchema.safeParse(query.actor);
  const before =
    typeof query.before === "string" && /^\d{1,18}$/.test(query.before)
      ? Number(query.before)
      : null;
  const filters: AuditFilters = {
    match: id(query.match),
    person: id(query.person),
    actor: actor.success ? actor.data : null,
    before,
  };
  const [entries, names, actors] = await Promise.all([
    getAuditEntries(filters),
    getAuditFilterNames(filters),
    getAuditActorOptions(filters.actor),
  ]);

  return (
    <>
      <PageHeader title="Log" subtitle="Every admin action, with who did it and why." />
      <div className="page-container flex flex-col gap-6 pb-12">
        <AuditLog
          entries={entries}
          filters={filters}
          names={names}
          actors={actors}
          hasMore={entries.length === AUDIT_PAGE_SIZE}
        />
      </div>
    </>
  );
}
