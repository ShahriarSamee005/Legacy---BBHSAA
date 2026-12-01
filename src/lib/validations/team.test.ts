import { describe, expect, it } from "vitest";

import { DEFAULT_TEAM_COLOR, teamDetailsSchema } from "./team";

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
