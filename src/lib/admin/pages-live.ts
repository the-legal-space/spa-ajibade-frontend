// The page editor against the real API. Every page (the ten fixed pages, people, practice areas, legal and
// custom pages) is read, saved, published and restored the same way; what differs between them is in a
// LiveKind. The fixed pages' kind is here; the others are in content-live.ts and more-pages-live.ts.

import {
  adminJson,
  discardDraft,
  getVersion,
  listVersions,
  publishDoc,
  restoreVersion,
  saveDoc,
} from "@/lib/admin/api";
import { contentKind, isContentId } from "@/lib/admin/content-live";
import {
  readFields,
  refsFrom,
  writeFields,
  type FieldDef,
  type FieldRef,
  type SectionField,
} from "@/lib/admin/fields";
import { isMorePageId, morePageKind } from "@/lib/admin/more-pages-live";
import { SLIDE_FIELDS, pageSectionFields } from "@/lib/admin/page-fields";
import type { PageVersion, Section, SitePage } from "@/lib/admin/pages";
import {
  makeSection,
  pageState,
  readLibrary,
  writeLibrarySection,
  type LiveDoc,
  type LiveKind,
} from "@/lib/admin/sections";

type LayoutItem = { section: string; hidden: boolean };
type Refs = Record<string, FieldRef>;
type Slide = Record<string, unknown> & { hidden?: boolean };

/** Our page ids, and the API's key, address and name for each. */
const PAGES: Record<string, { key: string; path: string; title: string }> = {
  home: { key: "home", path: "/", title: "Home" },
  about: { key: "about", path: "/about/", title: "About Us" },
  "practice-landing": {
    key: "practice-areas",
    path: "/practice-areas/",
    title: "Practice Areas",
  },
  "people-landing": { key: "people", path: "/people/", title: "Our People" },
  "insights-landing": {
    key: "insights",
    path: "/insights/",
    title: "Insights & News",
  },
  "careers-landing": { key: "careers", path: "/careers/", title: "Careers" },
  offices: { key: "offices", path: "/offices/", title: "Our Offices" },
  faq: { key: "faq", path: "/faq/", title: "FAQs" },
  recognition: {
    key: "recognition",
    path: "/recognitions/",
    title: "Recognition",
  },
  "responsible-business": {
    key: "responsible-business",
    path: "/responsible-business/",
    title: "Responsible Business",
  },
};

/** Our id for one of the API's pages. */
export function pageIdFor(key: string) {
  const found = Object.entries(PAGES).find(([, page]) => page.key === key);
  return found?.[0] ?? key;
}

const SECTION_NAMES: Record<string, string> = {
  hero: "Page header",
  aboutFirm: "Intro",
  eventFeature: "Event card",
  videoShowcase: "Video",
  recognitionSection: "Recognition",
  practiceSection: "Practice areas",
  leadershipSection: "Our people",
  whyChooseUs: "Why choose us",
  insightsSection: "Latest insights",
  faqs: "FAQs",
  closingBanner: "Closing banner",
  story: "Our Story",
  stats: "Track record",
  missionSection: "Mission, vision and values",
  principles: "Principles",
  awardsList: "Awards",
  gridSection: "The practice areas",
  csrBanner: "Responsible Business banner",
  directorySection: "The directory",
  listingSection: "All posts",
  jobsSection: "Open roles",
  officesSection: "The offices",
  contactsSection: "General contacts",
  directoryPage: "Award pages",
  intro: "Intro",
  impactSummary: "Impact numbers",
  featuredStory: "Featured story",
  partnerWithUs: "Partner with us",
  proBono: "Pro bono highlights",
  partners: "Partners",
  causes: "Causes",
  stories: "Stories",
};

/** Cards whose words live in Library › Shared blocks. */
const SHARED: Record<string, string> = {
  faqs: "faqs",
  closingBanner: "closing-banner",
};

const LOOKS: Record<string, Section["look"]> = {
  hero: "hero",
  aboutFirm: "text",
  closingBanner: "cta",
  csrBanner: "cta",
  partnerWithUs: "cta",
  intro: "text",
  faqs: "list",
};

const sectionName = (key: string) =>
  SECTION_NAMES[key] ??
  key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (letter) => letter.toUpperCase())
    .trim();

// --- Sections this code doesn't know -----------------------------------------------------------------------

/**
 * Works out the fields of a section nobody described in page-fields.ts, from what's in it, so a section the
 * API gains later can still be edited. Ids and lists are left alone.
 */
