// Copies MediaPipe's wasm runtime from node_modules into public/mediapipe/wasm/ so the photo step
// loads it from our own domain (teckstack.md 7), always matching the installed
// @mediapipe/tasks-vision version. Runs before `pnpm dev` and `pnpm build`; the output is
// git-ignored. Only the non-module pair is copied: FilesetResolver.forVisionTasks(path) uses it
// by default.
import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// The package's "exports" hide package.json, so use its folder in node_modules directly.
const source = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const target = join(root, "public", "mediapipe", "wasm");

mkdirSync(target, { recursive: true });
for (const file of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  const from = join(source, file);
  const to = join(target, file);
  let fresh = false;
  try {
    const a = statSync(from);
    const b = statSync(to);
    fresh = a.size === b.size && a.mtimeMs <= b.mtimeMs;
  } catch {
    // not copied yet
  }
  if (!fresh) copyFileSync(from, to);
}
console.log("MediaPipe wasm ready in public/mediapipe/wasm/");
