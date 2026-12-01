import { describe, expect, it } from "vitest";

import { CLAIM_MESSAGE_MAX, claimSchema } from "./claim";

const PERSON = "b6000000-0000-0000-0000-0000000000aa";

describe("claimSchema", () => {
  it("trims the message and turns an empty one into null", () => {
    expect(
      claimSchema.parse({ personId: PERSON, message: "  I'm Rahim  ", position: null }),
    ).toEqual({ personId: PERSON, message: "I'm Rahim", position: null });
    expect(
      claimSchema.parse({ personId: PERSON, message: "   ", position: null }).message,
    ).toBeNull();
  });

  it("accepts a position for a profile that has none", () => {
    expect(claimSchema.parse({ personId: PERSON, message: "", position: "DEF" }).position).toBe(
      "DEF",
    );
  });

  it("refuses a long message, an unknown position or a bad id", () => {
    expect(
      claimSchema.safeParse({
        personId: PERSON,
        message: "x".repeat(CLAIM_MESSAGE_MAX + 1),
        position: null,
      }).success,
    ).toBe(false);
    expect(claimSchema.safeParse({ personId: PERSON, message: "", position: "ST" }).success).toBe(
      false,
    );
    expect(claimSchema.safeParse({ personId: "nope", message: "", position: null }).success).toBe(
      false,
    );
  });

  it("allows exactly the maximum message length", () => {
    const message = "x".repeat(CLAIM_MESSAGE_MAX);
    expect(claimSchema.parse({ personId: PERSON, message, position: null }).message).toBe(message);
  });
});
