import { describe, expect, it } from "vitest";

import { filterHref } from "./filter-href";

describe("filterHref", () => {
  it("adds a filter and keeps the others", () => {
    expect(filterHref("/players", "q=rahim&batch=2012", "position", "GK")).toBe(
      "/players?q=rahim&batch=2012&position=GK",
    );
  });

  it("replaces a filter's value", () => {
    expect(filterHref("/players", "position=GK", "position", "DEF")).toBe("/players?position=DEF");
  });

  it("removes a filter, and drops the query string when nothing is left", () => {
    expect(filterHref("/players", "position=GK&q=x", "position", null)).toBe("/players?q=x");
    expect(filterHref("/admin/teams", "status=pending", "status", null)).toBe("/admin/teams");
  });

  it("goes back to the first page", () => {
    expect(filterHref("/players", "page=3&batch=2012", "team", "abc")).toBe(
      "/players?batch=2012&team=abc",
    );
  });
});
