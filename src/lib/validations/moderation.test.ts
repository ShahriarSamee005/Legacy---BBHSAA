import { describe, expect, it } from "vitest";

import { emailSchema, personIdSchema, reasonSchema, reportSchema } from "./moderation";
import { adminPersonSchema } from "./profile";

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
    // the local seed's ids aren't version 4 (Arif Rahman): admin actions must accept them too
    expect(personIdSchema.safeParse("5eed0000-0000-0000-0000-000000000003").success).toBe(true);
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

describe("adminPersonSchema (schema.md 6 admin_update_person, step 5.2)", () => {
  const values = {
    fullName: "  Rahim Chowdhury ",
    nickname: " ",
    batchYear: "2012",
    position: "DEF",
    bio: "",
    phone: "",
    reason: "  Name spelt wrong ",
  };

  it("trims, clears empty fields and needs a reason", () => {
    expect(adminPersonSchema(true).parse(values)).toEqual({
      fullName: "Rahim Chowdhury",
      nickname: null,
      batchYear: 2012,
      position: "DEF",
      bio: null,
      phone: null,
      reason: "Name spelt wrong",
    });
    expect(
      adminPersonSchema(true).safeParse({ ...values, reason: "x" }).error?.issues[0]?.path,
    ).toEqual(["reason"]);
  });

  it("needs a position with a football ID and drops it without one", () => {
    expect(adminPersonSchema(true).safeParse({ ...values, position: "" }).success).toBe(false);
    const owner = adminPersonSchema(false).parse({ ...values, position: "", bio: "ignored" });
    expect(owner.position).toBe(null);
    expect(owner.bio).toBe(null);
  });

  it("checks batch and phone like /me", () => {
    expect(adminPersonSchema(true).safeParse({ ...values, batchYear: "1950" }).success).toBe(false);
    expect(adminPersonSchema(true).safeParse({ ...values, phone: "call me" }).success).toBe(false);
  });
});
