// Web addresses for tournaments (schema.md 4.3: 2–80 characters of a–z, 0–9 and single hyphens,
// no hyphen at either end). Made from the name and season ("Alumni Cup" 2026 → "alumni-cup-2026");
// the admin can change it while the tournament is a draft (decided 2026-12-07, step 3.3).

export const SLUG_MAX = 80;
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Lower-case words joined by single hyphens; accents dropped, anything else becomes a break. */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
}

/** The tournament's suggested address: its name, plus the season unless the name already has it. */
export function tournamentSlug(name: string, seasonYear: number | null): string {
  const base = slugify(name);
  if (!seasonYear) return base;
  const season = String(seasonYear);
  if (base.split("-").includes(season)) return base;
  const room = SLUG_MAX - season.length - 1;
  const trimmed = base.slice(0, room).replace(/-+$/g, "");
  return trimmed ? `${trimmed}-${season}` : season;
}

/** `slug`, or `slug-2`, `slug-3`, … — the first one not in `taken`. */
export function uniqueSlug(slug: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(slug)) return slug;
  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const candidate = `${slug.slice(0, SLUG_MAX - suffix.length).replace(/-+$/g, "")}${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
}
