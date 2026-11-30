import Link from "next/link";
import type { ReactNode } from "react";

// A small Markdown renderer for the legal pages (docs/legal/*.md → /privacy, /data-deletion).
// Only what those files use: # / ## / ### headings, paragraphs, - and 1. lists, **bold** and
// [links](url). Leading "> " notes (the draft notes for reviewers) are left out. No HTML is
// passed through: everything becomes React text, so nothing in the files can inject markup.

type Block =
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] };

export function parseBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flush = () => {
    if (paragraph.length > 0) blocks.push({ kind: "paragraph", text: paragraph.join(" ") });
    if (list) blocks.push({ kind: "list", ...list });
    paragraph = [];
    list = null;
  };

  for (const raw of markdown.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    if (line === "" || line.startsWith(">")) {
      flush();
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: "heading", level: heading[1]!.length as 1 | 2 | 3, text: heading[2]! });
      continue;
    }
    const item = /^(?:([-*])|(\d+)\.)\s+(.*)$/.exec(line);
    if (item) {
      const ordered = Boolean(item[2]);
      if (paragraph.length > 0 || (list && list.ordered !== ordered)) flush();
      list ??= { ordered, items: [] };
      list.items.push(item[3]!);
      continue;
    }
    if (list) {
      // a wrapped list line continues the last item
      list.items[list.items.length - 1] += ` ${line}`;
      continue;
    }
    paragraph.push(line);
  }
  flush();
  return blocks;
}

/** **bold** and [text](href) inside a line. Internal links ("/...") use next/link. */
export function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    if (match[1] !== undefined) {
      parts.push(<strong key={key++}>{renderInline(match[1])}</strong>);
    } else {
      const href = match[3]!;
      const label = renderInline(match[2]!);
      const className = "text-primary underline underline-offset-2";
      if (href.startsWith("/")) {
        parts.push(
          <Link key={key++} href={href} className={className}>
            {label}
          </Link>,
        );
      } else if (/^(https?:|mailto:)/.test(href)) {
        parts.push(
          <a key={key++} href={href} className={className} rel="noopener noreferrer">
            {label}
          </a>,
        );
      } else {
        parts.push(...label); // anything else isn't linked
      }
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

const HEADING_CLASS = {
  1: "font-display text-[28px] leading-8 font-bold sm:text-[32px] sm:leading-9",
  2: "mt-4 font-display text-2xl font-bold",
  3: "mt-2 text-lg font-semibold",
} as const;

export function Markdown({ source }: { source: string }) {
  return (
    <div className="flex flex-col gap-4 text-[15px] leading-6 sm:text-base">
      {parseBlocks(source).map((block, index) => {
        if (block.kind === "heading") {
          const Tag = (["h1", "h2", "h3"] as const)[block.level - 1];
          return (
            <Tag key={index} className={HEADING_CLASS[block.level]}>
              {renderInline(block.text)}
            </Tag>
          );
        }
        if (block.kind === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag
              key={index}
              className={`flex flex-col gap-1.5 pl-5 ${block.ordered ? "list-decimal" : "list-disc"}`}
            >
              {block.items.map((item, i) => (
                <li key={i}>{renderInline(item)}</li>
              ))}
            </Tag>
          );
        }
        return <p key={index}>{renderInline(block.text)}</p>;
      })}
    </div>
  );
}
