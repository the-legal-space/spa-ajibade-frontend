import { adminJson, discardDraft, getVersion, listVersions, publishDoc, restoreVersion, saveDoc, type DraftState, type Editable, type Expanded } from "@/lib/admin/api";
import type { PageVersion, Section, SectionField, SitePage } from "@/lib/admin/pages";
import {
  discardLiveContentDraft,
  getLiveContentVersionSections,
  isContentId,
  isContentPage,
  publishLiveContent,
  restoreLiveContent,
  saveLiveContentDraft,
  saveLiveContentSettings,
} from "@/lib/admin/content-live";
import {
  discardLiveMorePageDraft,
  getLiveMorePageVersionSections,
  isMorePage,
  isMorePageId,
  publishLiveMorePage,
  restoreLiveMorePage,
  saveLiveMorePageDraft,
  saveLiveMorePageSettings,
} from "@/lib/admin/more-pages-live";

/**
 * The page editor against the real API (GET/PUT /admin/pages/{key}).
 *
 * A page document is one object per section, plus `layout` ([{ section, hidden }]) for order and visibility.
 * Rather than hard-code each page's schema, the editor reads the document itself: text, links (label → href)
 * and images become fields, the Home `slides` become slides, and anything else (picked id lists, settings)
 * is kept exactly as it was and sent back untouched. Saving writes the edited values back into the same
 * document and PUTs it with If-Match; publishing is POST …/publish.
 */

export type PageDoc = Editable & { key: string; layout: { section: string; hidden: boolean }[]; seo?: { title: string | null; description: string | null; ogImage: string | null }; draftState: DraftState; [k: string]: unknown };

/** Our page ids → the API's page keys. Pages not listed here are not in /admin/pages. */
export const PAGE_KEYS: Record<string, string> = {
  home: "home",
  about: "about",
  "practice-landing": "practice-areas",
  "people-landing": "people",
  "insights-landing": "insights",
  "careers-landing": "careers",
  offices: "offices",
  faq: "faq",
  "responsible-business": "responsible-business",
};
const PATHS: Record<string, string> = { home: "/", about: "/about/", "practice-areas": "/practice-areas/", people: "/people/", insights: "/insights/", careers: "/careers/", offices: "/offices/", faq: "/faq/", "responsible-business": "/responsible-business/", recognition: "/recognitions/" };
const TITLES: Record<string, string> = { home: "Home", about: "About Us", "practice-areas": "Practice Areas", people: "Our People", insights: "Insights & News", careers: "Careers", offices: "Our Offices", faq: "FAQs", "responsible-business": "Responsible Business", recognition: "Recognition" };

const SECTION_NAMES: Record<string, string> = {
  hero: "Hero carousel",
  eventFeature: "Event card",
  aboutFirm: "Intro",
  recognitionSection: "Recognition",
  practiceSection: "Practice areas",
  leadershipSection: "Our people",
  insightsSection: "Latest insights",
  whyChooseUs: "Why choose us",
  videoShowcase: "Video",
  story: "Our Story",
  trackRecord: "Track record",
  mission: "Mission, Vision & Values",
  principles: "Principles",
  awardsList: "Recognition",
  stats: "Stats",
};
const LONG = /^(text|body|paragraph|intro|subtitle|description|caption|quote|summary|content|message)$/i;
const HEX = /^[a-f0-9]{24}$/i;

const humanize = (k: string) => SECTION_NAMES[k] ?? k.replace(/([A-Z])/g, " $1").replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase()).trim();
const label = (path: string) => humanize(path.split(".").filter((p) => !/^\d+$/.test(p)).pop() ?? path);

type Link = { label: string; href: string; style?: string };
const isLink = (v: unknown): v is Link => !!v && typeof v === "object" && !Array.isArray(v) && "href" in v && "label" in v;

