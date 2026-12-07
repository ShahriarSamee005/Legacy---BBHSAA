import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { RatingSettingsForm } from "@/features/administration/rating-settings-form";
import { getPreviewPlayers, getRatingSettings } from "@/features/administration/settings-queries";
import { APP_TIMEZONE } from "@/lib/validations/profile";

export const metadata: Metadata = { title: "Settings · Admin · Legacy" };

// /admin/settings (appflow.md 1; design.md 11.4; prd.md 6.4; schema.md 4.6; step 4.6): the rating
// weights form with a live preview of three real players' cards. Saving recalculates every rating
// in the database. The admin check runs in the admin layout.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

export default async function AdminSettingsPage() {
  const [settings, players] = await Promise.all([getRatingSettings(), getPreviewPlayers()]);
  const changed =
    settings.updatedAt && settings.updatedBy
      ? `Changed ${dateFormat.format(new Date(settings.updatedAt))} by ${settings.updatedBy}.`
      : "The starting formula (prd 6.4); not changed yet.";

  return (
    <>
      <PageHeader title="Settings" subtitle={`Rating weights. ${changed}`} />
      <div className="page-container pb-12">
        <RatingSettingsForm initialWeights={settings.weights} players={players} />
      </div>
    </>
  );
}
