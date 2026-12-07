import { describe, expect, it } from "vitest";

import {
  DEFAULT_SETTINGS,
  dhakaLocalToIso,
  fixtureSchema,
  isoToDhakaLocal,
  nextGroupName,
  tournamentAwardLabel,
  tournamentAwardSchema,
  tournamentDetailsSchema,
  tournamentSettingsSchema,
  type FixtureValues,
} from "./tournament";

const STAGE = "5eed0000-0000-0000-0000-0000000000e1";
const GROUP = "5eed0000-0000-0000-0000-0000000000f1";
const HOME = "5eed0000-0000-0000-0000-0000000000c1";
const AWAY = "5eed0000-0000-0000-0000-0000000000c2";

describe("tournamentDetailsSchema", () => {
  it("trims, lower-cases the slug and turns empty dates into null", () => {
    expect(
      tournamentDetailsSchema.parse({
        name: "  Alumni Cup ",
        seasonYear: "2026",
        slug: " Alumni-Cup-2026 ",
        startDate: "",
        endDate: "",
      }),
    ).toEqual({
      name: "Alumni Cup",
      seasonYear: 2026,
      slug: "alumni-cup-2026",
      startDate: null,
      endDate: null,
    });
  });

  it("leaves the slug to the server when it's empty", () => {
    const result = tournamentDetailsSchema.parse({
      name: "Alumni Cup",
      seasonYear: "2026",
      slug: "",
      startDate: "2026-12-20",
      endDate: "2026-12-21",
    });
    expect(result.slug).toBeNull();
    expect(result.startDate).toBe("2026-12-20");
  });

  it.each([
    [{ name: "X" }, "name"],
    [{ seasonYear: "1850" }, "seasonYear"],
    [{ seasonYear: "26" }, "seasonYear"],
    [{ slug: "alumni cup" }, "slug"],
    [{ slug: "-alumni" }, "slug"],
    [{ startDate: "20/12/2026" }, "startDate"],
    [{ startDate: "2026-12-20", endDate: "2026-12-19" }, "endDate"],
  ])("refuses %j on %s", (change, field) => {
    const result = tournamentDetailsSchema.safeParse({
      name: "Alumni Cup",
      seasonYear: "2026",
      slug: "",
      startDate: "",
      endDate: "",
      ...change,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([field]);
  });
});

describe("tournamentSettingsSchema", () => {
  it("reads the defaults as numbers", () => {
    expect(tournamentSettingsSchema.parse(DEFAULT_SETTINGS)).toEqual({
      playersOnField: 6,
      squadSize: 10,
      matchMinutes: 30,
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
    });
  });

  it("refuses more players on the field than in the squad", () => {
    const result = tournamentSettingsSchema.safeParse({
      ...DEFAULT_SETTINGS,
      playersOnField: "11",
      squadSize: "10",
    });
    expect(result.error?.issues[0]?.path).toEqual(["playersOnField"]);
  });

  it.each([
    ["playersOnField", "0"],
    ["squadSize", "31"],
    ["matchMinutes", "-5"],
    ["pointsWin", "2.5"],
    ["pointsDraw", ""],
  ])("refuses %s = %j", (field, value) => {
    const result = tournamentSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, [field]: value });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([field]);
  });
});

describe("nextGroupName", () => {
  it("takes the next free letter", () => {
    expect(nextGroupName([])).toBe("Group A");
    expect(nextGroupName(["Group A", "group b"])).toBe("Group C");
    expect(nextGroupName(["Group B"])).toBe("Group A");
  });
});

describe("Dhaka time", () => {
  it("reads a datetime-local value as UTC+6", () => {
    expect(dhakaLocalToIso("2026-12-20T15:00")).toBe("2026-12-20T09:00:00.000Z");
  });

  it("writes an instant back as Dhaka time", () => {
    expect(isoToDhakaLocal("2026-12-20T09:00:00+00:00")).toBe("2026-12-20T15:00");
    expect(isoToDhakaLocal(null)).toBe("");
  });

  it("refuses text that isn't a datetime-local value", () => {
    expect(dhakaLocalToIso("tomorrow")).toBeNull();
  });
});

describe("fixtureSchema", () => {
  const league: FixtureValues = {
    stageId: STAGE,
    stageType: "league",
    groupId: GROUP,
    roundLabel: " Matchday 1 ",
    roundNo: "",
    matchNo: "1",
    homeTeamId: HOME,
    awayTeamId: AWAY,
    kickoff: "2026-12-20T15:00",
    venue: "",
    nextMatchId: "",
    nextMatchSide: "",
  };

  it("reads a league fixture", () => {
    expect(fixtureSchema.parse(league)).toMatchObject({
      groupId: GROUP,
      roundLabel: "Matchday 1",
      roundNo: null,
      matchNo: 1,
      kickoff: "2026-12-20T09:00:00.000Z",
      venue: null,
      nextMatchId: null,
    });
  });

  it.each([
    [{ groupId: "" }, "groupId"],
    [{ homeTeamId: "" }, "homeTeamId"],
    [{ awayTeamId: HOME }, "awayTeamId"],
    [{ nextMatchId: STAGE, nextMatchSide: "home" }, "nextMatchId"],
    [{ kickoff: "soon" }, "kickoff"],
  ])("refuses a league fixture with %j", (change, field) => {
    const result = fixtureSchema.safeParse({ ...league, ...change });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0])).toContain(field);
  });

  const knockout: FixtureValues = {
    ...league,
    stageType: "knockout",
    groupId: "",
    roundLabel: "Semi-final 1",
    roundNo: "1",
    homeTeamId: "",
    awayTeamId: "",
    nextMatchId: GROUP,
    nextMatchSide: "home",
  };

  it("lets a knockout fixture leave both teams TBD and send its winner on", () => {
    expect(fixtureSchema.parse(knockout)).toMatchObject({
      homeTeamId: null,
      awayTeamId: null,
      roundNo: 1,
      nextMatchSide: "home",
    });
  });

  it.each([
    [{ roundNo: "" }, "roundNo"],
    [{ nextMatchSide: "" }, "nextMatchSide"],
    [{ nextMatchSide: "left" }, "nextMatchSide"],
  ])("refuses a knockout fixture with %j", (change, field) => {
    const result = fixtureSchema.safeParse({ ...knockout, ...change });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0])).toContain(field);
  });
});

describe("tournament awards (step 5.3)", () => {
  const tournamentId = "5eed0000-0000-4000-8000-0000000000d1";
  const personId = "5eed0000-0000-4000-8000-000000000001";

  it("labels the four awards and reads older keys as words", () => {
    expect(tournamentAwardLabel("golden_boot")).toBe("Golden Boot");
    expect(tournamentAwardLabel("best_young_player")).toBe("Best young player");
  });

  it("takes a player or an empty value (clear), and an optional note", () => {
    expect(
      tournamentAwardSchema.parse({
        tournamentId,
        award: "best_player",
        personId,
        note: "  9 goals ",
      }),
    ).toEqual({ tournamentId, award: "best_player", personId, note: "9 goals" });
    expect(
      tournamentAwardSchema.parse({ tournamentId, award: "golden_boot", personId: "", note: "" }),
    ).toMatchObject({ personId: null, note: null });
  });

  it("refuses an award outside the list and a long note", () => {
    expect(
      tournamentAwardSchema.safeParse({ tournamentId, award: "fair_play", personId, note: "" })
        .success,
    ).toBe(false);
    expect(
      tournamentAwardSchema.safeParse({
        tournamentId,
        award: "best_player",
        personId,
        note: "x".repeat(201),
      }).success,
    ).toBe(false);
  });
});