/** Text, link and image fields found in an object, two levels deep. Keys are paths inside the object. */
export function fieldsOf(obj: Record<string, unknown>, expanded: Record<string, Expanded>, prefix = "", depth = 0): SectionField[] {
  const out: SectionField[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (k === "after" || k === "type") continue;
    if (typeof v === "string") {
      const ex = HEX.test(v) ? expanded[v] : undefined;
      if (ex?.kind === "media") out.push({ key, label: label(key), type: "image", value: ex.alt ? `${ex.url.split("/").pop()} · ${ex.alt}` : (ex.url.split("/").pop() ?? v), src: ex.url });
      else if (!HEX.test(v) && !/^\d{4}-\d\d-\d\dT/.test(v)) out.push({ key, label: label(key), type: LONG.test(k) || v.length > 140 ? "long" : "text", value: v });
    } else if (v === null && LONG.test(k)) {
      out.push({ key, label: label(key), type: "long", value: "" });
    } else if (isLink(v)) {
      out.push({ key, label: label(key), type: "link", value: `${v.label} → ${v.href}` });
    } else if (v && typeof v === "object" && !Array.isArray(v) && depth < 1) {
      out.push(...fieldsOf(v as Record<string, unknown>, expanded, key, depth + 1));
    }
  }
  return out;
}

export function setPath(obj: Record<string, unknown>, path: string, value: string, kind: SectionField["type"]) {
  const parts = path.split(".");
  let o: Record<string, unknown> = obj;
  for (const p of parts.slice(0, -1)) o = (o[p] ??= {}) as Record<string, unknown>;
  const last = parts.at(-1)!;
  if (kind === "image") return; // images are picked in Media; the id stays as it was
  if (kind === "link") {
    const [l, h] = value.split("→").map((x) => x.trim());
    if (!l && !h) o[last] = null;
    else o[last] = { ...(isLink(o[last]) ? (o[last] as Link) : { style: "solid" }), label: l ?? "", href: h ?? "" };
    return;
  }
  o[last] = value === "" && o[last] === null ? null : value;
}

/** The document → the editor's sections. */
export function toSections(doc: PageDoc): Section[] {
  const expanded = doc._expanded ?? {};
  return doc.layout.map(({ section, hidden }) => {
    const raw = doc[section];
    const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const slides = Array.isArray(obj.slides)
      ? (obj.slides as Record<string, unknown>[]).map((sl, i) => ({
          id: `${section}.slides.${i}`,
          title: String(sl.headline ?? sl.title ?? `Slide ${i + 1}`).slice(0, 40),
          state: (sl.hidden ? "hidden" : "live") as Section["state"],
          fields: fieldsOf(sl, expanded),
        }))
      : undefined;
    const fields = fieldsOf(Object.fromEntries(Object.entries(obj).filter(([k]) => k !== "slides")), expanded);
    const kept = Object.entries(obj).filter(([k, v]) => k !== "slides" && Array.isArray(v)).map(([k, v]) => `${(v as unknown[]).length} ${humanize(k).toLowerCase()}`);
    return {
      id: section,
      title: humanize(section),
      summary: slides ? `${slides.length} slides` : kept.length ? kept.join(" · ") : String(fields.find((f) => f.type === "text")?.value ?? "").slice(0, 80),
      look: slides ? "carousel" : section === "hero" ? "hero" : fields.some((f) => f.type === "image") ? "split" : kept.length ? "grid" : "text",
      state: hidden ? "hidden" : doc.draftState?.hasDraft ? "draft" : "live",
      fields,
      slides,
      automatic: !fields.length && !slides,
    } satisfies Section;
  });
}

/** Writes the editor's sections back into a copy of the document. */
export function applySections(doc: PageDoc, sections: Section[]): PageDoc {
  const next = structuredClone(doc);
  next.layout = sections.filter((s) => s.id in next || doc.layout.some((l) => l.section === s.id)).map((s) => ({ section: s.id, hidden: s.state === "hidden" }));
  for (const s of sections) {
    const obj = next[s.id];
    if (!obj || typeof obj !== "object") continue;
    for (const f of s.fields) setPath(obj as Record<string, unknown>, f.key, f.value, f.type);
    const slides = (obj as { slides?: Record<string, unknown>[] }).slides;
    if (slides && s.slides) {
      // Slides keep their position; ones removed in the editor are dropped, new ones copy the first slide's shape.
      (obj as { slides: Record<string, unknown>[] }).slides = s.slides.map((sl) => {
        const idx = Number(sl.id.split(".").pop());
        const base = Number.isInteger(idx) && slides[idx] ? structuredClone(slides[idx]!) : structuredClone(slides[0] ?? {});
        for (const f of sl.fields) setPath(base, f.key, f.value, f.type);
        if ("hidden" in base || sl.state === "hidden") base.hidden = sl.state === "hidden";
        return base;
      });
    }
  }
  return next;
}

