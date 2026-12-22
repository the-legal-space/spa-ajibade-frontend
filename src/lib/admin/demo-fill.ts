// Demo mode only: fills the sample pages with real content so the editor shows what the site really says.
// Profiles, insights, people and practice areas come from the live site's public API; shared blocks
// (menu, footer, FAQs, banners) come from the admin's own block data.

import { API_BASE_URL } from "@/lib/env";
import { FIGMA, TEMPORARY_HOME_HERO_SECOND_SLIDE } from "@/lib/figma-assets";
import {
  getFooterOffices,
  getMenu,
  getSimpleBlock,
  listFaqs,
} from "@/lib/admin/content";
import { readFields, type FieldRef } from "@/lib/admin/fields";
import { fieldsFor } from "@/lib/admin/pages-live";
import type {
  FieldType,
  PersonGroup,
  Section,
  SectionField,
  SitePage,
} from "@/lib/admin/pages";

type Item = { title: string; text?: string; image?: string };

type PublicProfile = {
  displayName: string;
  roleLabel: string | null;
  bio: string | null;
  email: string | null;
  linkedinUrl: string | null;
  photo: { url: string; alt: string } | null;
  practiceAreas: { title: string }[];
  recentPublications: { title: string; excerpt: string | null }[];
};

export type PublicPerson = {
  slug: string;
  displayName: string;
  roleLabel: string | null;
  photo: { url: string } | null;
  practiceAreas: { title: string }[];
};

