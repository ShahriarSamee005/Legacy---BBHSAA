import { describe, expect, it } from "vitest";

import {
  contrastRatio,
  NAVY_900,
  needsOutlineOnNavy,
  normalizeHex,
  parseHex,
  readableTextOn,
  rgbToHex,
} from "./color";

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

describe("needsOutlineOnNavy (design.md 3.4)", () => {
  it("outlines colours too close to navy-900", () => {
    expect(needsOutlineOnNavy("#0C183C")).toBe(true); // navy itself
    expect(needsOutlineOnNavy("#1D2F63")).toBe(true); // navy-700
    expect(needsOutlineOnNavy("#8B1E3F")).toBe(true); // deep maroon, ≈1.6:1
    expect(needsOutlineOnNavy("#2460A8")).toBe(true); // royal-500 (the default), ≈2.3:1
  });

  it("leaves readable colours alone", () => {
    expect(needsOutlineOnNavy("#0BA8E4")).toBe(false); // sky-500
    expect(needsOutlineOnNavy("#FACC15")).toBe(false);
    expect(needsOutlineOnNavy("#FFFFFF")).toBe(false);
  });
});

describe("normalizeHex", () => {
  it("expands and upper-cases", () => {
    expect(normalizeHex("#abc")).toBe("#AABBCC");
    expect(normalizeHex("2460a8")).toBe("#2460A8");
    expect(normalizeHex(" #FF0000 ")).toBe("#FF0000");
  });

  it("returns null for anything else", () => {
    expect(normalizeHex("blue")).toBeNull();
    expect(normalizeHex("#12345")).toBeNull();
  });
});

describe("rgbToHex", () => {
  it("formats a sampled pixel", () => {
    expect(rgbToHex([36, 96, 168])).toBe("#2460A8");
    expect(rgbToHex([0, 0, 0])).toBe("#000000");
  });
});
