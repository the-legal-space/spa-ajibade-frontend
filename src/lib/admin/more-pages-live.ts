// Terms & Privacy (/admin/legal/{key}) and custom pages (/admin/content/custom-pages) in the API.
//
// A legal page is a list of numbered sections; each becomes a section in the editor, with its text, tables
// and clauses. A custom page is a list of sections from the library.

import { adminJson } from "@/lib/admin/api";
import { readFields, refsFrom, writeFields } from "@/lib/admin/fields";
import type { FieldDef, SectionField } from "@/lib/admin/fields";
import { listAll } from "@/lib/admin/pick-options";
import type { Section, SitePage } from "@/lib/admin/pages";
import {
  makeSection,
  pageState,
  readLibrary,
  writeLibrarySection,
  type LiveDoc,
  type LiveKind,
} from "@/lib/admin/sections";
import type { DraftState } from "@/lib/admin/api";

const LEGAL_PREFIX = "legal-";
const CUSTOM_PREFIX = "custom-";
const CUSTOM_ID = /^custom-[a-f0-9]{24}$/;

export const isLegalId = (id: string) => id.startsWith(LEGAL_PREFIX);
export const isCustomId = (id: string) => CUSTOM_ID.test(id);
export const isMorePageId = (id: string) => isLegalId(id) || isCustomId(id);

const legalKey = (id: string) => id.slice(LEGAL_PREFIX.length);
const customPath = (id: string) =>
  `/admin/content/custom-pages/${id.slice(CUSTOM_PREFIX.length)}`;

// --- Legal pages -------------------------------------------------------------------------------------------

type LegalSection = { id?: string; heading: string; blocks: unknown[] };

const LEGAL_FIELDS: FieldDef[] = [
  { key: "heading", label: "Heading", type: "text", max: 200, required: true },
  { key: "blocks", label: "Text", type: "blocks" },
];

/** An empty numbered section. */
export function newLegalSection(): Section {
  return makeSection(
    `new-${Date.now()}`,
    "New section",
    "text",
    readFields(LEGAL_FIELDS, {}, {}),
    { state: "draft", library: "legal" },
  );
}

function legalSections(doc: LiveDoc): Section[] {
  const header = makeSection(
    "header",
    "Header",
    "hero",
    readFields(
      [{ key: "title", label: "Title", type: "text", required: true }],
      doc,
      {},
    ),
  );
  const parts = (doc.sections as LegalSection[]) ?? [];
  // A page that hasn't been split into numbered sections yet.
  if (!parts.length) {
    const body: FieldDef = { key: "body", label: "Text", type: "rich" };
    const fields = readFields([body], doc, {});
    return [header, makeSection("body", "The whole page", "text", fields)];
  }
  return [
    header,
    ...parts.map((part, i) =>
      makeSection(
        `part-${i}`,
        `${i + 1}. ${part.heading}`,
        "text",
        readFields(LEGAL_FIELDS, part as never, {}),
        { library: "legal" },
      ),
    ),
  ];
}

function applyLegalSections(doc: LiveDoc, sections: Section[]): LiveDoc {
  const next = structuredClone(doc);
  const saved = (doc.sections as LegalSection[]) ?? [];
  const parts: LegalSection[] = [];
  for (const section of sections) {
    if (section.id === "header" || section.id === "body") {
      writeFields(next, section.fields);
      continue;
    }
    const index = /^part-(\d+)$/.exec(section.id)?.[1];
    const old = index === undefined ? undefined : saved[Number(index)];
    // A section keeps its id, so links to it from other sections still work.
    const part = old ? structuredClone(old) : { heading: "", blocks: [] };
    writeFields(part, section.fields);
    parts.push({ ...part, heading: part.heading.trim() || "Untitled" });
  }
  next.sections = parts;
  return next;
}

export type LegalApproval = {
  approverName: string;
  requestedByName: string;
  note: string | null;
  requestedAt: string;
};

/** The change waiting for someone's approval, if there is one. */
export const approvalOf = (page: SitePage) =>
  ((page.raw as LiveDoc | undefined)?.approval as LegalApproval | null) ?? null;

const NOINDEX: FieldDef = {
  key: "noindex",
  label: "Hide from search engines",
  type: "toggle",
  hint: "People can still open it from the footer or a link.",
};

const legalKind = (id: string): LiveKind => ({
  path: `/admin/legal/${legalKey(id)}`,
  method: "PUT",
  readOnly: ["key"],
  applySections: applyLegalSections,
  toPage: (doc) => ({
    id,
    kind: "legal",
    title: String(doc.title),
    path: `/${doc.key}/`,
    description: "",
    sections: legalSections(doc),
    settings: readFields([NOINDEX], doc, {}),
    ...pageState(doc),
  }),
});

type LegalSummary = {
  key: string;
  title: string;
  status: "draft" | "published";
  sectionCount: number;
  publishedAt: string | null;
  draftState: DraftState;
};

/** Legal pages for the Terms & Privacy list. Their text is only loaded when one is opened. */
export async function listLiveLegalPages(): Promise<SitePage[]> {
  const { data } = await adminJson<{ data: LegalSummary[] }>("/admin/legal");
  return data.map((summary) => ({
    id: LEGAL_PREFIX + summary.key,
    kind: "legal",
    title: summary.title,
    path: `/${summary.key}/`,
    description: "",
    sections: [],
    meta: { sections: String(summary.sectionCount) },
    ...pageState(summary as unknown as LiveDoc),
  }));
}