/** Reads a public API list or record. Returns null when the API can't be reached, so callers keep the sample text. */
async function getPublic<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`);
    if (!res.ok) return null;
    const body = (await res.json()) as { data: T };
    return body.data;
  } catch {
    return null;
  }
}

/** Everyone on the live site's Our People page, most senior first. Empty if the API can't be reached. */
export async function fetchPublicPeople(): Promise<PublicPerson[]> {
  const people = await getPublic<PublicPerson[]>("/people?pageSize=50");
  return people ?? [];
}

export function groupForRole(role: string): PersonGroup {
  if (role === "Managing Partner" || role.startsWith("Chief"))
    return "Management";
  if (role.includes("Consultant")) return "Consultants";
  if (role.includes("Partner")) return "Partners";
  return "Associates";
}

// Each page's fill, started once, so edits made in the editor aren't overwritten on the next load.
// Kept as a promise so a screen and the background preload asking at the same time both wait for it.
const fills = new Map<string, Promise<void>>();

export function fillFromPublicSite(page: SitePage) {
  let fill = fills.get(page.id);
  if (!fill) {
    fill = fillPage(page);
    fills.set(page.id, fill);
  }
  return fill;
}

async function fillPage(page: SitePage) {
  await rebuildFromLayout(page);
  for (const section of page.sections) {
    let items: Item[] | null = null;
    if (section.shared) {
      items = await sharedBlockItems(section.shared);
    } else if (section.automatic) {
      items = await automaticItems(section, page);
    }
    if (items) {
      section.items = items;
    }
  }

  if (page.kind === "person") {
    await fillPerson(page);
  }
  await fillHero(page);
  if (page.id === "home") await fillHome(page);
  if (page.kind === "legal") await fillLegal(page);
  if (page.kind === "practice-area") await fillPracticeArea(page);
}

type PublicArea = {
  id: string;
  slug: string;
  title: string;
  heroIntro?: string | null;
  heroImages?: { url: string; alt?: string }[];
  overview?: string | null;
  coreServices?: { title: string; description?: string | null }[];
  approach?: { text?: string | null; points?: (string | { title?: string; text?: string })[] } | null;
  industries?: { name: string }[];
  lead?: { displayName: string; roleLabel?: string | null; photo?: { url: string } | null } | null;
  keyContacts?: { displayName: string; roleLabel?: string | null; photo?: { url: string } | null }[];
  recentPublications?: { title: string; excerpt?: string | null }[];
};

/** Every practice area on the live site, by address. */
export async function fetchPublicAreas() {
  return (await getPublic<{ id: string; slug: string; title: string }[]>("/practice-areas?pageSize=50")) ?? [];
}

/** One live practice area page, read once. */
const areaPages = new Map<string, Promise<PublicArea | null>>();
export function fetchPublicArea(slug: string) {
  if (!areaPages.has(slug)) areaPages.set(slug, getPublic<PublicArea>(`/practice-areas/${encodeURIComponent(slug)}`));
  return areaPages.get(slug)!;
}

/** A practice area page: the sections and words the live page has, in place of the sample text. */
async function fillPracticeArea(page: SitePage) {
  const area = await fetchPublicArea(page.id);
  if (!area) return;
  const section = (id: string, title: string, look: Section["look"], summary: string): Section => ({
    id,
    title,
    summary,
    look,
    state: "live",
    fields: [],
  });

  const hero = section("hero", "Page header", "hero", `“${area.title}”`);
  setField(hero, "title", "Headline", "text", area.title);
  if (area.heroIntro) setField(hero, "heroIntro", "Intro", "long", area.heroIntro);
  const pictures = area.heroImages ?? [];
  if (pictures.length) {
    const field = setField(hero, "heroImages", "Pictures", "images", JSON.stringify(pictures.map((p) => p.url)));
    field.refs = Object.fromEntries(pictures.map((p) => [p.url, { name: p.alt ?? area.title, url: p.url }]));
  }

  const overview = section("overview", "Overview", "text", area.overview ? `${area.overview.slice(0, 90).trimEnd()}…` : "Not written yet");
  if (area.overview) setField(overview, "overview", "Text", "long", area.overview);

  const services = section("coreServices", "Core services", "list", `${area.coreServices?.length ?? 0} services`);
  services.items = (area.coreServices ?? []).map((item) => ({ title: item.title, text: item.description ?? "" }));

  const approach = section("approach", "Our approach", "split", area.approach?.text ? `${area.approach.text.slice(0, 90).trimEnd()}…` : "Not written yet");
  if (area.approach?.text) setField(approach, "approach.text", "Text", "long", area.approach.text);
  approach.items = (area.approach?.points ?? []).map((point) =>
    typeof point === "string" ? { title: point } : { title: point.title ?? "", text: point.text ?? "" },
  );

  const industries = section("industries", "Industries", "list", `${area.industries?.length ?? 0} industries`);
  industries.items = (area.industries ?? []).map((item) => ({ title: item.name }));

  const people = [...(area.lead ? [area.lead] : []), ...(area.keyContacts ?? [])];
  const contacts = section("contacts", "Lead and key contacts", "contacts", people.map((p) => p.displayName).join(", ") || "No one chosen yet");
  contacts.items = people.map((p, i) => ({ title: p.displayName, text: i === 0 && area.lead ? `Leads the practice · ${p.roleLabel ?? ""}` : (p.roleLabel ?? ""), image: p.photo?.url }));

  const recent = section("recentPublications", "Recent publications", "grid", `${area.recentPublications?.length ?? 0} latest posts tagged ${area.title}`);
  recent.automatic = true;
  recent.items = (area.recentPublications ?? []).map((post) => ({ title: post.title, text: post.excerpt ?? "" }));

  const top = page.sections.find((s) => s.shared === "menu");
  const closingBanner = page.sections.find((s) => s.shared === "closing-banner");
  const bottom = page.sections.find((s) => s.shared === "footer");
  page.title = area.title;
  page.path = `/practice-areas/${area.slug}/`;
  page.sections = [
    ...(top ? [top] : []),
    hero,
    overview,
    services,
    approach,
    industries,
    contacts,
    recent,
    ...(closingBanner ? [closingBanner] : []),
    ...(bottom ? [bottom] : []),
  ];
}

/** Terms and Privacy: the live text, one section per heading, in place of the sample paragraphs. */
async function fillLegal(page: SitePage) {
  const live = await getPublic<{ title: string; body: string; updatedAt?: string }>(`/legal/${page.id}`);
  if (!live?.body) return;
  const parts = live.body.split(/<h2[^>]*>/i).slice(1);
  const sections: Section[] = parts.map((part, index) => {
    const [heading, ...rest] = part.split(/<\/h2>/i);
    const title = htmlToText(heading ?? "").trim() || `Part ${index + 1}`;
    const text = htmlToText(rest.join(" ")).trim();
    return {
      id: `legal-${index + 1}`,
      title,
      summary: text.length > 90 ? `${text.slice(0, 90).trimEnd()}…` : text,
      look: "text",
      state: "live",
      fields: [{ key: `part${index + 1}.text`, label: "Text", type: "long", value: text }],
    };
  });
  const updated = live.updatedAt
    ? new Date(live.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : null;
  const head: Section = {
    id: "legal-header",
    title: "Header",
    summary: `“${live.title}”`,
    look: "hero",
    state: "live",
    fields: [{ key: "title", label: "Title", type: "text", value: live.title }],
  };
  const contents: Section = {
    id: "legal-contents",
    title: "Contents",
    summary: `Built from the headings · ${sections.length} entries${updated ? ` · last updated ${updated}` : ""}`,
    look: "toc",
    state: "live",
    automatic: true,
    fields: [],
  };
  const top = page.sections.find((s) => s.shared === "menu");
  const bottom = [...page.sections].reverse().find((s) => s.shared === "footer");
  page.title = live.title;
  if (live.updatedAt) page.publishedAt = live.updatedAt;
  page.sections = [...(top ? [top] : []), head, contents, ...sections, ...(bottom ? [bottom] : [])];
}

type PublicPicture = { url: string; alt: string } | null | undefined;
type PublicLink = { label?: string | null; href?: string | null } | null | undefined;
type PublicHeading = { eyebrow?: string | null; title?: string | null };
type PublicHome = {
  hero?: {
    title?: string;
    subtitle?: string;
    image?: PublicPicture;
    images?: PublicPicture[];
    primaryCta?: PublicLink;
    secondaryCta?: PublicLink;
    carousel?: { autoplay?: boolean; intervalSeconds?: number; pauseOnHover?: boolean; showArrows?: boolean; showDots?: boolean };
  };
  aboutFirm?: PublicHeading & { paragraphs?: string[]; cta?: PublicLink };
  videoShowcase?: { videoUrl?: string | null; poster?: PublicPicture; caption?: string | null } | null;
  recognitionSection?: PublicHeading & { image?: PublicPicture; badges?: { title: string; year?: number }[] };
  practiceSection?: PublicHeading;
  practiceAreas?: { title: string }[];
  leadershipSection?: PublicHeading;
  leadership?: { displayName: string; roleLabel?: string | null; photo?: { url: string } | null }[];
  whyChooseUs?: PublicHeading & { text?: string | null; image?: PublicPicture; points?: { title: string }[] };
  insightsSection?: PublicHeading;
  latestInsights?: { title: string; excerpt?: string | null }[];
};

// --- Website pages built from the live page's own layout --------------------------------------------------

/** Admin page id → the live page key and address. */
const LAYOUT_PAGES: Record<string, [string, string]> = {
  about: ["about", "/about/"],
  "practice-landing": ["practice-areas", "/practice-areas/"],
  "people-landing": ["people", "/people/"],
  "insights-landing": ["insights", "/insights/"],
  "careers-landing": ["careers", "/careers/"],
  offices: ["offices", "/offices/"],
  faq: ["faq", "/faq/"],
  "responsible-business": ["responsible-business", "/responsible-business/"],
};

/** The names the real admin gives these sections (pages-live.ts). */
const LAYOUT_NAMES: Record<string, string> = {
  hero: "Page header",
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
  contactsSection: "Other contacts",
  title: "Title",
  images: "Pictures",
  intro: "Intro",
  impactSummary: "Impact in numbers",
  featuredStory: "Featured story",
  partnerWithUs: "Partner with us",
  backLink: "Back link",
  faqs: "FAQs",
  closingBanner: "Closing banner",
};

const LAYOUT_SHARED: Record<string, string> = { faqs: "faqs", closingBanner: "closing-banner" };

type LiveValue = Record<string, unknown> | null | undefined;
type LivePicture = { url: string; alt?: string };
const isPicture = (value: unknown): value is LivePicture =>
  !!value && typeof value === "object" && typeof (value as LivePicture).url === "string";
const plain = (html: string) => htmlToText(html).replace(/\s+/g, " ").trim();

/**
 * A public record in the shape the admin API sends: pictures become their address and people their id, each
 * named in `refs`, so the real admin's field definitions can read it.
 */
function adminDoc(value: unknown, refs: Record<string, FieldRef>): unknown {
  if (Array.isArray(value)) return value.map((item) => adminDoc(item, refs));
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  if (typeof record.url === "string" && ("alt" in record || "width" in record)) {
    const name = typeof record.alt === "string" && record.alt ? record.alt : decodeURIComponent(record.url.split("/").pop() ?? "");
    refs[record.url] = { name, url: record.url };
    return record.url;
  }
  if (typeof record.id === "string" && typeof record.displayName === "string") {
    refs[record.id] = { name: record.displayName };
    return record.id;
  }
  return Object.fromEntries(Object.entries(record).map(([key, part]) => [key, adminDoc(part, refs)]));
}

/**
 * Replaces a sample page's sections with the live page's: same sections, order, names and words. The site
 * header and footer stay at either end. Nothing changes when the API can't be reached.
 */
async function rebuildFromLayout(page: SitePage) {
  const target = LAYOUT_PAGES[page.id];
  if (!target) return;
  const live = await getPublic<Record<string, unknown> & { layout?: string[] }>(`/pages/${target[0]}`);
  if (!live?.layout?.length) return;

  const refs: Record<string, FieldRef> = {};
  const doc = adminDoc(live, refs) as Record<string, unknown>;
  const sections: Section[] = [];
  for (const key of live.layout) {
    const section = await layoutSection(key, live[key] as LiveValue, live);
    // What can be edited: the real admin's fields for this section, read from the live record.
    if (!section.shared) {
      const defs = fieldsFor(target[0], key, doc as never, refs);
      if (defs.length) section.fields = readFields(defs, doc, refs);
    }
    sections.push(section);
  }
  const head = page.sections.find((s) => s.shared === "menu");
  const foot = [...page.sections].reverse().find((s) => s.shared === "footer");
  page.path = target[1];
  page.sections = [...(head ? [head] : []), ...sections, ...(foot ? [foot] : [])];
}

async function layoutSection(key: string, value: LiveValue, live: Record<string, unknown>): Promise<Section> {
  const title = LAYOUT_NAMES[key] ?? key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
  const section: Section = {
    id: key,
    title,
    summary: "",
    look: key === "hero" ? "hero" : key === "csrBanner" || key === "closingBanner" ? "cta" : key === "faqs" ? "list" : "grid",
    state: "live",
    fields: [],
  };
  // A few sections are a bare value rather than a group of fields.
  if (key === "title" && typeof live.title === "string") {
    setField(section, "title", "Title", "text", live.title);
    section.summary = `“${live.title}”`;
    return section;
  }
  if (key === "images" && Array.isArray(live.images)) {
    const images = (live.images as unknown[]).filter(isPicture);
    const field = setField(section, "images", "Pictures", "images", JSON.stringify(images.map((image) => image.url)));
    field.refs = Object.fromEntries(images.map((image) => [image.url, { name: image.alt ?? "", url: image.url }]));
    section.look = "grid";
    section.summary = `${images.length} ${images.length === 1 ? "picture" : "pictures"}`;
    return section;
  }
  if (key === "backLink" && value && typeof value.label === "string") {
    setField(section, "backLink", "Link", "link", `${value.label} → ${String(value.href ?? "")}`);
    section.summary = String(value.label);
    return section;
  }
  const shared = LAYOUT_SHARED[key];
  if (shared) {
    section.shared = shared;
    section.summary = key === "faqs" ? "Questions from the FAQs block" : "From the Closing banner block";
    return section;
  }
  if (!value) {
    section.summary = "Nothing set for this section yet";
    return section;
  }

  const add = (name: string, label: string, text: unknown, type: FieldType = "text") => {
    if (typeof text === "string" && text) setField(section, `${key}.${name}`, label, type, text);
  };
  const addLink = (name: string, label: string, cta: unknown) => {
    const link = cta as PublicLink;
    if (link?.label) setField(section, `${key}.${name}`, label, "link", `${link.label} → ${link.href ?? ""}`);
  };
  const addPicture = (name: string, label: string, image: unknown) => {
    if (!isPicture(image)) return;
    const field = setField(section, `${key}.${name}`, label, "image", `${image.url.split("/").pop()} · ${image.alt ?? ""}`);
    field.src = image.url;
  };

  add("eyebrow", "Small heading", value.eyebrow);
  add("title", key === "hero" ? "Headline" : "Title", value.title);
  add("subtitle", "Intro", value.subtitle, "long");
  add("text", "Text", value.text, "long");
  add("paragraph", "Text", value.paragraph, "long");
  if (Array.isArray(value.paragraphs)) add("paragraphs", "Text", (value.paragraphs as string[]).join("\n\n"), "long");
  add("quote", "Quote", value.quote, "long");
  addPicture("image", "Picture", value.image);
  if (Array.isArray(value.images)) {
    const images = (value.images as unknown[]).filter(isPicture);
    if (images.length > 1) {
      const field = setField(section, `${key}.images`, "Pictures", "images", JSON.stringify(images.map((image) => image.url)));
      field.refs = Object.fromEntries(images.map((image) => [image.url, { name: image.alt ?? "", url: image.url }]));
    } else {
      addPicture("images", "Picture", images[0]);
    }
  }
  addLink("primaryCta", "Main button", value.primaryCta);
  addLink("secondaryCta", "Second button", value.secondaryCta);
  addLink("cta", "Button", value.cta);

  // What the section lists, as the site shows it.
  const rawItems = Array.isArray(value.items) ? (value.items as Record<string, unknown>[]) : [];
  let items: Item[] = rawItems.map((item) => ({
    title: String(item.value ?? item.title ?? item.name ?? ""),
    text: [item.label, item.caption, typeof item.body === "string" ? plain(item.body) : item.text]
      .filter((part): part is string => typeof part === "string" && !!part)
      .join(" · "),
  }));
  if (key === "gridSection" && Array.isArray(live.practiceAreas)) {
    items = (live.practiceAreas as { title: string }[]).map((area) => ({ title: area.title }));
  }
  if (key === "directorySection") {
    items = (await fetchPublicPeople()).map((person) => ({
      title: person.displayName,
      text: person.roleLabel ?? "",
      image: person.photo?.url,
    }));
  }
  if (key === "listingSection" && Array.isArray(live.listing)) {
    items = (live.listing as { title?: string; excerpt?: string | null }[])
      .filter((post) => post.title)
      .map((post) => ({ title: post.title!, text: post.excerpt ?? "" }));
  }
  if (key === "officesSection") {
    const offices = (await getPublic<{ name: string; address: string; phone: string }[]>("/offices")) ?? [];
    items = offices.map((office) => ({ title: office.name, text: `${office.address} · ${office.phone}` }));
    const shown = [value.showMap && "map", value.showHours && "opening hours", value.showPhoto && "photos"].filter(Boolean);
    section.summary = `${offices.length} offices as ${String(value.layout ?? "cards")}${shown.length ? `, with ${shown.join(" and ")}` : ""}`;
  }
  if (key === "impactSummary" && Array.isArray(value.items) && !value.items.length) {
    section.summary = "No numbers added yet, so the site hides this section";
  }
  if (key === "jobsSection") {
    const jobs = Array.isArray(live.jobs) ? (live.jobs as { title?: string }[]) : [];
    items = jobs.filter((job) => job.title).map((job) => ({ title: job.title! }));
    const empty = (value.emptyState as { title?: string } | undefined)?.title;
    if (!items.length && empty) section.summary = `No open roles. The page shows “${empty}”`;
  }
  if (items.length) section.items = items;

  const quoted = typeof value.title === "string" && value.title ? `“${value.title}”` : "";
  const count = items.length
    ? `${items.length} ${key === "directorySection" ? "people" : key === "listingSection" ? "posts" : key === "gridSection" ? "practice areas" : "items"}`
    : "";
  section.summary ||= [quoted, count].filter(Boolean).join(" · ");
  return section;
}

/** Home: every section filled with what the live home page shows today. */
async function fillHome(page: SitePage) {
  const [home, allAreas] = await Promise.all([
    getPublic<PublicHome>("/pages/home"),
    getPublic<{ title: string }[]>("/practice-areas?pageSize=50"),
  ]);
  if (!home) return;
  const find = (title: string) => page.sections.find((s) => s.title === title);
  const quote = (text?: string | null) => (text ? `“${text}”` : "");
  const link = (cta: PublicLink) => (cta?.label ? `${cta.label} → ${cta.href ?? ""}` : "");
  const text = (section: Section, key: string, label: string, value: string | null | undefined, type: FieldType = "text") => {
    if (value != null) setField(section, key, label, type, value);
  };
  const picture = (section: Section, key: string, label: string, image: PublicPicture) => {
    if (!image) return;
    const field = setField(section, key, label, "image", `${image.url.split("/").pop()} · ${image.alt}`);
    field.src = image.url;
  };
  const heading = (section: Section, key: string, value?: PublicHeading) => {
    text(section, `${key}.eyebrow`, "Small heading", value?.eyebrow);
    text(section, `${key}.title`, "Title", value?.title);
  };

  const hero = find("Page header");
  if (hero && home.hero) {
    text(hero, "hero.title", "Headline", home.hero.title);
    text(hero, "hero.subtitle", "Intro", home.hero.subtitle, "long");
    // The pictures exactly as the live Home page shows them (src/app/(site)/page.tsx): the main picture, or the
    // site's default when the CMS has none, then a temporary replacement for the CMS's first picture, then the rest.
    const images = [
      home.hero.image?.url ? home.hero.image : FIGMA.heroHome,
      TEMPORARY_HOME_HERO_SECOND_SLIDE,
      ...(home.hero.images ?? []).slice(1),
    ].filter((image): image is NonNullable<PublicPicture> => !!image?.url);
    const pictures = setField(hero, "hero.images", "Pictures", "images", JSON.stringify(images.map((image) => image.url)));
    pictures.refs = Object.fromEntries(images.map((image) => [image.url, { name: image.alt, url: image.url }]));
    text(hero, "hero.primaryCta", "Main button", link(home.hero.primaryCta), "link");
    text(hero, "hero.secondaryCta", "Second button", link(home.hero.secondaryCta), "link");
    const carousel = home.hero.carousel ?? {};
    const yesNo = (on?: boolean) => (on === false ? "no" : "yes");
    text(hero, "hero.carousel.autoplay", "Change slides by itself", yesNo(carousel.autoplay), "toggle");
    text(hero, "hero.carousel.intervalSeconds", "Seconds on each slide", String(carousel.intervalSeconds ?? 6), "number");
    text(hero, "hero.carousel.pauseOnHover", "Pause while the mouse is on it", yesNo(carousel.pauseOnHover), "toggle");
    text(hero, "hero.carousel.showArrows", "Show the arrows", yesNo(carousel.showArrows), "toggle");
    text(hero, "hero.carousel.showDots", "Show the dots", yesNo(carousel.showDots), "toggle");
    hero.summary = quote(home.hero.title);
  }

  const intro = find("Intro");
  if (intro && home.aboutFirm) {
    text(intro, "aboutFirm.title", "Title", home.aboutFirm.title);
    text(intro, "aboutFirm.paragraphs", "Text", home.aboutFirm.paragraphs?.join("\n\n"), "long");
    text(intro, "aboutFirm.cta", "Button", link(home.aboutFirm.cta), "link");
    intro.summary = quote(home.aboutFirm.title);
  }

  const video = find("Video");
  if (video && home.videoShowcase) {
    const url = home.videoShowcase.videoUrl ?? "";
    text(video, "videoShowcase.videoUrl", "Video link", url);
    picture(video, "videoShowcase.poster", "Picture before it plays", home.videoShowcase.poster);
    text(video, "videoShowcase.caption", "Caption", home.videoShowcase.caption, "long");
    video.summary = url
      ? `Plays ${url}`
      : "No video link set, so the site plays its built-in default video";
  }

  const recognition = find("Recognition");
  if (recognition && home.recognitionSection) {
    heading(recognition, "recognitionSection", home.recognitionSection);
    picture(recognition, "recognitionSection.image", "Picture", home.recognitionSection.image);
    const badges = home.recognitionSection.badges ?? [];
    recognition.summary = `${quote(home.recognitionSection.title)} · ${badges.length} awards`;
    recognition.items = badges.map((badge) => ({ title: badge.title }));
  }

  const practice = find("Practice areas");
  if (practice && home.practiceAreas) {
    heading(practice, "practiceSection", home.practiceSection);
    const shown = home.practiceAreas.length;
    practice.summary = allAreas
      ? `Shows ${shown} of the firm's ${allAreas.length} practice areas, chosen in Practice Areas`
      : `Shows ${shown} practice areas, chosen in Practice Areas`;
    practice.items = home.practiceAreas.map((area) => ({ title: area.title }));
  }

  const people = find("Our people");
  if (people && home.leadership) {
    heading(people, "leadershipSection", home.leadershipSection);
    people.summary = `Shows ${home.leadership.length} people, chosen in Our People`;
    people.items = home.leadership.map((person) => ({
      title: person.displayName,
      text: person.roleLabel ?? "",
      image: person.photo?.url,
    }));
  }

  const why = find("Why choose us");
  if (why && home.whyChooseUs) {
    heading(why, "whyChooseUs", home.whyChooseUs);
    text(why, "whyChooseUs.text", "Text", home.whyChooseUs.text, "long");
    picture(why, "whyChooseUs.image", "Picture", home.whyChooseUs.image);
    const points = home.whyChooseUs.points ?? [];
    text(why, "whyChooseUs.points", "Reasons", points.map((point) => point.title).join("\n"), "list");
    why.summary = `${quote(home.whyChooseUs.title)} · ${points.length} reasons`;
  }

  const insights = find("Latest insights");
  if (insights && home.latestInsights) {
    heading(insights, "insightsSection", home.insightsSection);
    insights.summary = `The newest ${home.latestInsights.length} posts, from Insights & News`;
    insights.items = home.latestInsights.map((post) => ({ title: post.title, text: post.excerpt ?? "" }));
  }
}

