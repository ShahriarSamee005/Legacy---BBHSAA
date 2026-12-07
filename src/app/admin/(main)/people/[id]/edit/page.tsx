import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { updatePerson } from "@/features/administration/edit-person-actions";
import { EditPersonForm } from "@/features/administration/edit-person-form";
import { getAdminPersonCard } from "@/features/administration/merge-queries";
import { getMyPersonId } from "@/features/people/queries";
import { personIdSchema } from "@/lib/validations/moderation";

// /admin/people/[id]/edit (appflow.md 13e, design.md 11.4; step 5.2): an admin edits any person's
// details. His own profile is edited on /me. Unknown or deleted people are a 404.
export default async function EditPersonPage({ params }: PageProps<"/admin/people/[id]/edit">) {
  const { id } = await params;
  const personId = personIdSchema.safeParse(id);
  if (!personId.success) notFound();
  const [person, myPersonId] = await Promise.all([
    getAdminPersonCard(personId.data),
    getMyPersonId(),
  ]);
  if (!person) notFound();

  const back = (
    <Button asChild variant="outline">
      <Link href={`/admin/people?q=${encodeURIComponent(person.fullName)}`}>
        <ArrowLeft aria-hidden strokeWidth={1.75} />
        People
      </Link>
    </Button>
  );

  return (
    <>
      <PageHeader
        title={`Edit ${person.fullName}`}
        subtitle={
          person.account ? `Claimed by ${person.account.email ?? "an account"}` : "Unclaimed"
        }
        actions={back}
      />
      <div className="page-container flex max-w-xl flex-col gap-5 pb-12">
        {person.id === myPersonId ? (
          <EmptyState
            message="This is your own profile. Edit it on Me."
            action={{ label: "Go to Me", href: "/me" }}
          />
        ) : (
          <EditPersonForm
            hasFootballId={person.hasFootballId}
            defaultValues={{
              fullName: person.fullName,
              nickname: person.nickname ?? "",
              batchYear: person.batchYear?.toString() ?? "",
              position: person.position ?? "",
              bio: person.bio ?? "",
              phone: person.phone ?? "",
              reason: "",
            }}
            action={updatePerson.bind(null, person.id, person.hasFootballId)}
          />
        )}
      </div>
    </>
  );
}
