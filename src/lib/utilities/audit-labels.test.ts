import { describe, expect, it } from "vitest";

import { auditActionLabel, auditDetailLines, auditTarget } from "./audit-labels";

const entry = (overrides: Partial<Parameters<typeof auditActionLabel>[0]>) => ({
  action: "match.live",
  table_name: "matches",
  row_id: "m1",
  before: null,
  after: null,
  ...overrides,
});

describe("auditActionLabel (step 5.4)", () => {
  it("names known actions", () => {
    expect(auditActionLabel(entry({ action: "person.merge", table_name: "people" }))).toBe(
      "Merged people",
    );
    expect(auditActionLabel(entry({ action: "account.admin_grant", table_name: "accounts" }))).toBe(
      "Granted admin",
    );
  });

  it("tells a reopen from a kickoff", () => {
    expect(auditActionLabel(entry({ before: { status: "scheduled" } }))).toBe("Started match");
    expect(auditActionLabel(entry({ before: { status: "finished" } }))).toBe("Reopened match");
  });

  it("reads an unknown action as words", () => {
    expect(auditActionLabel(entry({ action: "season.archive_all" }))).toBe("Season archive all");
  });
});

describe("auditTarget", () => {
  it("links matches, sheets and events to the console", () => {
    expect(auditTarget(entry({}))?.href).toBe("/admin/matches/m1");
    expect(auditTarget(entry({ table_name: "match_lineups", row_id: "m2/t1" }))?.href).toBe(
      "/admin/matches/m2",
    );
    expect(
      auditTarget(entry({ table_name: "match_events", row_id: "e1", after: { match_id: "m3" } }))
        ?.href,
    ).toBe("/admin/matches/m3");
  });

  it("links people, memberships and reports to the profile", () => {
    expect(auditTarget(entry({ table_name: "people", row_id: "p1" }))?.href).toBe("/players/p1");
    expect(
      auditTarget(entry({ table_name: "team_members", row_id: "x", after: { person_id: "p2" } }))
        ?.href,
    ).toBe("/players/p2");
  });

  it("has no link for accounts", () => {
    expect(auditTarget(entry({ table_name: "accounts", row_id: "a1" }))).toBe(null);
  });
});

describe("auditDetailLines", () => {
  it("lists keys with short values", () => {
    expect(auditDetailLines({ status: "live", score: [1, 0] })).toEqual([
      { key: "status", value: "live" },
      { key: "score", value: "[1,0]" },
    ]);
    expect(auditDetailLines(null)).toEqual([]);
    expect(auditDetailLines({ long: "x".repeat(200) })[0]!.value).toHaveLength(158);
  });
});
