import { describe, expect, it } from "vitest";

import { DEFAULT_TEAM_COLOR, newOwnerSchema, teamDetailsSchema } from "./team";

describe("teamDetailsSchema", () => {
  it("trims the name, upper-cases the short name and normalises the colour", () => {
    const result = teamDetailsSchema.parse({
      name: "  Test FC ",
      shortName: " tfc ",
      primaryColor: " #abc ",
    });
    expect(result).toEqual({ name: "Test FC", shortName: "TFC", primaryColor: "#AABBCC" });
  });

  it("uses the default colour when none is given", () => {
    expect(
      teamDetailsSchema.parse({ name: "Test FC", shortName: "TFC", primaryColor: "" }),
    ).toEqual({ name: "Test FC", shortName: "TFC", primaryColor: DEFAULT_TEAM_COLOR });
  });

  it.each([
    ["X", "name too short"],
    ["x".repeat(61), "name too long"],
  ])("refuses %s (%s)", (name) => {
    const result = teamDetailsSchema.safeParse({ name, shortName: "TFC", primaryColor: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["name"]);
  });

  it.each(["AB", "ABCDE", "TF1", "T F", ""])("refuses the short name %j", (shortName) => {
    const result = teamDetailsSchema.safeParse({ name: "Test FC", shortName, primaryColor: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Short name must be 3–4 letters.");
  });

  it("accepts a hex colour without the hash", () => {
    expect(
      teamDetailsSchema.parse({ name: "Test FC", shortName: "TFC", primaryColor: "ff0000" })
        .primaryColor,
    ).toBe("#FF0000");
  });

  it.each(["blue", "#12345", "#GGGGGG"])("refuses the colour %j", (primaryColor) => {
    const result = teamDetailsSchema.safeParse({ name: "Test FC", shortName: "TFC", primaryColor });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["primaryColor"]);
  });
});

describe("newOwnerSchema", () => {
  it("needs only a name; empty batch and phone become null", () => {
    expect(newOwnerSchema.parse({ fullName: "  Old Owner ", batchYear: "", phone: " " })).toEqual({
      fullName: "Old Owner",
      batchYear: null,
      phone: null,
    });
  });

  it("keeps a batch year and a phone", () => {
    expect(
      newOwnerSchema.parse({ fullName: "Old Owner", batchYear: "1999", phone: "+880 1700-000000" }),
    ).toEqual({ fullName: "Old Owner", batchYear: 1999, phone: "+880 1700-000000" });
  });

  it("refuses a missing name, a bad batch year and a bad phone", () => {
    const result = newOwnerSchema.safeParse({ fullName: "X", batchYear: "1950", phone: "abc" });
    expect(result.success).toBe(false);
    const fields = result.error!.issues.map((issue) => issue.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["fullName", "batchYear", "phone"]));
  });
});
