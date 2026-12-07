import { describe, expect, it } from "vitest";

import { emailSchema, personIdSchema, reasonSchema, reportSchema } from "./moderation";

describe("reasonSchema (schema.md 6)", () => {
  it("trims and accepts 3–500 characters", () => {
    expect(reasonSchema.parse("  Fake profile  ")).toBe("Fake profile");
    expect(reasonSchema.safeParse("abc").success).toBe(true);
    expect(reasonSchema.safeParse("x".repeat(500)).success).toBe(true);
  });

  it("refuses an empty, too short or too long reason", () => {
    expect(reasonSchema.safeParse("   ").success).toBe(false);
    expect(reasonSchema.safeParse(" ab ").error?.issues[0]?.message).toBe(
      "Give a reason (at least 3 characters).",
    );
    expect(reasonSchema.safeParse("x".repeat(501)).error?.issues[0]?.message).toBe(
      "Keep the reason under 500 characters.",
    );
  });
});

describe("personIdSchema", () => {
  it("accepts a uuid only", () => {
    expect(personIdSchema.safeParse("5eed0000-0000-4000-8000-000000000001").success).toBe(true);
    expect(personIdSchema.safeParse("not-an-id").success).toBe(false);
  });
});

describe("emailSchema", () => {
  it("trims and lower-cases", () => {
    expect(emailSchema.parse("  Rahim@Example.COM ")).toBe("rahim@example.com");
  });
  it("refuses something that isn't an email", () => {
    expect(emailSchema.safeParse("rahim").success).toBe(false);
  });
});

describe("reportSchema (schema.md 6 report_profile)", () => {
  const personId = "5eed0000-0000-4000-8000-000000000001";

  it("trims the note and sends an empty one as null", () => {
    expect(reportSchema.parse({ personId, reason: "other", note: "  Not him  " }).note).toBe(
      "Not him",
    );
    expect(reportSchema.parse({ personId, reason: "inappropriate_photo", note: "   " }).note).toBe(
      null,
    );
  });

  it("needs a known reason", () => {
    expect(
      reportSchema.safeParse({ personId, reason: "", note: "" }).error?.issues[0]?.message,
    ).toBe("Pick a reason.");
    expect(reportSchema.safeParse({ personId, reason: "spam", note: "" }).success).toBe(false);
  });

  it("refuses a note over 500 characters and a bad id", () => {
    expect(
      reportSchema.safeParse({ personId, reason: "other", note: "x".repeat(501) }).error?.issues[0]
        ?.message,
    ).toBe("Keep the note under 500 characters.");
    expect(
      reportSchema.safeParse({ personId, reason: "other", note: "x".repeat(500) }).success,
    ).toBe(true);
    expect(reportSchema.safeParse({ personId: "x", reason: "other", note: "" }).success).toBe(
      false,
    );
  });
});
