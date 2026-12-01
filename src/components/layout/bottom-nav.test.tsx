// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BottomNav } from "./bottom-nav";
import { isActive } from "./nav-items";

const pathname = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

function tabs() {
  return within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
}

describe("BottomNav", () => {
  beforeEach(() => {
    pathname.current = "/";
  });

  it("shows the five tabs in order, with Sign in for logged-out users", () => {
    render(<BottomNav signedIn={false} />);
    expect(tabs().map((link) => link.textContent)).toEqual([
      "Home",
      "Tournaments",
      "Teams",
      "Players",
      "Sign in",
    ]);
    expect(tabs().map((link) => link.getAttribute("href"))).toEqual([
      "/",
      "/tournaments",
      "/teams",
      "/players",
      "/login",
    ]);
  });

  it("marks only Home as the current page on /", () => {
    render(<BottomNav signedIn={false} />);
    const current = tabs().filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.map((link) => link.textContent)).toEqual(["Home"]);
  });

  it("shows Me instead of Sign in for signed-in users", () => {
    render(<BottomNav signedIn />);
    expect(tabs().at(-1)?.textContent).toBe("Me");
    expect(tabs().at(-1)).toHaveAttribute("href", "/me");
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
  });

  it("puts a badge on Me when invites are waiting, and names the count", () => {
    render(<BottomNav signedIn inviteCount={2} />);
    expect(screen.getByTestId("invite-badge")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Me, 2 invites" })).toHaveAttribute("href", "/me");
  });

  it("shows no badge without invites, or for visitors", () => {
    const { unmount } = render(<BottomNav signedIn inviteCount={0} />);
    expect(screen.queryByTestId("invite-badge")).not.toBeInTheDocument();
    unmount();
    render(<BottomNav signedIn={false} inviteCount={3} />);
    expect(screen.queryByTestId("invite-badge")).not.toBeInTheDocument();
  });

  it("keeps a section active on its sub-pages", () => {
    pathname.current = "/players/123";
    render(<BottomNav signedIn={false} />);
    expect(screen.getByRole("link", { name: "Players" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });
});

describe("isActive", () => {
  it("matches Home only on /", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/teams", "/")).toBe(false);
  });

  it("doesn't confuse routes that share a prefix", () => {
    expect(isActive("/teams/register", "/teams")).toBe(true);
    expect(isActive("/teamsx", "/teams")).toBe(false);
  });
});
