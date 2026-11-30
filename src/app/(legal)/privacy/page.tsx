import type { Metadata } from "next";

import { legalSource } from "@/features/legal/legal-source";
import { Markdown } from "@/features/legal/render-markdown";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Privacy policy · Legacy",
  description: "What Legacy collects, what is public, and how to have your data deleted.",
};

// /privacy (appflow.md 1), from docs/legal/privacy.md. Facebook needs this URL to go Live.
export default function PrivacyPage() {
  return <Markdown source={legalSource("privacy")} />;
}