export type LegalCopy = { from: string; section: string; into: number };

/** A new legal page, as a draft. `copy` brings in a section from one that's live. */
export async function createLegalPage(input: {
  title: string;
  key: string;
  template: "blank" | "cookie_policy";
  copy?: LegalCopy;
}) {
  await adminJson("/admin/legal", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return LEGAL_PREFIX + input.key;
}

/** The numbered sections of a legal page, to copy one from. */
export async function listLegalSections(id: string) {
  const { data } = await adminJson<{ data: LiveDoc }>(
    `/admin/legal/${legalKey(id)}`,
  );
  return ((data.sections as LegalSection[]) ?? []).map((section, i) => ({
    id: section.id ?? "",
    name: `${i + 1}. ${section.heading}`,
  }));
}

export async function listApprovers(id: string) {
  const { data } = await adminJson<{ data: { id: string; name: string }[] }>(
    `/admin/legal/${legalKey(id)}/approvers`,
  );
  return data;
}

/** Asks someone who can publish to approve the page. Publishing it is the approval. */
export async function askApproval(
  id: string,
  approverId: string,
  note: string,
) {
  await adminJson(`/admin/legal/${legalKey(id)}/approval`, {
    method: "POST",
    body: JSON.stringify({ approverId, note: note.trim() || null }),
  });
}

/** Turns the request down and tells whoever sent it. The changes stay as a draft. */
export async function sendBackApproval(id: string, note: string) {
  await adminJson(`/admin/legal/${legalKey(id)}/approval/send-back`, {
    method: "POST",
    body: JSON.stringify({ note: note.trim() || null }),
  });
}

// --- Custom pages ------------------------------------------------------------------------------------------

const CUSTOM_SETTINGS: FieldDef[] = [
  { key: "name", label: "Page name", type: "text", max: 200, required: true },
  {
    key: "slug",
    label: "Address",
    type: "text",
    required: true,
    hint: "The last part of the link.",
  },
  {
    key: "menuPlacement",
    label: "Where it shows in the menu",
    type: "choice",
    options: [
      ["none", "Not in the menu. People need the link"],
      ["dropdown", "Under a menu item"],
      ["topBar", "In the top bar, next to the phone number"],
    ],
  },
  {
    key: "menuParent",
    label: "Under which menu item",
    type: "choice",
    hint: "Only for “Under a menu item”.",
  },
  {
    key: "seo.title",
    label: "Title in search results",
    type: "text",
    max: 70,
    hint: "Leave empty to use the page's name.",
  },
  {
    key: "seo.description",
    label: "Description for search and link previews",
    type: "long",
    max: 160,
  },
  {
    key: "seo.ogImage",
    label: "Picture when the link is shared",
    type: "image",
    hint: "Leave empty to use the firm's.",
  },
];

function applyCustomSections(doc: LiveDoc, sections: Section[]): LiveDoc {
  const next = structuredClone(doc);
  next.sections = sections.map((section) =>
    writeLibrarySection(section, doc.sections as never, null),
  );
  return next;
}

function toCustomPage(doc: LiveDoc): SitePage {
  const refs = refsFrom(doc._expanded);
  const page: SitePage = {
    id: CUSTOM_PREFIX + doc.id,
    kind: "page",
    title: String(doc.name),
    path: `/${doc.slug}/`,
    description:
      (doc.seo as { description?: string | null })?.description ?? "",
    sections: readLibrary(doc.sections as never, refs),
    settings: readFields(CUSTOM_SETTINGS, doc, refs),
    ...pageState(doc),
  };
  if (page.status === "draft" && doc.publishedAt) page.badge = "Archived";
  return page;
}

const customKind = (id: string): LiveKind => ({
  path: customPath(id),
  method: "PATCH",
  readOnly: ["status", "order"],
  applySections: applyCustomSections,
  toPage: toCustomPage,
});

export async function listLiveCustomPages() {
  const docs = await listAll<LiveDoc>("/admin/content/custom-pages");
  return docs.map(toCustomPage);
}

export async function createCustomPage(
  name: string,
  template: "blank" | "landing" | "legal",
) {
  const { data } = await adminJson<{ data: LiveDoc }>(
    "/admin/content/custom-pages",
    { method: "POST", body: JSON.stringify({ name, template }) },
  );
  return toCustomPage(data);
}

/** Takes a live page off the site and out of the menu. Publishing it brings it back. */
export async function archiveCustomPage(id: string, redirectTo: string | null) {
  await adminJson(`${customPath(id)}/archive`, {
    method: "POST",
    body: JSON.stringify({ redirectTo }),
  });
}

/** To the Trash, for 30 days. */
export async function deleteCustomPage(id: string) {
  await adminJson(customPath(id), { method: "DELETE" });
}

export function morePageKind(id: string): LiveKind {
  return isLegalId(id) ? legalKind(id) : customKind(id);
}

/** Settings that depend on each other: a page that isn't under a menu item has no parent. */
export function tidySettings(fields: SectionField[]): SectionField[] {
  const placement = fields.find((f) => f.key === "menuPlacement");
  if (!placement || placement.value === "dropdown") return fields;
  return fields.map((f) => (f.key === "menuParent" ? { ...f, value: "" } : f));
}
