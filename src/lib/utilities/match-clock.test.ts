import { describe, expect, it } from "vitest";

import { clockOffsetKey, formatMinute, matchMinute, MINUTE_MAX } from "./match-clock";

const KICKOFF = "2026-12-20T09:00:00.000Z";
const at = (minutes: number, seconds = 0) =>
  Date.parse(KICKOFF) + minutes * 60_000 + seconds * 1000;

describe("matchMinute", () => {
  it("counts the first minute as 1", () => {
    expect(matchMinute(KICKOFF, at(0, 5))).toBe(1);
    expect(matchMinute(KICKOFF, at(0, 59))).toBe(1);
    expect(matchMinute(KICKOFF, at(1))).toBe(2);
    expect(matchMinute(KICKOFF, at(29, 30))).toBe(30);
  });

  it("applies the device's adjustment", () => {
    expect(matchMinute(KICKOFF, at(10), 3)).toBe(14);
    expect(matchMinute(KICKOFF, at(10), -2)).toBe(9);
  });

  it("stays within 1 and the database's maximum", () => {
    expect(matchMinute(KICKOFF, at(0), -10)).toBe(1);
    expect(matchMinute(KICKOFF, at(-5))).toBe(1);
    expect(matchMinute(KICKOFF, at(500))).toBe(MINUTE_MAX);
  });

  it("is null before kickoff or for a bad time", () => {
    expect(matchMinute(null, at(5))).toBeNull();
    expect(matchMinute("not a time", at(5))).toBeNull();
  });
});

describe("formatMinute", () => {
  it("shows the minute or a dash", () => {
    expect(formatMinute(12)).toBe("12'");
    expect(formatMinute(null)).toBe("–");
  });
});

describe("clockOffsetKey", () => {
  it("is per match", () => {
    expect(clockOffsetKey("m1")).not.toBe(clockOffsetKey("m2"));
  });
});
