import { describe, expect, it } from "vitest";

import { SLUG_MAX, SLUG_PATTERN, slugify, tournamentSlug, uniqueSlug } from "./slug";

describe("slugify", () => {
  it.each([
    ["Alumni Cup", "alumni-cup"],
    ["  Winter   Sixes!! ", "winter-sixes"],
    ["Blue Bird's Futsal — 7-a-side", "blue-bird-s-futsal-7-a-side"],
    ["Café Olé", "cafe-ole"],
    ["---", ""],
  ])("%j → %j", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it("never ends on a hyphen after cutting to the maximum length", () => {
    const slug = slugify(`${"a".repeat(SLUG_MAX - 1)} b`);
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX);
    expect(slug).toMatch(SLUG_PATTERN);
  });
});

describe("tournamentSlug", () => {
  it("adds the season", () => {
    expect(tournamentSlug("Alumni Cup", 2026)).toBe("alumni-cup-2026");
  });

  it("doesn't repeat a season the name already has", () => {
    expect(tournamentSlug("Alumni Cup 2026", 2026)).toBe("alumni-cup-2026");
  });

  it("keeps the season when the name is very long", () => {
    const slug = tournamentSlug("x".repeat(100), 2026);
    expect(slug.endsWith("-2026")).toBe(true);
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX);
    expect(slug).toMatch(SLUG_PATTERN);
  });

  it("falls back to the season for a name with no letters", () => {
    expect(tournamentSlug("!!!", 2026)).toBe("2026");
  });
});

describe("uniqueSlug", () => {
  it("keeps a free slug", () => {
    expect(uniqueSlug("alumni-cup-2026", ["winter-sixes-2026"])).toBe("alumni-cup-2026");
  });

  it("adds the first free number", () => {
    expect(uniqueSlug("alumni-cup-2026", ["alumni-cup-2026", "alumni-cup-2026-2"])).toBe(
      "alumni-cup-2026-3",
    );
  });

  it("stays within the maximum length", () => {
    const long = "a".repeat(SLUG_MAX);
    const slug = uniqueSlug(long, [long]);
    expect(slug.length).toBe(SLUG_MAX);
    expect(slug.endsWith("-2")).toBe(true);
  });
});
