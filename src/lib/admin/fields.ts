// The fields a section or a form can have, and how each one is read from an API record and written back.
//
// A field's value is always text, so the editors can compare, show and save every kind the same way. Lists
// (picked ids, rows) are kept as JSON, and the names and pictures behind the ids travel along in `refs`.

import type { Expanded } from "@/lib/admin/api";
import {
  blocksToParts,
  partsText,
  partsToBlocks,
  type LegalBlock,
} from "@/lib/admin/legal-blocks";

export type FieldType =
  | "text"
  | "long"
  | "rich" // formatted text (HTML)
  | "list" // one item per line
  | "link" // "label → address"
  | "image"
  | "images"
  | "document"
  | "video"
  | "toggle" // "yes" or "no"
  | "choice"
  | "number"
  | "date"
  | "datetime"
  | "icon"
  | "pick" // ids from one of our lists, in order
  | "rows" // repeated groups of fields
  | "blocks"; // a legal section: text, tables and clauses

/** The lists a "pick" field chooses from. */
export type PickSource =
  | "people"
  | "areas"
  | "topics"
  | "posts"
  | "awards"
  | "stories"
  | "causes"
  | "partners"
  | "faqs"
  | "offices"
  | "industries"
  | "directories"
  | "categories"
  | "contacts";

export type FieldDef = {
  /** Where the value lives in the record, such as "seo.title". */
  key: string;
  label: string;
  type: FieldType;
  hint?: string;
  /** Most characters. */
  max?: number;
  /** For "choice": value and label. */
  options?: [string, string][];
  /** For "pick". */
  from?: PickSource;
  /** Most items in a "pick", "images" or "rows". */
  limit?: number;
  /** A "pick" that stores one id instead of a list. */
  single?: boolean;
  /** For "rows": the fields of each row, and what one row is called. */
  columns?: FieldDef[];
  rowName?: string;
  /** For "rows" that can be renamed and moved, but not added or removed. */
  fixed?: boolean;
  /** The API wants text here: an emptied box is sent as "" instead of null. */
  required?: boolean;
  /** For a "link" whose buttons have a look: the one a new button gets. */
  linkStyle?: "solid" | "outline";
  /** A "long" field the API stores as a list of paragraphs. */
  paragraphs?: boolean;
  /** Used when the record has no value yet. */
  fallback?: unknown;
};

export type FieldRef = { name: string; url?: string };
export type SectionField = FieldDef & {
  value: string;
  /** The picture's address, for previews. */
  src?: string;
  refs?: Record<string, FieldRef>;
};

type Doc = Record<string, unknown>;
type Link = { label: string; href: string; kind?: string; style?: string };

const ARROW = " → ";
const lines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** Names and pictures for the ids in a record, from its `_expanded` part. */
export function refsFrom(expanded: Record<string, Expanded> | undefined) {
  const refs: Record<string, FieldRef> = {};
  for (const [id, item] of Object.entries(expanded ?? {})) {
    if (item.kind === "media") {
      const file = decodeURIComponent(item.url.split("/").pop() ?? "");
      refs[id] = { name: item.alt || file, url: item.url };
    } else if (item.kind === "person") {
      refs[id] = { name: item.displayName };
    }
  }
  return refs;
}

export function getPath(doc: Doc, path: string) {
  return path
    .split(".")
    .reduce<unknown>((value, part) => (value as Doc | null)?.[part], doc);
}

function putPath(doc: Doc, path: string, value: unknown) {
  const parts = path.split(".");
  const last = parts.pop()!;
  let target = doc;
  for (const part of parts) {
    target[part] = { ...((target[part] as Doc) ?? {}) };
    target = target[part] as Doc;
  }
  target[last] = value;
}

export function linkText(link: Pick<Link, "label" | "href"> | null) {
  return link ? `${link.label}${ARROW}${link.href ?? ""}` : "";
}

export function splitLink(text: string) {
  const [label = "", href = ""] = text.split("→").map((part) => part.trim());
  return { label, href };
}

/** What a button with a special `action:` link does on the site, in plain words. Null for ordinary links. */
export function actionMeaning(href: string): string | null {
  if (!href.startsWith("action:")) return null;
  const meanings: Record<string, string> = {
    "action:mandate": "Opens the Discuss a Mandate booking form",
    "action:message": "Opens the Message the firm form",
    "action:call": "Calls the firm's main phone number",
    "action:chat": "Opens the Message the firm form (chat isn't set up yet)",
  };
  return meanings[href] ?? "Runs a built-in action on the site";
}

function linkKind(href: string) {
  if (href.startsWith("action:")) return "action";
  return /^(https?:|mailto:|tel:)/.test(href) ? "external" : "internal";
}

/** Dates are edited in Lagos time, which is always an hour ahead of UTC. */
const LAGOS = 60 * 60 * 1000;
export function toLagosInput(iso: string) {
  const time = new Date(iso).getTime();
  return Number.isNaN(time)
    ? ""
    : new Date(time + LAGOS).toISOString().slice(0, 16);
}
export function fromLagosInput(value: string) {
  return value
    ? new Date(new Date(`${value}:00Z`).getTime() - LAGOS).toISOString()
    : "";
}

