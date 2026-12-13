// Turning records from the API into the page editor's sections, and back. Every kind of page (the fixed
// pages, people, practice areas, legal and custom pages) uses these.

import type { DraftState, Editable } from "@/lib/admin/api";
import {
  fieldText,
  readFields,
  writeFields,
  type FieldRef,
  type SectionField,
} from "@/lib/admin/fields";
import { LIBRARY } from "@/lib/admin/page-fields";
import type { PageVersion, Section, SitePage } from "@/lib/admin/pages";

export type LiveDoc = Editable & {
  draftState: DraftState;
  status?: "draft" | "published";
  publishedAt?: string | null;
  updatedAt?: string;
  [key: string]: unknown;
};

/** How one kind of page is read, saved and shown. */
export type LiveKind = {
  /** Its address in the API. */
  path: string;
  method: "PUT" | "PATCH";
  /** Fields the API returns but doesn't take back. */
  readOnly: string[];
  toPage: (doc: LiveDoc) => SitePage;
  /** Puts the sections back into a copy of the record. */
  applySections: (doc: LiveDoc, sections: Section[]) => LiveDoc;
};

type Refs = Record<string, FieldRef>;

/** The first thing a section says, for its line in the list. */
function summaryOf(fields: SectionField[]) {
  const telling = fields.filter(
    (f) => !["toggle", "choice", "icon", "image", "number"].includes(f.type),
  );
  for (const field of telling) {
    const text = fieldText(field).split("\n")[0]?.trim();
    if (text) return text.slice(0, 80);
  }
  return "";
}

export function makeSection(
  id: string,
  title: string,
  look: Section["look"],
  fields: SectionField[],
  extra: Partial<Section> = {},
): Section {
  const summary = summaryOf(fields);
  return { id, title, look, summary, state: "live", fields, ...extra };
}

// --- The section library -----------------------------------------------------------------------------------

type LibraryPart = {
  type: string;
  hidden: boolean;
  after?: string | null;
  [key: string]: unknown;
};

const LIBRARY_LOOKS: Record<string, Section["look"]> = {
  hero: "hero",
  imageText: "split",
  cta: "cta",
  gallery: "grid",
  logos: "grid",
  speakers: "grid",
  agenda: "list",
  faqs: "list",
};

const LIBRARY_ID = /^library-(\d+)$/;

export function readLibrary(parts: LibraryPart[] | undefined, refs: Refs) {
  return (parts ?? []).map((part, i) => {
    const entry = LIBRARY[part.type];
    const fields = readFields(entry?.fields ?? [], part, refs);
    return makeSection(
      `library-${i}`,
      entry?.name ?? part.type,
      LIBRARY_LOOKS[part.type] ?? "text",
      fields,
      {
        library: part.type,
        state: part.hidden ? "hidden" : "live",
        automatic: !entry,
      },
    );
  });
}

/** An empty section of a type, ready to fill in. */
export function newLibrarySection(type: string): Section {
  const entry = LIBRARY[type]!;
  return makeSection(
    `new-${Date.now()}`,
    entry.name,
    LIBRARY_LOOKS[type] ?? "text",
    readFields(entry.fields, {}, {}),
    { library: type, state: "draft" },
  );
}

export function writeLibrarySection(
  section: Section,
  saved: LibraryPart[] | undefined,
  after: string | null,
): LibraryPart {
  const index = LIBRARY_ID.exec(section.id)?.[1];
  const old = index === undefined ? undefined : saved?.[Number(index)];
  const part: LibraryPart = old
    ? structuredClone(old)
    : { type: section.library!, hidden: false };
  writeFields(part, section.fields, !old);
  return { ...part, hidden: section.state === "hidden", after };
}

// --- What every page has in common -------------------------------------------------------------------------

/** Where the page stands: live, a draft, or waiting for its time. */
export function pageState(doc: LiveDoc) {
  const scheduledFor = doc.draftState?.scheduledFor ?? undefined;
  // The fixed pages have no status of their own: they are always on the site.
  const isLive = doc.status !== "draft";
  const status: SitePage["status"] = scheduledFor
    ? "scheduled"
    : isLive
      ? "live"
      : "draft";
  return {
    status,
    scheduledFor,
    publishedAt:
      doc.publishedAt ??
      doc.updatedAt ??
      doc.draftState?.savedAt ??
      new Date(0).toISOString(),
    publishedBy: "",
    versions: [] as PageVersion[],
    hasDraft: !!doc.draftState?.hasDraft,
    raw: doc,
  };
}

// --- Two people editing the same page ----------------------------------------------------------------------

/** What a section holds, to tell whether it changed. "Live" or "draft" is where it stands, not what it holds. */
export function sectionText(section: Section) {
  const values = (fields: SectionField[]) => fields.map((f) => f.value);
  const { state, fields, slides } = section;
  return JSON.stringify([
    state === "hidden",
    values(fields),
    slides?.map((s) => [s.id, s.state === "hidden", values(s.fields)]),
  ]);
}

const sameContent = (a: Section, b: Section) =>
  sectionText(a) === sectionText(b);

/**
 * Someone else saved the page first. Puts this person's changes on top of the newer copy: `base` is what they
 * started from, `mine` what they have now, `latest` what's saved.
 */
export function mergeSections(
  base: Section[],
  mine: Section[],
  latest: Section[],
): Section[] {
  // Added sections are told apart by their place, which only holds while nobody added or removed one.
  const countAdded = (list: Section[]) => list.filter((s) => s.library).length;
  const placesHold = countAdded(base) === countAdded(latest);
  const asNew = (section: Section, i: number) => ({
    ...section,
    id: section.id.startsWith("new-") ? section.id : `new-${Date.now()}-${i}`,
  });

  const merged = latest.map((theirs) => {
    const before = base.find((s) => s.id === theirs.id);
    const now = mine.find((s) => s.id === theirs.id);
    if (!before || !now || sameContent(before, now)) return theirs;
    if (theirs.library && !placesHold) return theirs;
    return {
      ...theirs,
      state: now.state === before.state ? theirs.state : now.state,
      fields: theirs.fields.map((field) => {
        const old = before.fields.find((f) => f.key === field.key);
        const own = now.fields.find((f) => f.key === field.key);
        return own && own.value !== old?.value ? own : field;
      }),
      slides:
        JSON.stringify(now.slides) === JSON.stringify(before.slides)
          ? theirs.slides
          : now.slides?.map((slide, i) => ({ ...slide, id: `new-${i}` })),
    };
  });

  const extra = mine.filter((section) => {
    if (section.id.startsWith("new-")) return true;
    const before = base.find((s) => s.id === section.id);
    const changed = before && !sameContent(before, section);
    return !!section.library && !placesHold && changed;
  });
  return [...merged, ...extra.map(asNew)];
}
