import { describe, expect, it } from "vitest";

import {
  createFootballIdSchema,
  currentYear,
  updateProfileSchema,
  type ProfileFormValues,
} from "./profile";

const valid: ProfileFormValues = {
  fullName: "  Karim Ahmed ",
  nickname: "",
  batchYear: "2015",
  position: "FWD",
  phone: " +880 1712-345678 ",
};

function errorsOf(result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) {
  return result.success ? [] : result.error!.issues.map((issue) => issue.path.join("."));
}

describe("createFootballIdSchema", () => {
  it("trims text and turns empty optional fields into null", () => {
    const parsed = createFootballIdSchema.parse(valid);
    expect(parsed).toEqual({
      fullName: "Karim Ahmed",
      nickname: null,
      batchYear: 2015,
      position: "FWD",
      phone: "+880 1712-345678",
    });
  });

  it("allows leaving batch and phone empty", () => {
    const parsed = createFootballIdSchema.parse({ ...valid, batchYear: " ", phone: "" });
    expect(parsed.batchYear).toBeNull();
    expect(parsed.phone).toBeNull();
  });

  it("matches the database's field rules", () => {
    expect(errorsOf(createFootballIdSchema.safeParse({ ...valid, fullName: "X" }))).toEqual([
      "fullName",
    ]);
    expect(
      errorsOf(createFootballIdSchema.safeParse({ ...valid, fullName: "a".repeat(81) })),
    ).toEqual(["fullName"]);
    expect(
      errorsOf(createFootballIdSchema.safeParse({ ...valid, nickname: "n".repeat(31) })),
    ).toEqual(["nickname"]);
    expect(errorsOf(createFootballIdSchema.safeParse({ ...valid, batchYear: "1960" }))).toEqual([
      "batchYear",
    ]);
    expect(
      errorsOf(
        createFootballIdSchema.safeParse({ ...valid, batchYear: String(currentYear() + 1) }),
      ),
    ).toEqual(["batchYear"]);
    expect(errorsOf(createFootballIdSchema.safeParse({ ...valid, batchYear: "20x5" }))).toEqual([
      "batchYear",
    ]);
    expect(errorsOf(createFootballIdSchema.safeParse({ ...valid, position: "" }))).toEqual([
      "position",
    ]);
    expect(errorsOf(createFootballIdSchema.safeParse({ ...valid, phone: "call me" }))).toEqual([
      "phone",
    ]);
    expect(errorsOf(createFootballIdSchema.safeParse({ ...valid, phone: "123456" }))).toEqual([
      "phone",
    ]);
  });

  it("accepts the edges of the rules", () => {
    expect(createFootballIdSchema.safeParse({ ...valid, fullName: "Al" }).success).toBe(true);
    expect(createFootballIdSchema.safeParse({ ...valid, batchYear: "1961" }).success).toBe(true);
    expect(
      createFootballIdSchema.safeParse({ ...valid, batchYear: String(currentYear()) }).success,
    ).toBe(true);
    expect(createFootballIdSchema.safeParse({ ...valid, phone: "(017) 123" }).success).toBe(true);
  });
});

describe("updateProfileSchema", () => {
  it("adds an optional bio up to 300 characters", () => {
    expect(updateProfileSchema.parse({ ...valid, bio: "  Left foot  " }).bio).toBe("Left foot");
    expect(updateProfileSchema.parse({ ...valid, bio: "" }).bio).toBeNull();
    expect(errorsOf(updateProfileSchema.safeParse({ ...valid, bio: "b".repeat(301) }))).toEqual([
      "bio",
    ]);
  });
});

describe("currentYear", () => {
  it("uses Asia/Dhaka time (UTC+6), like the database", () => {
    // 31 Dec 2026 20:00 UTC is already 1 Jan 2027 in Dhaka
    expect(currentYear(new Date("2026-12-31T20:00:00Z"))).toBe(2027);
    expect(currentYear(new Date("2026-12-31T17:00:00Z"))).toBe(2026);
  });
});
