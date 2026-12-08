// Database backup (plan.md 5.7, teckstack.md 11 "Free-plan limits": Supabase Free has no backups).
//
//   pnpm db:backup            dumps the LINKED cloud project (run `pnpm supabase link` once; the
//                             CLI asks for the database password, or reads SUPABASE_DB_PASSWORD)
//   pnpm db:backup --local    dumps local Supabase instead (to try the backup and restore safely)
//
// Writes backups/<date>_<time>[-local]/ with roles.sql, schema.sql and data.sql (the three files
// Supabase's own restore guide uses). backups/ is git-ignored: the dump holds players' emails and
// phone numbers, so keep it on your machine and copy it somewhere private (an external drive, a
// private cloud folder), never into the repo. Storage files (photos, logos) are not in the dump.
// Restore test: pnpm db:restore-local backups/<folder> --yes (docs/operations.md).

import { execSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

const local = process.argv.includes("--local");
const stamp = new Date().toISOString().slice(0, 16).replace("T", "_").replace(":", "");
const dir = join("backups", `${stamp}${local ? "-local" : ""}`);
mkdirSync(dir, { recursive: true });

const target = local ? [] : ["--remote"];
/** Runs `pnpm -s supabase …` (one quoted command line: Windows needs a shell for pnpm). */
const supabase = (args) =>
  execSync(
    ["pnpm", "-s", "supabase", ...args].map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(" "),
    {
      stdio: "inherit",
    },
  );
const dump = (file, flags) => {
  console.log(`→ ${file}`);
  supabase(["db", "dump", ...target, ...flags, "-f", join(dir, file)]);
};

console.log(`Backing up the ${local ? "LOCAL" : "linked cloud"} database into ${dir}/`);
dump("roles.sql", ["--role-only"]);
dump("schema.sql", []);
dump("data.sql", ["--data-only", "--use-copy"]);

for (const file of ["roles.sql", "schema.sql", "data.sql"]) {
  const kb = Math.round(statSync(join(dir, file)).size / 1024);
  console.log(`  ${file}  ${kb} KB`);
}
console.log(`\nDone. Copy ${dir}/ somewhere private off this machine; it contains personal data.`);
