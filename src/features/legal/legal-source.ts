import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";

// The legal pages are built from docs/legal/*.md (one source to edit). Read at build time only:
// the pages are static.
export function legalSource(name: "privacy" | "data-deletion"): string {
  return readFileSync(join(process.cwd(), "docs", "legal", `${name}.md`), "utf8");
}
