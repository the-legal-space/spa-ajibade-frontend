// Terms & Privacy (/admin/legal/{key}) and custom pages (/admin/content/custom-pages) against the real API.
//
// A legal page is a list of numbered sections. Each becomes an editor section with a heading and its text:
// paragraphs as they are, bullet lists as lines starting with "• ". Sections that hold clauses or tables are
// shown but kept as they are, since a plain text box can't hold them.
//
// A custom page is a list of library sections (hero, text, image and text, …). Their text, links and images
// are read the same way as the fixed pages' sections.

import {
  adminJson,
  discardDraft,
  getVersion,
  listVersions,
  publishDoc,
  restoreVersion,
  saveDoc,
  type DraftState,
  type Editable,
  type Page,
} from "@/lib/admin/api";
import type { PageVersion, Section, SitePage } from "@/lib/admin/pages";
import { fieldsOf, setPath } from "@/lib/admin/pages-live";

type Doc = Editable & {
  status: "draft" | "published";
  publishedAt: string | null;
  updatedAt: string;
  draftState: DraftState;
  [key: string]: unknown;
};

const LEGAL_PREFIX = "legal-";
const CUSTOM_PREFIX = "custom-";

export function isMorePage(page: Pick<SitePage, "id">) {
  return isMorePageId(page.id);
}

export function isMorePageId(id: string) {
  return id.startsWith(LEGAL_PREFIX) || /^custom-[a-f0-9]{24}$/.test(id);
}

function pathFor(id: string) {
  if (id.startsWith(LEGAL_PREFIX)) {
    return `/admin/legal/${id.slice(LEGAL_PREFIX.length)}`;
  }
  return `/admin/content/custom-pages/${id.slice(CUSTOM_PREFIX.length)}`;
}

const isLegal = (id: string) => id.startsWith(LEGAL_PREFIX);

async function versionsOf(path: string): Promise<PageVersion[]> {
  const list = await listVersions(path).catch(() => []);
  return list.map((v) => ({
    id: String(v.number),
    number: v.number,
    at: v.publishedAt,
    by: v.publishedBy?.name ?? v.publishedBy?.username ?? "—",
    note: v.note ?? "",
    sections: [],
  }));
}

// --- Legal pages -------------------------------------------------------------------------------------------

type LegalBlock =
  | { type: "paragraph"; html: string }
  | { type: "bullets"; items: string[] }
  | { type: "table" | "clause"; [key: string]: unknown };
type LegalSection = { id?: string; heading: string; blocks: LegalBlock[] };

const BULLET = "• ";

// Paragraphs and bullet lists as plain lines; blank lines between blocks.
function blocksToText(blocks: LegalBlock[]) {
  return blocks
    .map((block) => {
      if (block.type === "paragraph") return block.html;
      if (block.type === "bullets") {
        return block.items.map((item) => BULLET + item).join("\n");
      }
      return "";
    })
    .join("\n\n");
}

function textToBlocks(text: string): LegalBlock[] {
  return text
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const chunkLines = chunk.split("\n");
      if (chunkLines.every((line) => line.startsWith(BULLET.trim()))) {
        return {
          type: "bullets" as const,
          items: chunkLines.map((line) => line.replace(/^•\s*/, "")),
        };
      }
      return { type: "paragraph" as const, html: chunkLines.join("<br>") };
    });
}

const canEditAsText = (section: LegalSection) =>
  section.blocks.every((b) => b.type === "paragraph" || b.type === "bullets");

function legalSections(doc: Doc): Section[] {
  const header: Section = {
    id: "header",
    title: "Header",
    summary: String(doc.title),
    look: "hero",
    state: "live",
    fields: [
      {
        key: "headline",
        label: "Title",
        type: "text",
        value: String(doc.title),
      },
    ],
  };
  const parts = (doc.sections as LegalSection[]) ?? [];

  // A page written as one block of HTML, with no numbered sections.
  if (parts.length === 0) {
    return [
      header,
      {
        id: "body",
        title: "Text",
        summary: "The whole page",
        look: "text",
        state: "live",
        fields: [
          {
            key: "text",
            label: "Text (HTML)",
            type: "long",
            value: String(doc.body ?? ""),
          },
        ],
      },
    ];
  }

  return [
    header,
    ...parts.map((part, i): Section => {
      const editable = canEditAsText(part);
      const clauses = part.blocks.filter((b) => b.type === "clause").length;
      const tables = part.blocks.filter((b) => b.type === "table").length;
      return {
        id: `part-${i}`,
        title: `${i + 1}. ${part.heading}`,
        summary: editable
          ? "Paragraphs and lists"
          : [clauses && `${clauses} clauses`, tables && `${tables} tables`]
              .filter(Boolean)
              .join(" · "),
        look: "text",
        state: "live",
        automatic: !editable,
        fields: editable
          ? [
              {
                key: "headline",
                label: "Heading",
                type: "text",
                value: part.heading,
              },
              {
                key: "text",
                label: "Text",
                type: "long",
                value: blocksToText(part.blocks),
                hint: "A blank line starts a new paragraph. Lines starting with • make a list.",
              },
            ]
          : [],
      };
    }),
  ];
}

