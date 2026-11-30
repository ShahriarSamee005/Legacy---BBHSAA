import { describe, expect, it } from "vitest";

import { batchLabel, CARD_STATS, cardStats } from "./card-stats";

describe("CARD_STATS (design.md 8.6, prd.md 5.2)", () => {
  it("matches the stats-by-position table exactly", () => {
    expect(CARD_STATS).toEqual({
      GK: ["APP", "CS", "SAV", "MOM", "WIN", "BDF"],
      DEF: ["APP", "CS", "BDF", "GLS", "WIN", "MOM"],
      MID: ["APP", "AST", "GLS", "G+A", "MOM", "WIN"],
      FWD: ["APP", "GLS", "AST", "G+A", "MOM", "WIN"],
    });
  });

  it("gives six different stats for every position", () => {
    for (const keys of Object.values(CARD_STATS)) {
      expect(new Set(keys).size).toBe(6);
    }
  });
});

describe("cardStats", () => {
  it("pairs values with the position's stats in card order", () => {
    expect(cardStats("DEF", [24, 11, 6, 3, 15, 4]).map((s) => [s.key, s.value])).toEqual([
      ["APP", 24],
      ["CS", 11],
      ["BDF", 6],
      ["GLS", 3],
      ["WIN", 15],
      ["MOM", 4],
    ]);
  });

  it("shows six zeros as the placeholder when there are no stats (design.md 8.8)", () => {
    const stats = cardStats("FWD", null);
    expect(stats.map((s) => s.key)).toEqual(["APP", "GLS", "AST", "G+A", "MOM", "WIN"]);
    expect(stats.every((s) => s.value === 0)).toBe(true);
  });

  it("includes a full name for screen readers", () => {
    expect(cardStats("GK", null)[2]).toMatchObject({ key: "SAV", name: "Saves" });
  });
});

describe("batchLabel (design.md 8.7, 8.8)", () => {
  it("shows the last two digits", () => {
    expect(batchLabel(2019)).toBe("19");
    expect(batchLabel(1998)).toBe("98");
  });

  it("keeps a leading zero", () => {
    expect(batchLabel(2005)).toBe("05");
    expect(batchLabel(2000)).toBe("00");
  });

  it("shows a dash when there's no batch", () => {
    expect(batchLabel(null)).toBe("—");
  });
});
