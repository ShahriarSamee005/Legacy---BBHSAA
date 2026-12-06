import { describe, expect, it } from "vitest";

import { accountAccess, parseBlockReason } from "./account-status";
import { classifySignInError, failureRedirect, safeNextPath } from "./auth-errors";
import { findProvider, SIGN_IN_PROVIDERS } from "./providers";

describe("sign-in providers", () => {
  it("is Google, then Facebook (step 1.9, design.md 11.2)", () => {
    expect(SIGN_IN_PROVIDERS.map((p) => p.id)).toEqual(["google", "facebook"]);
  });

  it("has exactly one primary (main) button, listed first", () => {
    expect(SIGN_IN_PROVIDERS.filter((p) => p.primary)).toHaveLength(1);
    expect(SIGN_IN_PROVIDERS[0]?.primary).toBe(true);
  });

  it("makes Google show its account chooser; Facebook adds nothing (step 2.9)", () => {
    expect(findProvider("google")?.queryParams).toEqual({ prompt: "select_account" });
    expect(findProvider("facebook")?.queryParams).toBeUndefined();
  });

  it("refuses providers that aren't enabled, or junk input", () => {
    expect(findProvider("google")?.id).toBe("google");
    expect(findProvider("facebook")?.id).toBe("facebook");
    expect(findProvider("github")).toBeNull();
    expect(findProvider(null)).toBeNull();
    expect(findProvider({ id: "google" })).toBeNull();
  });
});

describe("classifySignInError", () => {
  it("recognises a provider that gave no email", () => {
    expect(
      classifySignInError("server_error", "Error getting user email from external provider"),
    ).toBe("no_email");
    expect(classifySignInError("access_denied", "Email address not provided")).toBe("no_email");
    expect(classifySignInError(undefined, "Missing email")).toBe("no_email");
    expect(classifySignInError("Provider email is not verified")).toBe("no_email");
  });

  it("treats every other failure as a generic sign-in error", () => {
    expect(classifySignInError("access_denied", "The user denied the request")).toBe("signin");
    expect(classifySignInError("server_error", "Unable to exchange external code")).toBe("signin");
    expect(classifySignInError("invalid_request", "Email link is invalid or has expired")).toBe(
      "signin",
    );
    expect(classifySignInError(null, undefined)).toBe("signin");
    expect(classifySignInError()).toBe("signin");
  });

  it("sends each failure to the right screen", () => {
    expect(failureRedirect("no_email")).toBe("/login?blocked=no_email");
    expect(failureRedirect("signin")).toBe("/login?error=signin");
  });
});

describe("safeNextPath", () => {
  it("allows same-site paths only", () => {
    expect(safeNextPath("/players/1")).toBe("/players/1");
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
  });
});

describe("accountAccess", () => {
  it("lets an active account through", () => {
    expect(accountAccess({ status: "active", blocked_reason: null })).toEqual({ ok: true });
  });

  it("treats a missing account row as blocked", () => {
    expect(accountAccess(null)).toEqual({ ok: false, reason: "missing_account" });
  });

  it("keeps the system reasons", () => {
    for (const reason of ["no_email", "blocklisted", "duplicate_email"] as const) {
      expect(accountAccess({ status: "blocked", blocked_reason: reason })).toEqual({
        ok: false,
        reason,
      });
    }
  });

  it("maps an admin's free-text reason to 'admin' so it's never shown", () => {
    expect(accountAccess({ status: "blocked", blocked_reason: "Fake profile of X" })).toEqual({
      ok: false,
      reason: "admin",
    });
    expect(accountAccess({ status: "blocked", blocked_reason: null })).toEqual({
      ok: false,
      reason: "admin",
    });
  });
});

describe("parseBlockReason", () => {
  it("accepts known reasons only", () => {
    expect(parseBlockReason("duplicate_email")).toBe("duplicate_email");
    expect(parseBlockReason("Fake profile")).toBeNull();
    expect(parseBlockReason(undefined)).toBeNull();
    expect(parseBlockReason(["no_email"])).toBeNull();
  });
});
