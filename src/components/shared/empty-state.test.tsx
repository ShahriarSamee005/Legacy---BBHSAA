// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EmptyState } from "./empty-state";

describe("EmptyState", () => {
  it("shows the message and a link action", () => {
    render(<EmptyState message="No tournaments yet." action={{ label: "Go home", href: "/" }} />);
    expect(screen.getByText("No tournaments yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go home" })).toHaveAttribute("href", "/");
  });

  it("renders a custom action element as given", () => {
    render(<EmptyState message="Nothing here." action={<button type="button">Retry</button>} />);
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("works without an action, and its bird is decorative", () => {
    render(<EmptyState message="No matches today." />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    // decorative image: empty alt, so screen readers skip it
    expect(screen.getByRole("presentation")).toHaveAttribute("alt", "");
  });
});
