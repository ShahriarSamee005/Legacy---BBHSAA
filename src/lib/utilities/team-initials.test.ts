import { describe, expect, it } from "vitest";

import { teamInitials } from "./team-initials";

describe("teamInitials (design.md 8.8)", () => {
  it("takes the first letter of each word", () => {
    expect(teamInitials("Green Valley Rovers")).toBe("GVR");
    expect(teamInitials("Blue Falcons")).toBe("BF");
  });

  it("stops at 3 letters", () => {
    expect(teamInitials("Blue Bird Alumni Veterans Football Club")).toBe("BBA");
  });

  it("uses the first 3 letters of a one-word name", () => {
    expect(teamInitials("Phoenix")).toBe("PHO");
    expect(teamInitials("Ox")).toBe("OX");
  });

  it("is always uppercase", () => {
    expect(teamInitials("old birds united")).toBe("OBU");
  });

  it("ignores punctuation and extra spaces", () => {
    expect(teamInitials("  Sylhet   Strikers  F.C. ")).toBe("SSF");
    expect(teamInitials("Batch '98 - United")).toBe("B9U");
    expect(teamInitials("Phoenix!")).toBe("PHO");
  });

  it("keeps non-English letters", () => {
    expect(teamInitials("Élan Sporting")).toBe("ÉS");
  });

  it("returns an empty string when there are no letters", () => {
    expect(teamInitials("")).toBe("");
    expect(teamInitials(" - ")).toBe("");
  });
});
