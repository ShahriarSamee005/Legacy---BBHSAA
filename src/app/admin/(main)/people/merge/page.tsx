import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { mergePeople } from "@/features/administration/merge-actions";
import { MergePeopleForm } from "@/features/administration/merge-people-form";
import {
  getAdminPersonCard,
  getMergePreview,
  suggestKeep,
} from "@/features/administration/merge-queries";
import { personIdSchema } from "@/lib/validations/moderation";

// /admin/people/merge?drop={id}&with={id}&keep={id} (appflow.md 13e, design.md 11.4; step 5.2):
// the row's person, the duplicate picked with PersonSearch, which one to keep, the preview and
// Merge. Unknown or deleted people are a 404.

const uuid = (value: string | string[] | undefined) => {
  const parsed = personIdSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

export default async function MergePeoplePage({ searchParams }: PageProps<"/admin/people/merge">) {
  const query = await searchParams;
  const dropParam = uuid(query.drop);
  const withParam = uuid(query.with);
  if (!dropParam) notFound();

  const [rowPerson, other] = await Promise.all([
    getAdminPersonCard(dropParam),
    withParam && withParam !== dropParam ? getAdminPersonCard(withParam) : null,
  ]);
  if (!rowPerson) notFound();

  let keepId: string | null = null;
  let preview = null;
  if (other) {
    const keepParam = uuid(query.keep);
    keepId =
      keepParam === rowPerson.id || keepParam === other.id
        ? keepParam
        : suggestKeep(rowPerson, other);
    const dropId = keepId === rowPerson.id ? other.id : rowPerson.id;
    preview = await getMergePreview(keepId, dropId);
  }

  return (
    <>
      <PageHeader
        title={`Merge ${rowPerson.fullName}`}
        subtitle="Two profiles of one player become one."
        actions={
          <Button asChild variant="outline">
            <Link href={`/admin/people?q=${encodeURIComponent(rowPerson.fullName)}`}>
              <ArrowLeft aria-hidden strokeWidth={1.75} />
              People
            </Link>
          </Button>
        }
      />
      <div className="page-container flex max-w-3xl flex-col gap-6 pb-12">
        <MergePeopleForm
          // a new pair starts the form afresh (switching which one to keep keeps what was typed)
          key={`${rowPerson.id}:${other?.id ?? ""}`}
          rowPerson={rowPerson}
          other={other}
          keepId={keepId}
          preview={preview}
          onMerge={mergePeople}
        />
      </div>
    </>
  );
}
