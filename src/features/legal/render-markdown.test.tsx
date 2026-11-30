// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Markdown, parseBlocks } from "./render-markdown";

describe("parseBlocks", () => {
  it("reads headings, paragraphs and lists, and leaves out > notes", () => {
    const blocks = parseBlocks(
      [
        "# Title",
        "> **Draft.** reviewer note",
        "",
        "First line",
        "continues here.",
        "",
        "## Section",
        "- one",
        "- two",
        "  wrapped",
        "",
        "1. first",
        "2. second",
      ].join("\n"),
    );
    expect(blocks).toEqual([
      { kind: "heading", level: 1, text: "Title" },
      { kind: "paragraph", text: "First line continues here." },
      { kind: "heading", level: 2, text: "Section" },
      { kind: "list", ordered: false, items: ["one", "two wrapped"] },
      { kind: "list", ordered: true, items: ["first", "second"] },
    ]);
  });
});

describe("Markdown", () => {
  it("renders bold, internal and external links", () => {
    render(
      <Markdown
        source={
          "See **[Data deletion](/data-deletion)** or [mail](mailto:a@example.com) or [x](javascript:alert(1))."
        }
      />,
    );
    expect(screen.getByRole("link", { name: "Data deletion" })).toHaveAttribute(
      "href",
      "/data-deletion",
    );
    expect(screen.getByRole("link", { name: "mail" })).toHaveAttribute(
      "href",
      "mailto:a@example.com",
    );
    // anything that isn't http(s), mailto or a site path isn't turned into a link
    expect(screen.queryByRole("link", { name: "x" })).toBeNull();
  });

  it("never passes HTML through", () => {
    const { container } = render(<Markdown source={"<script>alert(1)</script> hello"} />);
    expect(container.querySelector("script")).toBeNull();
    expect(container.textContent).toContain("<script>alert(1)</script> hello");
  });

  it("uses one h1 and real list elements", () => {
    render(<Markdown source={"# Privacy\n\n## What we collect\n\n- Email\n- Name"} />);
    expect(screen.getByRole("heading", { level: 1, name: "Privacy" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});
