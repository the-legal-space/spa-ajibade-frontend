// A section of a legal page is a list of blocks: paragraphs, bullet lists, tables and numbered clauses. People
// edit it as a few larger parts: paragraphs and lists that follow each other become one text box, and each
// table and clause is a part of its own.

type TextBlock =
  { type: "paragraph"; html: string } | { type: "bullets"; items: string[] };
export type LegalBlock =
  | TextBlock
  | { type: "table"; columns: string[]; rows: string[][] }
  | {
      type: "clause";
      id?: string;
      heading: string | null;
      blocks: TextBlock[];
    };

export type LegalPart =
  | { kind: "text"; html: string }
  | { kind: "table"; columns: string[]; rows: string[][] }
  | { kind: "clause"; id?: string; heading: string; html: string };

const textToHtml = (blocks: TextBlock[]) =>
  blocks
    .map((block) =>
      block.type === "paragraph"
        ? `<p>${block.html}</p>`
        : `<ul>${block.items.map((item) => `<li>${item}</li>`).join("")}</ul>`,
    )
    .join("");

/** One paragraph's words and links, without the paragraph around them or empty lines at its ends. */
const oneLine = (html: string) =>
  html
    .replace(/<\/?(div|span|p)\b[^>]*>/gi, " ")
    .replace(/^(\s|&nbsp;|<br\s*\/?>)+|(\s|&nbsp;|<br\s*\/?>)+$/gi, "");

/** The text box's HTML back into paragraphs and lists. */
function htmlToText(html: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  const paragraph = (text: string) => {
    const tidy = oneLine(text);
    if (tidy) blocks.push({ type: "paragraph", html: tidy });
  };
  const element = /<(p|ul|ol|h[1-6]|blockquote|div)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let end = 0;
  for (const match of html.matchAll(element)) {
    const [whole, tag = "", inner = ""] = match;
    // Text typed before the first paragraph has no tag around it.
    paragraph(html.slice(end, match.index));
    end = match.index + whole.length;
    if (/^[uo]l$/i.test(tag)) {
      const items = [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
        .map((item) => (item[1] ?? "").trim())
        .filter(Boolean);
      if (items.length) blocks.push({ type: "bullets", items });
    } else if (/^h/i.test(tag)) {
      paragraph(`<strong>${inner}</strong>`);
    } else {
      paragraph(inner);
    }
  }
  paragraph(html.slice(end));
  return blocks;
}

export function blocksToParts(blocks: LegalBlock[]): LegalPart[] {
  const parts: LegalPart[] = [];
  for (const block of blocks) {
    const last = parts.at(-1);
    if (block.type === "table") {
      const { columns, rows } = block;
      parts.push({ kind: "table", columns, rows });
    } else if (block.type === "clause") {
      parts.push({
        kind: "clause",
        id: block.id,
        heading: block.heading ?? "",
        html: textToHtml(block.blocks),
      });
    } else if (last?.kind === "text") {
      last.html += textToHtml([block]);
    } else {
      parts.push({ kind: "text", html: textToHtml([block]) });
    }
  }
  return parts;
}

export function partsToBlocks(parts: LegalPart[]): LegalBlock[] {
  return parts.flatMap((part): LegalBlock[] => {
    if (part.kind === "text") return htmlToText(part.html);
    if (part.kind === "table") {
      const rows = part.rows.map((row) => row.map(oneLine));
      return [{ type: "table", columns: part.columns, rows }];
    }
    const blocks = htmlToText(part.html);
    if (!blocks.length && !part.heading.trim()) return [];
    return [
      {
        type: "clause",
        // A clause keeps its id, so links to it from other sections still work.
        ...(part.id ? { id: part.id } : {}),
        heading: part.heading.trim() || null,
        blocks,
      },
    ];
  });
}

/** Everything the parts say, for comparisons and summaries. */
export function partsText(parts: LegalPart[]) {
  return parts
    .map((part) => {
      if (part.kind === "text") return part.html;
      if (part.kind === "clause") return `<p>${part.heading}</p>${part.html}`;
      return [part.columns, ...part.rows]
        .map((row) => `<p>${row.join(" · ")}</p>`)
        .join("");
    })
    .join("");
}
