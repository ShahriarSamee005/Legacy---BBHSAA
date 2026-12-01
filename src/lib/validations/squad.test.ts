import { describe, expect, it } from "vitest";

import { addPlayerSchema, jerseyNumberSchema, nameWords } from "./squad";

describe("jerseyNumberSchema", () => {
  it("turns empty text into null (no number)", () => {
    expect(jerseyNumberSchema.parse("")).toBeNull();
    expect(jerseyNumberSchema.parse("   ")).toBeNull();
  });

  it("accepts 0 to 99", () => {
    expect(jerseyNumberSchema.parse("0")).toBe(0);
    expect(jerseyNumberSchema.parse("7")).toBe(7);
    expect(jerseyNumberSchema.parse("99")).toBe(99);
  });

  it("refuses anything else", () => {
    for (const bad of ["100", "-1", "7.5", "abc", "1e1"]) {
      expect(jerseyNumberSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("addPlayerSchema", () => {
  it("parses a full entry", () => {
    expect(
      addPlayerSchema.parse({
        fullName: "  Arif Rahman ",
        batchYear: "2009",
        position: "GK",
        jerseyNumber: "1",
      }),
    ).toEqual({ fullName: "Arif Rahman", batchYear: 2009, position: "GK", jerseyNumber: 1 });
  });

  it("allows no batch and no number", () => {
    const parsed = addPlayerSchema.parse({
      fullName: "Arif Rahman",
      batchYear: "",
      position: "DEF",
      jerseyNumber: "",
    });
    expect(parsed.batchYear).toBeNull();
    expect(parsed.jerseyNumber).toBeNull();
  });

  it("needs a name and a position", () => {
    const result = addPlayerSchema.safeParse({
      fullName: "A",
      batchYear: "",
      position: "",
      jerseyNumber: "",
    });
    expect(result.success).toBe(false);
    const paths = result.error!.issues.map((issue) => issue.path[0]);
    expect(paths).toContain("fullName");
    expect(paths).toContain("position");
  });
});

describe("nameWords", () => {
  it("keeps words of 3+ letters, lower-case, once", () => {
    expect(nameWords("Md. Arif Rahman")).toEqual(["arif", "rahman"]);
    expect(nameWords("Arif ARIF al Rahman")).toEqual(["arif", "rahman"]);
  });

  it("returns nothing for short names", () => {
    expect(nameWords("Al Bo")).toEqual([]);
  });
});