function applyLegalSections(doc: Doc, sections: Section[]) {
  const next = structuredClone(doc);
  const get = (s: Section, key: string) =>
    s.fields.find((f) => f.key === key)?.value;

  const header = sections.find((s) => s.id === "header");
  const title = header && get(header, "headline");
  if (title) next.title = title.trim();

  const body = sections.find((s) => s.id === "body");
  if (body) {
    next.body = get(body, "text") ?? next.body;
    return next;
  }

  const old = (doc.sections as LegalSection[]) ?? [];
  next.sections = sections
    .filter((s) => s.id !== "header")
    .map((s): LegalSection => {
      const index = /^part-(\d+)$/.exec(s.id)?.[1];
      const original = index !== undefined ? old[Number(index)] : undefined;
      // Clauses and tables aren't edited here: keep the section as it was.
      if (original && !canEditAsText(original)) return original;
      const heading = (get(s, "headline") ?? s.title).trim() || "Untitled";
      const blocks = textToBlocks(get(s, "text") ?? "");
      return original ? { ...original, heading, blocks } : { heading, blocks };
    });
  return next;
}

// --- Custom pages ------------------------------------------------------------------------------------------

type LibrarySection = {
  type: string;
  hidden: boolean;
  after?: string | null;
  [key: string]: unknown;
};

const SECTION_NAMES: Record<string, string> = {
  hero: "Hero",
  text: "Text",
  imageText: "Image and text",
  eventDetails: "Event details",
  agenda: "Agenda",
  speakers: "Speakers",
  gallery: "Gallery",
  video: "Video",
  faqs: "FAQs",
  cta: "Call to action",
  logos: "Logos",
  form: "Form",
};

const LOOKS: Record<string, Section["look"]> = {
  hero: "hero",
  imageText: "split",
  cta: "cta",
  gallery: "grid",
  logos: "grid",
  speakers: "grid",
  agenda: "list",
  faqs: "list",
};

function customSections(doc: Doc): Section[] {
  const expanded = doc._expanded ?? {};
  return ((doc.sections as LibrarySection[]) ?? []).map((part, i) => {
    const values = Object.fromEntries(
      Object.entries(part).filter(
        ([key]) => key !== "hidden" && key !== "after" && key !== "type",
      ),
    );
    const fields = fieldsOf(values, expanded);
    return {
      id: `part-${i}`,
      title: SECTION_NAMES[part.type] ?? part.type,
      summary:
        fields.find((f) => f.type === "text" && f.value)?.value.slice(0, 80) ??
        "",
      look: LOOKS[part.type] ?? "text",
      state: part.hidden ? "hidden" : "live",
      fields,
      automatic: fields.length === 0,
    };
  });
}

function applyCustomSections(doc: Doc, sections: Section[]) {
  const next = structuredClone(doc);
  const old = (doc.sections as LibrarySection[]) ?? [];
  next.sections = sections.map((s): LibrarySection => {
    const index = /^part-(\d+)$/.exec(s.id)?.[1];
    const original = index !== undefined ? old[Number(index)] : undefined;
    if (!original) {
      // A section added in the editor becomes a text section.
      const heading = s.fields.find((f) => f.key === "headline")?.value ?? "";
      const text = s.fields.find((f) => f.key === "text")?.value ?? "";
      return {
        type: "text",
        hidden: s.state === "hidden",
        after: null,
        heading,
        body: text ? `<p>${text}</p>` : "",
      };
    }
    const part = structuredClone(original);
    for (const f of s.fields) setPath(part, f.key, f.value, f.type);
    part.hidden = s.state === "hidden";
    return part;
  });
  return next;
}

// --- Record → page -----------------------------------------------------------------------------------------

function toSitePage(id: string, doc: Doc, versions: PageVersion[]): SitePage {
  const legal = isLegal(id);
  const scheduled = doc.draftState?.scheduledFor;
  const seo = doc.seo as { description?: string | null } | undefined;
  const sections = legal ? legalSections(doc) : customSections(doc);
  if (doc.draftState?.hasDraft) {
    for (const s of sections) if (s.state === "live") s.state = "draft";
  }
  return {
    id,
    kind: legal ? "legal" : "page",
    title: String(legal ? doc.title : doc.name),
    path: legal ? `/${doc.key}/` : `/${doc.slug}/`,
    status: scheduled
      ? "scheduled"
      : doc.status === "published"
        ? "live"
        : "draft",
    scheduledFor: scheduled ?? undefined,
    publishedAt: doc.publishedAt ?? doc.updatedAt,
    publishedBy: versions[0]?.by ?? "—",
    description: seo?.description ?? "",
    sections,
    versions,
    hasDraft: !!doc.draftState?.hasDraft,
    raw: doc,
  };
}

// --- Reading -----------------------------------------------------------------------------------------------