// Admin page ids and the matching page on the live site.
const LIVE_PAGE_KEYS: Record<string, string> = {
  about: "about",
  "people-landing": "people",
  "practice-landing": "practice-areas",
  "careers-landing": "careers",
};

type PublicHero = {
  title?: string;
  subtitle?: string;
  images?: { url: string; alt: string }[];
};

/** Landing pages: the hero headline, intro and picture the live site shows today. */
async function fillHero(page: SitePage) {
  const key = LIVE_PAGE_KEYS[page.id];
  if (!key) return;

  const livePage = await getPublic<{ hero?: PublicHero }>(`/pages/${key}`);
  const hero = livePage?.hero;
  const section = page.sections.find((s) => s.title === "Hero");
  if (!hero || !section) return;

  if (hero.title) {
    setField(section, "headline", "Headline", "text", hero.title);
    section.summary = `“${hero.title}”`;
  }
  if (hero.subtitle) {
    setField(section, "intro", "Intro", "long", hero.subtitle);
  }
  const image = hero.images?.[0];
  if (image) {
    const name = image.url.split("/").pop() ?? "";
    const field = setField(
      section,
      "image",
      "Image",
      "image",
      `${name} · ${image.alt}`,
    );
    field.src = image.url;
  }
}

/** Updates a field on a section, adding it when the sample page doesn't have it yet. */
function setField(
  section: Section,
  key: string,
  label: string,
  type: SectionField["type"],
  value: string,
) {
  let field = section.fields.find((f) => f.key === key);
  if (!field) {
    field = { key, label, type, value };
    section.fields.push(field);
  }
  field.value = value;
  return field;
}