function toText(def: FieldDef, raw: unknown): string {
  const value = raw ?? def.fallback;
  switch (def.type) {
    case "toggle":
      return value ? "yes" : "no";
    case "link":
      return linkText((value as Link) ?? null);
    case "list":
      return ((value as string[]) ?? []).join("\n");
    case "images":
    case "rows":
      return JSON.stringify(value ?? []);
    case "blocks":
      return JSON.stringify(blocksToParts((value as LegalBlock[]) ?? []));
    case "pick":
      return def.single ? String(value ?? "") : JSON.stringify(value ?? []);
    case "date":
      return String(value ?? "").slice(0, 10);
    case "long":
      return Array.isArray(value) ? value.join("\n\n") : String(value ?? "");
    default:
      return value == null ? "" : String(value);
  }
}

function fromText(field: SectionField, old: unknown): unknown {
  const { type, value } = field;
  const empty = value.trim() === "";
  switch (type) {
    case "toggle":
      return value === "yes";
    case "number":
      return empty ? null : Number(value);
    case "choice":
      // A choice between numbers is stored as a number.
      if (typeof (old ?? field.fallback) === "number") return Number(value);
      break;
    case "link": {
      const { label, href } = splitLink(value);
      if (!label && !href) return null;
      const kept = old ?? (field.linkStyle ? { style: field.linkStyle } : {});
      return { ...(kept as object), label, href, kind: linkKind(href) };
    }
    case "list":
      return lines(value);
    case "images":
    case "rows":
      return JSON.parse(value || "[]");
    case "blocks":
      return partsToBlocks(JSON.parse(value || "[]"));
    case "pick":
      if (field.single) return value || null;
      return JSON.parse(value || "[]");
    case "long":
      if (field.paragraphs) {
        return value
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);
      }
      break;
  }
  if (empty) return field.required ? "" : null;
  return value;
}

/** A record's values as form fields. */
export function readFields(
  defs: FieldDef[],
  doc: Doc,
  refs: Record<string, FieldRef>,
): SectionField[] {
  return defs.map((def) => {
    const value = toText(def, getPath(doc, def.key));
    return { ...def, value, src: refs[value]?.url, refs };
  });
}

const parentOf = (key: string) => key.split(".").slice(0, -1).join(".");

/**
 * Writes changed fields into the record. A field nobody touched keeps the exact value it came with.
 * When a part of the record was empty (a section never filled in), its other fields are written too: the
 * API wants a part whole or not at all. A new record or section has nothing to keep, so `all` writes the lot.
 */
export function writeFields(doc: Doc, fields: SectionField[], all = false) {
  const changed = fields.filter(
    (field) => all || toText(field, getPath(doc, field.key)) !== field.value,
  );
  const begun = new Set(
    changed
      .map((field) => parentOf(field.key))
      .filter((parent) => parent && getPath(doc, parent) == null),
  );
  for (const field of fields) {
    if (!changed.includes(field) && !begun.has(parentOf(field.key))) continue;
    putPath(doc, field.key, fromText(field, getPath(doc, field.key)));
  }
}

const stripTags = (html: string) =>
  html
    .replace(/<\/(p|h\d|li|blockquote)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{2,}/g, "\n")
    .trim();

/** A field's value the way a person would read it, for previews, comparisons and "what will change". */
export function fieldText(field: SectionField): string {
  const name = (id: string) => field.refs?.[id]?.name ?? "1 item";
  switch (field.type) {
    case "rich":
      return stripTags(field.value);
    case "toggle":
      return field.value === "yes" ? "Yes" : "No";
    case "choice":
      return field.options?.find(([v]) => v === field.value)?.[1] ?? "";
    case "image":
    case "document":
    case "video":
      return field.value
        ? (field.refs?.[field.value]?.name ?? field.value)
        : "";
    case "datetime":
      return toLagosInput(field.value).replace("T", " ");
    case "images": {
      const count = JSON.parse(field.value || "[]").length;
      return count ? `${count} ${count === 1 ? "picture" : "pictures"}` : "";
    }
    case "pick": {
      if (field.single) return field.value ? name(field.value) : "";
      const ids = JSON.parse(field.value || "[]") as string[];
      const known = ids.filter((id) => field.refs?.[id]);
      return known.length === ids.length
        ? ids.map(name).join(", ")
        : `${ids.length} picked`;
    }
    case "blocks":
      return stripTags(partsText(JSON.parse(field.value || "[]")));
    case "rows":
      return (JSON.parse(field.value || "[]") as Doc[])
        .map((row) => rowTitle(field, row))
        .join("\n");
    default:
      return field.value;
  }
}

/** The first readable thing in a row, used as its name. */
export function rowTitle(field: FieldDef & Partial<SectionField>, row: Doc) {
  for (const column of field.columns ?? []) {
    const value = row[column.key];
    if (value == null || value === "" || column.type === "icon") continue;
    if (column.type === "link") return linkText(value as Link);
    const named = field.refs?.[String(value)];
    if (named) return named.name;
    if (["text", "long", "rich", "number"].includes(column.type)) {
      return stripTags(String(value));
    }
  }
  return field.rowName ?? "Item";
}