function toSitePage(id: string, doc: PageDoc, versions: PageVersion[]): SitePage {
  const last = versions[0];
  return {
    id,
    kind: "page",
    title: TITLES[doc.key] ?? humanize(doc.key),
    path: PATHS[doc.key] ?? `/${doc.key}/`,
    status: doc.draftState?.scheduledFor ? "scheduled" : "live",
    scheduledFor: doc.draftState?.scheduledFor ?? undefined,
    publishedAt: last?.at ?? doc.draftState?.savedAt ?? new Date(0).toISOString(),
    publishedBy: last?.by ?? "—",
    description: doc.seo?.description ?? "",
    sections: toSections(doc),
    versions,
    hasDraft: !!doc.draftState?.hasDraft,
    raw: doc,
  };
}

const pathFor = (id: string) => {
  const key = PAGE_KEYS[id];
  if (!key) throw new Error("This page can't be edited here yet.");
  return `/admin/pages/${key}`;
};

/** Versions are listed with their number; compare reads the version's document on demand. */
async function versionsOf(path: string): Promise<PageVersion[]> {
  const list = await listVersions(path).catch(() => []);
  return list.map((v) => ({ id: String(v.number), number: v.number, at: v.publishedAt, by: v.publishedBy?.name ?? v.publishedBy?.username ?? "—", note: v.note ?? "", sections: [] }));
}

export async function getLivePage(id: string) {
  const path = pathFor(id);
  const [{ data }, versions] = await Promise.all([adminJson<{ data: PageDoc }>(path), versionsOf(path)]);
  return toSitePage(id, data, versions);
}
export async function getLiveVersionSections(id: string, n: number) {
  if (isContentId(id)) return getLiveContentVersionSections(id, n);
  if (isMorePageId(id)) return getLiveMorePageVersionSections(id, n);
  return toSections(await getVersion<PageDoc>(pathFor(id), n));
}
/** Saves the sections as a draft. Saving never changes the live site. */
export async function saveLiveDraft(page: SitePage, sections: Section[]) {
  if (isContentPage(page)) return saveLiveContentDraft(page, sections);
  if (isMorePage(page)) return saveLiveMorePageDraft(page, sections);
  const doc = await saveDoc<PageDoc>(pathFor(page.id), applySections(page.raw as PageDoc, sections), ["key"]);
  return toSitePage(page.id, doc, page.versions);
}
/** Saves (if anything changed) and publishes now, or schedules for `at`. */
export async function publishLive(page: SitePage, sections: Section[] | null, opts: { note: string; at?: string }) {
  if (isContentPage(page)) return publishLiveContent(page, sections, opts);
  if (isMorePage(page)) return publishLiveMorePage(page, sections, opts);
  const path = pathFor(page.id);
  if (sections) await saveDoc<PageDoc>(path, applySections(page.raw as PageDoc, sections), ["key"]);
  await publishDoc(path, opts);
  return getLivePage(page.id);
}
export async function discardLiveDraft(page: SitePage) {
  if (isContentPage(page)) return discardLiveContentDraft(page);
  if (isMorePage(page)) return discardLiveMorePageDraft(page);
  await discardDraft(pathFor(page.id));
  return getLivePage(page.id);
}
export async function restoreLive(page: SitePage, n: number) {
  if (isContentPage(page)) return restoreLiveContent(page, n);
  if (isMorePage(page)) return restoreLiveMorePage(page, n);
  await restoreVersion(pathFor(page.id), n);
  return getLivePage(page.id);
}
export async function saveLiveSeo(page: SitePage, seo: { title: string; description: string }) {
  if (isContentPage(page)) return saveLiveContentSettings(page, seo);
  if (isMorePage(page)) return saveLiveMorePageSettings(page, seo);
  const doc = page.raw as PageDoc;
  await saveDoc<PageDoc>(pathFor(page.id), { ...doc, seo: { ogImage: null, ...doc.seo, title: seo.title || null, description: seo.description || null } }, ["key"]);
  return getLivePage(page.id);
}