/** What a shared block shows, taken from the block itself (Library › Shared blocks). */
async function sharedBlockItems(slug: string): Promise<Item[] | null> {
  if (slug === "menu") {
    const menu = await getMenu();
    return menu.map((item) => ({
      title: item.label,
      // " · " because labels can hold commas ("Mission, Vision & Values").
      text: item.children.map((child) => child.label).join(" · "),
    }));
  }

  if (slug === "footer") {
    const offices = await getFooterOffices();
    return offices.map((office) => ({
      title: office.name,
      text: `${office.address}\n${office.phone}`,
    }));
  }

  if (slug === "faqs") {
    const faqs = await listFaqs();
    return faqs
      .filter((faq) => faq.live)
      .map((faq) => ({ title: faq.question, text: faq.answer }));
  }

  const block = await getSimpleBlock(slug);
  if (block) {
    return block.fields.map((field) => ({
      title: field.label,
      text: field.value,
    }));
  }

  // Blocks with their own screens (booking settings) keep the outline.
  return null;
}

/** What a section the site fills in by itself would show today. */
async function automaticItems(
  section: Section,
  page: SitePage,
): Promise<Item[] | null> {
  if (
    section.title === "Latest insights" ||
    section.title === "Related insights"
  ) {
    const posts = await getPublic<{ title: string; excerpt: string | null }[]>(
      "/insights?pageSize=3",
    );
    if (!posts) return null;
    return posts.map((post) => ({
      title: post.title,
      text: post.excerpt ?? "",
    }));
  }

  if (section.title === "People grid") {
    const people = await fetchPublicPeople();
    if (people.length === 0) return null;
    return people.map((person) => ({
      title: person.displayName,
      text: person.roleLabel ?? "",
      image: person.photo?.url,
    }));
  }

  if (section.title === "Areas grid") {
    const areas = await getPublic<{ title: string; summary: string | null }[]>(
      "/practice-areas?pageSize=50",
    );
    if (!areas) return null;
    return areas.map((area) => ({
      title: area.title,
      text: area.summary ?? "",
    }));
  }

  if (section.title === "Map") {
    const offices = await getFooterOffices();
    return offices.map((office) => ({
      title: office.name,
      text: office.address,
    }));
  }

  if (section.title === "Contents") {
    const headings = page.sections.filter(
      (other) => !other.shared && !other.automatic,
    );
    return headings.map((other) => ({ title: other.title }));
  }

  if (section.title === "Last updated") {
    const date = new Date(page.publishedAt).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    return [{ title: date, text: "Set when a version is published" }];
  }

  // "Recent insights" on a profile is filled with that person's own posts in fillPerson.
  return null;
}

