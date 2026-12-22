"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  RemoveFormatting,
} from "lucide-react";
import { LinkPickDialog } from "@/components/admin/link-picker";

const KEPT_TAGS = new Set(
  "P BR H2 H3 H4 STRONG B EM I U A UL OL LI BLOCKQUOTE FIGURE FIGCAPTION IMG TABLE THEAD TBODY TR TH TD SUP SUB HR".split(
    " ",
  ),
);
const KEPT_ATTRIBUTES = ["href", "src", "alt", "colspan", "rowspan", "title"];

/** Pasted text from Word or a website, without its fonts, colours and scripts. */
function cleanHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, style, meta, title, link").forEach((el) => {
    el.remove();
  });
  for (const el of [...doc.body.querySelectorAll("*")]) {
    if (el.tagName === "H1") {
      const heading = doc.createElement("h2");
      heading.append(...el.childNodes);
      el.replaceWith(heading);
      continue;
    }
    if (!KEPT_TAGS.has(el.tagName)) {
      el.replaceWith(...el.childNodes);
      continue;
    }
    for (const { name, value } of [...el.attributes]) {
      const unsafe = /^\s*javascript:/i.test(value);
      if (!KEPT_ATTRIBUTES.includes(name) || unsafe) el.removeAttribute(name);
    }
  }
  return doc.body.innerHTML.trim();
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain text (blank line between paragraphs, "## " for a heading) as HTML. */
function textToHtml(text: string) {
  return text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) =>
      part.startsWith("## ")
        ? `<h2>${escapeHtml(part.slice(3))}</h2>`
        : `<p>${escapeHtml(part).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
}

const toHtml = (value: string) =>
  /<[a-z][^>]*>/i.test(value) ? cleanHtml(value) : textToHtml(value);

/** A text box with a formatting bar. Word and web text can be pasted straight in. */
export function RichText({
  value,
  onChange,
  label,
  tall,
}: {
  value: string;
  onChange: (html: string) => void;
  label: string;
  tall?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  // What we last sent up, so typing never resets the cursor.
  const sent = useRef<string | null>(null);
  const selection = useRef<Range | null>(null);
  const [linking, setLinking] = useState(false);

  useEffect(() => {
    if (!box.current || value === sent.current) return;
    box.current.innerHTML = toHtml(value);
    sent.current = value;
  }, [value]);

  function changed() {
    const html = box.current?.innerHTML ?? "";
    const isEmpty = !box.current?.textContent?.trim() && !/<img/i.test(html);
    sent.current = isEmpty ? "" : html;
    onChange(sent.current);
  }

  function format(command: string, argument?: string) {
    box.current?.focus();
    document.execCommand(command, false, argument);
    changed();
  }

  function startLink() {
    const current = window.getSelection();
    if (current?.rangeCount && box.current?.contains(current.anchorNode)) {
      selection.current = current.getRangeAt(0).cloneRange();
    }
    setLinking(true);
  }

  function addLink(href: string, title: string) {
    setLinking(false);
    box.current?.focus();
    const range = selection.current;
    if (range) {
      const current = window.getSelection();
      current?.removeAllRanges();
      current?.addRange(range);
    }
    if (range && !range.collapsed) {
      format("createLink", href);
    } else {
      const link = `<a href="${escapeHtml(href)}">${escapeHtml(title)}</a>`;
      format("insertHTML", link);
    }
  }

  const tools = [
    { label: "Bold", icon: Bold, run: () => format("bold") },
    { label: "Italic", icon: Italic, run: () => format("italic") },
    {
      label: "Heading",
      icon: Heading2,
      run: () => format("formatBlock", "h2"),
    },
    {
      label: "Smaller heading",
      icon: Heading3,
      run: () => format("formatBlock", "h3"),
    },
    { label: "List", icon: List, run: () => format("insertUnorderedList") },
    {
      label: "Numbered list",
      icon: ListOrdered,
      run: () => format("insertOrderedList"),
    },
    {
      label: "Quote",
      icon: Quote,
      run: () => format("formatBlock", "blockquote"),
    },
    { label: "Link", icon: Link2, run: startLink },
    {
      label: "Plain text",
      icon: RemoveFormatting,
      run: () => {
        format("removeFormat");
        format("formatBlock", "p");
      },
    },
  ];

  return (
    <div className="rounded-lg border border-[#d0d5dd] bg-white focus-within:border-ink">
      <div className="flex flex-wrap gap-0.5 border-b border-[#e4e7ec] p-1">
        {tools.map((tool) => (
          <button
            key={tool.label}
            type="button"
            title={tool.label}
            aria-label={tool.label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={tool.run}
            className="rounded-md p-1.5 text-stone hover:bg-[#eaecf0] hover:text-ink"
          >
            <tool.icon className="size-4" aria-hidden />
          </button>
        ))}
      </div>
      <div
        ref={box}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        onInput={changed}
        onFocus={() =>
          document.execCommand("defaultParagraphSeparator", false, "p")
        }
        onPaste={(e) => {
          e.preventDefault();
          const html = e.clipboardData.getData("text/html");
          const text = e.clipboardData.getData("text/plain");
          format("insertHTML", html ? cleanHtml(html) : textToHtml(text));
        }}
        className={`${tall ? "min-h-80" : "min-h-28 max-h-96"} overflow-y-auto px-3 py-2.5 text-[15px] leading-7 outline-none [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-[#c9d0da] [&_blockquote]:pl-4 [&_h2]:mb-1 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mb-1 [&_h3]:mt-3 [&_h3]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_p]:mb-3 [&_ul]:list-disc`}
      />
      {linking && (
        <LinkPickDialog onClose={() => setLinking(false)} onPick={addLink} />
      )}
    </div>
  );
}
