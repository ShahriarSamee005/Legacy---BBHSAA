// Restore a backup into LOCAL Supabase (plan.md 5.7 and Gate 5: "Database dump restore tested").
//
//   pnpm db:restore-local backups/<folder> --yes
//
// Wipes the local database (like `pnpm db:reset`, local accounts included), re-applies the
// migrations without the sample seed, then loads the backup's data.sql with triggers off, so the
// rows land exactly as dumped. It only ever touches local Supabase: it never passes --remote, and
// it loads the data through the local database container. schema.sql and roles.sql are kept for a
// full restore into a new cloud project (Supabase's restore guide; docs/operations.md).

import { execFileSync, execSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const folder = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
const data = folder ? join(folder, "data.sql") : null;
if (!data || !existsSync(data)) {
  console.error("Usage: pnpm db:restore-local backups/<folder> --yes  (the folder needs data.sql)");
  process.exit(2);
}
if (!process.argv.includes("--yes")) {
  console.error(
    "This wipes the LOCAL database (sample data and local accounts) and loads the backup.\n" +
      "Run again with --yes to go ahead.",
  );
  process.exit(2);
}

/** Runs `pnpm -s supabase …` (one quoted command line: Windows needs a shell for pnpm). */
const supabase = (args) =>
  execSync(
    ["pnpm", "-s", "supabase", ...args].map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(" "),
    {
      stdio: "inherit",
    },
  );

console.log("→ resetting local Supabase to the migrations (no seed)");
supabase(["db", "reset", "--no-seed"]);

// What a local copy needs: every public table, the logins (auth.users, auth.identities) and the
// storage rows (buckets, file records; the files themselves aren't in a dump). Supabase's internal
// tables (sessions, tokens, storage internals) are left out: postgres can't write some of them,
// and a copy has no use for live sessions.
const KEEP = new Set(["auth.users", "auth.identities", "storage.buckets", "storage.objects"]);
const keepTable = (schema, table) => schema === "public" || KEEP.has(`${schema}.${table}`);

/** data.sql with only the COPY blocks (and public sequence values) the copy needs. */
function filterDump(sql) {
  const out = [];
  let skipping = false;
  for (const line of sql.split("\n")) {
    if (skipping) {
      if (line === "\\.") skipping = false; // the end of a COPY block
      continue;
    }
    const copy = line.match(/^COPY "?([a-z_]+)"?\."?([a-z_]+)"?/);
    if (copy && !keepTable(copy[1], copy[2])) {
      skipping = true;
      continue;
    }
    const setval = line.match(/setval\('"?([a-z_]+)"?\./);
    if (setval && setval[1] !== "public") continue;
    out.push(line);
  }
  return out.join("\n");
}

// Rows the migrations made (rating_config, the storage buckets) go first, so the backup's own rows
// load without clashing; replica mode keeps triggers and FK checks off while loading.
const prelude = `
set session_replication_role = replica;
do $$
declare t record;
begin
  for t in select schemaname, tablename from pg_tables where schemaname = 'public' loop
    execute format('truncate table %I.%I cascade', t.schemaname, t.tablename);
  end loop;
end $$;
delete from storage.objects;
delete from storage.buckets;
`;
const container = "supabase_db_bbhsaaft";
console.log(`→ loading ${data} into ${container}`);
const load = spawnSync(
  "docker",
  [
    "exec",
    "-i",
    container,
    "psql",
    "-U",
    "postgres",
    "-v",
    "ON_ERROR_STOP=1",
    "--single-transaction",
    "-q",
  ],
  {
    input: prelude + filterDump(readFileSync(data, "utf8")),
    stdio: ["pipe", "inherit", "inherit"],
  },
);
if (load.status !== 0) {
  console.error("The restore failed; local Supabase is left reset with no data.");
  process.exit(1);
}

const counts = execFileSync(
  "docker",
  [
    "exec",
    "-i",
    container,
    "psql",
    "-U",
    "postgres",
    "-At",
    "-c",
    "select 'accounts ' || (select count(*) from public.accounts) || ' · people ' || (select count(*) from public.people) || ' · teams ' || (select count(*) from public.teams) || ' · matches ' || (select count(*) from public.matches) || ' · events ' || (select count(*) from public.match_events)",
  ],
  { encoding: "utf8" },
);
console.log(`\nRestored: ${counts.trim()}`);
console.log(
  "Compare these with the cloud project (Supabase → Table editor). Sign-ins on the local copy use the restored accounts.",
);