async function fillPerson(page: SitePage) {
  const profile = await getPublic<PublicProfile>(`/people/${page.id}`);
  if (!profile) return;

  for (const section of page.sections) {
    for (const field of section.fields) {
      if (field.key === "name") {
        field.value = profile.displayName;
      }
      if (field.key === "role" && profile.roleLabel) {
        field.value = profile.roleLabel;
      }
      if (field.key === "bio" && profile.bio) {
        field.value = htmlToText(profile.bio);
      }
      if (field.key === "areas" && profile.practiceAreas.length > 0) {
        field.value = profile.practiceAreas
          .map((area) => area.title)
          .join(", ");
      }
      if (field.key === "email" && profile.email) {
        field.value = profile.email;
      }
      if (field.key === "linkedin" && profile.linkedinUrl) {
        field.value = profile.linkedinUrl;
      }
      if (field.key === "portrait" && profile.photo) {
        field.src = profile.photo.url;
        field.value = `${profile.photo.url.split("/").pop()} · ${profile.photo.alt}`;
      }
    }

    if (section.title === "Recent insights") {
      section.items = profile.recentPublications.map((post) => ({
        title: post.title,
        text: post.excerpt ?? "",
      }));
    }
  }
}

/** The API sends biographies as HTML; the editor field is plain text with blank lines between paragraphs. */
function htmlToText(html: string) {
  const withBreaks = html
    .replace(/<\/p>\s*/gi, "\n\n")
    .replace(/<\/h[1-6]>\s*/gi, "\n")
    .replace(/<\/?ul[^>]*>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/li>\s*/gi, "\n");
  const text = withBreaks.replace(/<[^>]+>/g, "");
  const decoded = text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "’")
    .replace(/&nbsp;/g, " ");
  return decoded.replace(/\n{3,}/g, "\n\n").trim();
}
