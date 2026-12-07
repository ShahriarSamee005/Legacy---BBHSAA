// `pnpm test:visual` (teckstack.md 10 #19; step 4.5): runs e2e/visual inside the official
// Playwright Docker image (same version as @playwright/test), against the dev server on the host
// (start `pnpm dev` first). Extra arguments go to `playwright test`, e.g. --update-snapshots.
// pnpm's node_modules are links the Linux container can't follow, so the container installs its
// own @playwright/test in /tmp, copies in only the spec, the config and the mock, and copies the
// snapshots back (an npm cache volume keeps later runs quick).
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const { devDependencies } = JSON.parse(readFileSync("package.json", "utf8"));
const version = devDependencies["@playwright/test"];
const image = `mcr.microsoft.com/playwright:v${version}-noble`;
const args = process.argv
  .slice(2)
  .map((arg) => `'${arg.replace(/'/g, "'\''")}'`)
  .join(" ");

const script = [
  "set -e",
  "mkdir -p /tmp/vt/docs /tmp/vt/e2e && cd /tmp/vt",
  "npm init -y >/dev/null",
  `npm install --silent --no-audit --no-fund @playwright/test@${version}`,
  "cp /work/playwright.visual.config.ts . && cp -r /work/e2e/visual e2e/ && cp /work/docs/card-mock.html docs/",
  "set +e",
  `npx playwright test -c playwright.visual.config.ts ${args}`,
  "status=$?",
  "mkdir -p /work/e2e/visual/__snapshots__ && cp -r e2e/visual/__snapshots__/. /work/e2e/visual/__snapshots__/ 2>/dev/null",
  // failures: diff images to test-results/visual (gitignored) on the host
  "rm -rf /work/test-results/visual && mkdir -p /work/test-results/visual && cp -r test-results/. /work/test-results/visual/ 2>/dev/null",
  "exit $status",
].join("\n");

const result = spawnSync(
  "docker",
  [
    "run",
    "--rm",
    "--ipc=host",
    "--add-host=host.docker.internal:host-gateway",
    "-v",
    `${process.cwd()}:/work`,
    "-v",
    "legacy-visual-npm:/root/.npm",
    image,
    "sh",
    "-c",
    script,
  ],
  { stdio: "inherit" },
);
process.exit(result.status ?? 1);