function guessFields(path: string, value: unknown, refs: Refs): FieldDef[] {
  const label = sectionName(path.split(".").pop()!);
  const field = (type: FieldDef["type"]) => [{ key: path, label, type }];
  if (typeof value === "boolean") return field("toggle");
  if (typeof value === "number") return field("number");
  if (typeof value === "string") {
    if (refs[value]?.url) return field("image");
    if (/^[a-f0-9]{24}$/i.test(value)) return [];
    if (/<\w+[^>]*>/.test(value)) return field("rich");
    return field(value.length > 80 ? "long" : "text");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  if ("href" in value && "label" in value) return field("link");
  return Object.entries(value).flatMap(([key, part]) =>
    guessFields(`${path}.${key}`, part, refs),
  );
}

// --- The fixed pages ---------------------------------------------------------------------------------------

const slidesOf = (doc: LiveDoc) =>
  (doc.hero as { slides?: Slide[] } | null)?.slides;

/** The fields of one section, with the odd parts that belong to it but are stored elsewhere on the page. */
export function fieldsFor(key: string, section: string, doc: LiveDoc, refs: Refs) {
  const defs =
    pageSectionFields(key, section) ?? guessFields(section, doc[section], refs);
  if (key === "people" && section === "directorySection") {
    return [...defs, ...groupFields(doc)];
  }
  // Home's header is its carousel: the plain title and picture only show when there are no slides.
  if (key === "home" && section === "hero" && slidesOf(doc)?.length) {
    return defs.filter((def) => def.key.startsWith("hero.carousel."));
  }
  return defs;
}

/** The tabs on Our People, which can be renamed and put in order. */
function groupFields(doc: LiveDoc): FieldDef[] {
  const key = ["roleFilters", "groups", "roleGroups"].find((name) =>
    Array.isArray(doc[name]),
  );
  if (!key) return [];
  const [first] = doc[key] as Record<string, unknown>[];
  const name = first && "name" in first ? "name" : "label";
  return [
    {
      key,
      label: "Groups, in order",
      type: "rows",
      fixed: true,
      rowName: "group",
      hint: "The tabs above the people. The first one opens by itself.",
      columns: [{ key: name, label: "Name", type: "text", required: true }],
    },
  ];
}

function readSlides(doc: LiveDoc, refs: Refs): Section["slides"] {
  return slidesOf(doc)?.map((slide, i) => ({
    id: `slide-${i}`,
    title: String(slide.headline || `Slide ${i + 1}`).slice(0, 40),
    state: slide.hidden ? "hidden" : "live",
    fields: readFields(SLIDE_FIELDS, slide, refs),
  }));
}

function fixedSections(key: string, doc: LiveDoc): Section[] {
  const refs = refsFrom(doc._expanded);
  const layout = (doc.layout as LayoutItem[]) ?? [];
  const library = readLibrary(doc.sections as never, refs);
  const savedLibrary = (doc.sections as { after?: string | null }[]) ?? [];
  const added = (after: (name: string | null) => boolean) =>
    library.filter((_, i) => after(savedLibrary[i]?.after ?? null));

  const sections = layout.flatMap(({ section, hidden }) => {
    const shared = SHARED[section];
    const fields = shared
      ? []
      : readFields(fieldsFor(key, section, doc, refs), doc, refs);
    const slides = section === "hero" ? readSlides(doc, refs) : undefined;
    const hasSlides = !!slides?.length;
    const hasImage = fields.some((f) => f.type === "image" && f.value);
    const own = makeSection(
      section,
      hasSlides ? "Hero carousel" : sectionName(section),
      hasSlides
        ? "carousel"
        : (LOOKS[section] ?? (hasImage ? "split" : "grid")),
      fields,
      {
        state: hidden ? "hidden" : "live",
        shared,
        automatic: !shared && !fields.length && !hasSlides,
        slides: key === "home" ? slides : hasSlides ? slides : undefined,
      },
    );
    if (hasSlides) own.summary = `${slides.length} slides`;
    if (own.automatic) own.summary = "Filled in by the site";
    return [own, ...added((after) => after === section)];
  });
  const names = layout.map((item) => item.section);
  // Everything else shows at the end of the page.
  return [
    ...sections,
    ...added((after) => after === null || !names.includes(after)),
  ];
}

function applySlides(doc: LiveDoc, section: Section) {
  const saved = slidesOf(doc) ?? [];
  const slides = (section.slides ?? []).map((slide) => {
    const index = /^slide-(\d+)$/.exec(slide.id)?.[1];
    const old = index === undefined ? undefined : saved[Number(index)];
    const next: Slide = old ? structuredClone(old) : {};
    writeFields(next, slide.fields, !old);
    next.hidden = slide.state === "hidden";
    return next;
  });
  doc.hero = { ...(doc.hero as object), slides };
}

function applyFixedSections(doc: LiveDoc, sections: Section[]): LiveDoc {
  const next = structuredClone(doc);
  const own = sections.filter((section) => !section.library);
  next.layout = own.map(({ id, state }) => ({
    section: id,
    hidden: state === "hidden",
  }));
  for (const section of own) {
    writeFields(next, section.fields);
    if (section.slides) applySlides(next, section);
  }

  // Each added section says which of the page's own sections it follows. A hidden one isn't on the page,
  // so the nearest shown one is named.
  const lastOwn = sections.findLastIndex((section) => !section.library);
  let after: string | null = null;
  const library: ReturnType<typeof writeLibrarySection>[] = [];
  for (const [i, section] of sections.entries()) {
    if (!section.library) {
      if (section.state !== "hidden" || !after) after = section.id;
      continue;
    }
    const atEnd = i > lastOwn;
    library.push(
      writeLibrarySection(section, doc.sections as never, atEnd ? null : after),
    );
  }
  if (library.length || doc.sections) next.sections = library;
  return next;
}

export const SEO_SETTINGS: FieldDef[] = [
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

function fixedKind(id: string): LiveKind {
  const page = PAGES[id];
  if (!page) throw new Error("That page doesn't exist.");
  return {
    path: `/admin/pages/${page.key}`,
    method: "PUT",
    readOnly: ["key"],
    applySections: applyFixedSections,
    toPage: (doc) => ({
      id,
      kind: "page",
      title: page.title,
      path: page.path,
      description:
        (doc.seo as { description?: string | null })?.description ?? "",
      sections: fixedSections(page.key, doc),
      settings: readFields(SEO_SETTINGS, doc, refsFrom(doc._expanded)),
      ...pageState(doc),
    }),
  };
}

// --- Every kind of page ------------------------------------------------------------------------------------

export function kindOf(id: string): LiveKind {
  if (isContentId(id)) return contentKind(id);
  if (isMorePageId(id)) return morePageKind(id);
  return fixedKind(id);
}

/** The published versions, or null when they could not be loaded. The page itself can still be edited. */
async function versionsOf(path: string): Promise<PageVersion[] | null> {
  const list = await listVersions(path).catch(() => null);
  if (!list?.length) return null;
  return list.map((v) => ({
    id: String(v.number),
    number: v.number,
    at: v.publishedAt,
    by: v.publishedBy?.name ?? v.publishedBy?.username ?? "",
    note: v.note ?? "",
    sections: [],
  }));
}

function toSitePage(
  kind: LiveKind,
  doc: LiveDoc,
  versions: PageVersion[] | null,
) {
  const page = kind.toPage(doc);
  page.versions = versions ?? [];
  page.versionsFailed = !versions;
  if (versions?.[0]) {
    page.publishedBy = versions[0].by;
    page.publishedAt = versions[0].at;
  }
  if (page.hasDraft) {
    for (const section of page.sections) {
      if (section.state === "live" && !section.shared && !section.automatic) {
        section.state = "draft";
      }
    }
  }
  return page;
}

export async function getLivePage(id: string) {
  const kind = kindOf(id);
  const [{ data }, versions] = await Promise.all([
    adminJson<{ data: LiveDoc }>(kind.path),
    versionsOf(kind.path),
  ]);
  return toSitePage(kind, data, versions);
}

/** What a past version said, to compare with now. */
export async function getLiveVersionSections(id: string, n: number) {
  const kind = kindOf(id);
  return kind.toPage(await getVersion<LiveDoc>(kind.path, n)).sections;
}

function save(kind: LiveKind, doc: LiveDoc) {
  return saveDoc<LiveDoc>(kind.path, doc, kind.readOnly, kind.method);
}

/** Saves the sections as a draft. Saving never changes the live site. */
export async function saveLiveDraft(page: SitePage, sections: Section[]) {
  const kind = kindOf(page.id);
  await save(kind, kind.applySections(page.raw as LiveDoc, sections));
  return getLivePage(page.id);
}

/** Saves (if anything changed) and publishes now, or at a time. The API names the version by what changed. */
export async function publishLive(
  page: SitePage,
  sections: Section[] | null,
  at?: string,
) {
  const kind = kindOf(page.id);
  if (sections) {
    await save(kind, kind.applySections(page.raw as LiveDoc, sections));
  }
  await publishDoc(kind.path, { at });
  return getLivePage(page.id);
}

export async function discardLiveDraft(page: SitePage) {
  await discardDraft(kindOf(page.id).path);
}

export async function restoreLive(page: SitePage, n: number) {
  await restoreVersion(kindOf(page.id).path, n);
}

/** Page settings are part of the page: they are saved as a draft and go live with the next publish. */
export async function saveLiveSettings(page: SitePage, fields: SectionField[]) {
  const doc = structuredClone(page.raw as LiveDoc);
  writeFields(doc, fields);
  await save(kindOf(page.id), doc);
}

/** Takes one of a fixed page's sections off it. A copy stays in Trash for 30 days. */
export async function deleteLiveSection(page: SitePage, section: string) {
  await adminJson(`${kindOf(page.id).path}/sections/${section}`, {
    method: "DELETE",
  });
}
