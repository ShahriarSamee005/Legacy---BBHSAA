import { describe, expect, it } from "vitest";

import { contrastRatio, NAVY_900, parseHex, readableTextOn } from "./color";

describe("parseHex", () => {
  it("reads 6- and 3-digit hex, any case", () => {
    expect(parseHex("#8B1E3F")).toEqual([139, 30, 63]);
    expect(parseHex("#fff")).toEqual([255, 255, 255]);
    expect(parseHex("2460a8")).toEqual([36, 96, 168]);
  });

  it("rejects anything else", () => {
    expect(parseHex("red")).toBeNull();
    expect(parseHex("#12345")).toBeNull();
  });
});

describe("contrastRatio", () => {
  it("is 21 for black on white and 1 for a colour on itself", () => {
    expect(contrastRatio("#000", "#fff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#2460A8", "#2460A8")).toBeCloseTo(1, 5);
  });
});

describe("readableTextOn (design.md 3.4)", () => {
  it("uses white on dark team colours", () => {
    expect(readableTextOn("#8b1e3f")).toBe("#FFFFFF");
    expect(readableTextOn("#2460A8")).toBe("#FFFFFF");
    expect(readableTextOn("#1D2F63")).toBe("#FFFFFF");
  });

  it("uses navy-900 on light team colours", () => {
    expect(readableTextOn("#facc15")).toBe(NAVY_900);
    expect(readableTextOn("#ffffff")).toBe(NAVY_900);
  });

  it("switches exactly at 4.5:1 for white", () => {
    // #767676 is the classic 4.54:1 grey; #777777 is 4.48:1.
    expect(readableTextOn("#767676")).toBe("#FFFFFF");
    expect(readableTextOn("#777777")).toBe(NAVY_900);
  });
});
