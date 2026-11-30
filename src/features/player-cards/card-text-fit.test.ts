import { describe, expect, it } from "vitest";

import { fitName, fitTeamName, NAME_MAX_WIDTH, TEAM_MAX_WIDTH, textWidth } from "./card-text-fit";

describe("textWidth", () => {
  it("is close to the browser measurement of the mock's name (201 px at 32 px, 700 italic)", () => {
    // docs/card-mock.html renders "Rahim Chowdhury" 201.16 px wide.
    // Kerning is ignored, so the estimate may be a little wider, never narrower.
    const width = textWidth("Rahim Chowdhury", 32, 700);
    expect(width).toBeGreaterThanOrEqual(201.1);
    expect(width).toBeLessThan(203);
  });

  it("scales with font size", () => {
    expect(textWidth("Abc", 16, 600)).toBeCloseTo(textWidth("Abc", 32, 600) / 2, 5);
  });

  it("measures accented letters by their base letter", () => {
    expect(textWidth("é", 100, 700)).toBe(textWidth("e", 100, 700));
  });

  it("treats unknown characters as wide, to stay on the safe side", () => {
    expect(textWidth("你", 100, 700)).toBeGreaterThanOrEqual(textWidth("M", 100, 700));
  });
});

describe("fitName (design.md 8.8)", () => {
  it("keeps a normal name at 32 px", () => {
    expect(fitName("Rahim Chowdhury")).toEqual({
      text: "Rahim Chowdhury",
      size: 32,
      truncated: false,
    });
  });

  it("shrinks a long name between 32 and 24 px until it fits 300 px", () => {
    const fitted = fitName("Mohammed Shahriar Kabir Khan");
    expect(fitted.text).toBe("Mohammed Shahriar Kabir Khan");
    expect(fitted.size).toBeLessThan(32);
    expect(fitted.size).toBeGreaterThanOrEqual(24);
    expect(textWidth(fitted.text, fitted.size, 700)).toBeLessThanOrEqual(NAME_MAX_WIDTH);
    // the next size up would not fit
    expect(textWidth(fitted.text, fitted.size + 1, 700)).toBeGreaterThan(NAME_MAX_WIDTH);
  });

  it("falls back to first + last name when even 24 px is too wide", () => {
    const fitted = fitName("Muhammad Abdur Rahman Chowdhury");
    expect(fitted.text).toBe("Muhammad Chowdhury");
    expect(fitted.truncated).toBe(false);
    expect(textWidth(fitted.text, fitted.size, 700)).toBeLessThanOrEqual(NAME_MAX_WIDTH);
  });

  it("cuts with an ellipsis at 24 px when nothing fits", () => {
    expect(fitName("Abdulmuhaiminulislamchowdhurykhan")).toEqual({
      text: "Abdulmuhaiminulislamchowdhurykhan",
      size: 24,
      truncated: true,
    });
  });

  it("tidies extra spaces", () => {
    expect(fitName("  Rahim   Chowdhury ").text).toBe("Rahim Chowdhury");
  });
});

describe("fitTeamName (design.md 8.8)", () => {
  it("keeps a short team name at 20 px", () => {
    expect(fitTeamName("Blue Falcons FC")).toEqual({
      text: "Blue Falcons FC",
      size: 20,
      truncated: false,
    });
  });

  it("shrinks to as small as 16 px", () => {
    const fitted = fitTeamName("Blue Bird Alumni Veterans Football Club");
    expect(fitted.size).toBeLessThan(20);
    expect(fitted.size).toBeGreaterThanOrEqual(16);
    expect(textWidth(fitted.text, fitted.size, 600)).toBeLessThanOrEqual(TEAM_MAX_WIDTH);
  });

  it("cuts with an ellipsis at 16 px after that", () => {
    expect(fitTeamName("Blue Bird High School Alumni Veterans Football Club")).toMatchObject({
      size: 16,
      truncated: true,
    });
  });
});