type LegalSummary = {
  key: string;
  title: string;
  status: "draft" | "published";
  sectionCount: number;
  publishedAt: string | null;
  draftState: DraftState;
};

/** Legal pages for the Terms & Privacy list. Sections are only loaded when a page is opened. */
export async function listLiveLegalPages(): Promise<SitePage[]> {
  const { data } = await adminJson<{ data: LegalSummary[] }>("/admin/legal");
  return data.map((page) => ({
    id: LEGAL_PREFIX + page.key,
    kind: "legal",
    title: page.title,
    path: `/${page.key}/`,
    status: page.draftState?.scheduledFor
      ? "scheduled"
      : page.status === "published"
        ? "live"
        : "draft",
    publishedAt:
      page.publishedAt ?? page.draftState?.savedAt ?? new Date(0).toISOString(),
    publishedBy: "—",
    description: "",
    sections: Array.from({ length: page.sectionCount }, (_, i) => ({
      id: `part-${i}`,
      title: `Section ${i + 1}`,
      summary: "",
      look: "text" as const,
      state: "live" as const,
      fields: [],
    })),
    versions: [],
    hasDraft: !!page.draftState?.hasDraft,
  }));
}

/** Custom pages, for Other pages. */
export async function listLiveCustomPages() {
  const all: Doc[] = [];
  for (let page = 1; ; page++) {
    const result = await adminJson<Page<Doc>>("/admin/content/custom-pages", {
      query: { page, pageSize: 50 },
    });
    all.push(...result.data);
    if (page >= result.meta.totalPages) break;
  }
  return all.map((doc) => toSitePage(CUSTOM_PREFIX + doc.id, doc, []));
}

export async function getLiveMorePage(id: string) {
  const path = pathFor(id);
  const [{ data }, versions] = await Promise.all([
    adminJson<{ data: Doc }>(path),
    versionsOf(path),
  ]);
  return toSitePage(id, data, versions);
}

export async function getLiveMorePageVersionSections(id: string, n: number) {
  const doc = await getVersion<Doc>(pathFor(id), n);
  return toSitePage(id, doc, []).sections;
}

// --- Writing -----------------------------------------------------------------------------------------------

function save(page: SitePage, doc: Doc) {
  const path = pathFor(page.id);
  if (isLegal(page.id)) {
    // Legal pages are replaced whole. With numbered sections, the HTML body is built from them.
    const readOnly = [
      "key",
      "approval",
      ...((doc.sections as unknown[])?.length ? ["body"] : []),
    ];
    return saveDoc<Doc>(path, doc, readOnly, "PUT");
  }
  return saveDoc<Doc>(path, doc, ["status", "order"], "PATCH");
}

function applySections(page: SitePage, sections: Section[]) {
  const doc = page.raw as Doc;
  return isLegal(page.id)
    ? applyLegalSections(doc, sections)
    : applyCustomSections(doc, sections);
}

export async function saveLiveMorePageDraft(
  page: SitePage,
  sections: Section[],
) {
  await save(page, applySections(page, sections));
  return getLiveMorePage(page.id);
}

export async function publishLiveMorePage(
  page: SitePage,
  sections: Section[] | null,
  opts: { note: string; at?: string },
) {
  if (sections) await save(page, applySections(page, sections));
  await publishDoc(pathFor(page.id), opts);
  return getLiveMorePage(page.id);
}

export async function discardLiveMorePageDraft(page: SitePage) {
  await discardDraft(pathFor(page.id));
  return getLiveMorePage(page.id);
}

export async function restoreLiveMorePage(page: SitePage, n: number) {
  await restoreVersion(pathFor(page.id), n);
  return getLiveMorePage(page.id);
}

export async function saveLiveMorePageSettings(
  page: SitePage,
  settings: { title: string; description: string },
) {
  const doc = structuredClone(page.raw as Doc);
  if (isLegal(page.id)) {
    doc.title = settings.title || doc.title;
  } else {
    const seo = (doc.seo ?? {}) as Record<string, unknown>;
    doc.seo = {
      ...seo,
      title: settings.title || null,
      description: settings.description || null,
    };
  }
  await save(page, doc);
  return getLiveMorePage(page.id);
}

/** New legal pages start from the blank legal template; new custom pages start blank. */
export async function createLiveMorePage(
  kind: "legal" | "page",
  input: { title: string; slug: string },
) {
  if (kind === "legal") {
    await adminJson("/admin/legal", {
      method: "POST",
      body: JSON.stringify({
        key: input.slug,
        title: input.title,
        template: "blank",
      }),
    });
    return getLiveMorePage(LEGAL_PREFIX + input.slug);
  }
  const { data } = await adminJson<{ data: Doc }>(
    "/admin/content/custom-pages",
    {
      method: "POST",
      body: JSON.stringify({
        name: input.title,
        slug: input.slug,
        template: "blank",
      }),
    },
  );
  return toSitePage(CUSTOM_PREFIX + data.id, data, []);
}
