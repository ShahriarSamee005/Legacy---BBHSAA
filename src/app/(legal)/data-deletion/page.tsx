import type { Metadata } from "next";

import { legalSource } from "@/features/legal/legal-source";
import { Markdown } from "@/features/legal/render-markdown";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Data deletion · Legacy",
  description: "How to ask for your Legacy data to be deleted.",
};

// /data-deletion (appflow.md 1, prd.md 6.5 rule 7), from docs/legal/data-deletion.md. Facebook
// needs this URL to go Live.
export default function DataDeletionPage() {
  return <Markdown source={legalSource("data-deletion")} />;
}
