import { DEMO, daysAgo, demoId } from "@/lib/admin/demo";
import { getLivePage } from "@/lib/admin/pages-live";
import { groupsOf, listLiveContent } from "@/lib/admin/content-live";
import { listLiveCustomPages, listLiveLegalPages } from "@/lib/admin/more-pages-live";
import { demo } from "@/lib/admin/data";
import type { FieldType, SectionField } from "@/lib/admin/fields";
import { fetchPublicArea, fetchPublicAreas, fetchPublicPeople, fillFromPublicSite, groupForRole } from "@/lib/admin/demo-fill";
import { livePosts } from "@/lib/admin/demo-live";

/**
 * Website pages for the part 1 editors: every page is a stack of sections, and every section is a set of
 * fields. Home, About Us, each practice area, each person, the legal pages and the "other pages" all use this
 * one shape, so one editor serves them all. Sample data in demo mode; NotConnectedError otherwise.
 */

export type { FieldType, SectionField };
export type SectionState = "live" | "draft" | "hidden";
export type Section = {
  id: string;
  title: string;
  summary: string;
  /** Wireframe used for the card preview and the live preview. */
  look: "header" | "hero" | "carousel" | "split" | "text" | "grid" | "quote" | "cta" | "profile" | "contacts" | "toc" | "list";
  state: SectionState;
  /** Shared blocks are edited in Library › Shared blocks, not here. */
  shared?: string;
  /** Kept in step by the site (e.g. "Last updated", table of contents). */
  automatic?: boolean;
  fields: SectionField[];
  /** Live mode: a section added from the library, and its type there. These can be removed for good. */
  library?: string;
  /** Slides, for a carousel. Each slide is its own set of fields. */
  slides?: { id: string; title: string; state: SectionState; fields: SectionField[] }[];
  updatedAt?: string;
  /** Content the site fills in by itself (recent insights, offices), shown read-only in previews. */
  items?: { title: string; text?: string; image?: string }[];
};
export type PageVersion = { id: string; at: string; by: string; note: string; sections: Section[]; /** API version number (live mode). */ number?: number };
export type PageKind = "page" | "practice-area" | "person" | "legal";
export type SitePage = {
  id: string;
  kind: PageKind;
  title: string;
  path: string;
  status: "live" | "draft" | "scheduled";
  publishedAt: string;
  publishedBy: string;
  scheduledFor?: string;
  sections: Section[];
  versions: PageVersion[];
  /** Live mode: the version history could not be loaded, so an empty list does not mean "never published". */
  versionsFailed?: boolean;
  description: string;
  /** Extra columns for list screens. */
  meta?: Record<string, string>;
  /** Live mode: a saved draft exists that isn't published yet. */
  hasDraft?: boolean;
  /** Live mode: the title, address and search texts, edited in Page settings. */
  settings?: SectionField[];
  /** Says more than the status does, such as "Left the firm". */
  badge?: string;
  /** Live mode: the API document the sections came from (kept for saving). */
  raw?: unknown;
  /** The sections are fixed by the API record (people, practice areas): no adding, moving or removing. */
  fixedLayout?: boolean;
};

const f = (key: string, label: string, value: string, type: FieldType = "text", extra: Partial<SectionField> = {}): SectionField => ({ key, label, type, value, ...extra });
const sec = (title: string, summary: string, look: Section["look"], fields: SectionField[], extra: Partial<Section> = {}): Section => ({
  id: demoId(),
  title,
  summary,
  look,
  state: "live",
  fields,
  updatedAt: daysAgo(2),
  ...extra,
});
const header = () => sec("Site header", "Logo, menu and the Discuss a Mandate button", "header", [], { shared: "menu" });
const closing = () => sec("Closing banner", "“Start With A Conversation, Not A Form.”", "cta", [], { shared: "closing-banner" });
const footer = () => sec("Footer", "Quick Links, practice areas, offices, legal links", "list", [], { shared: "footer" });

function homePage(): SitePage {
  return {
    id: "home",
    kind: "page",
    title: "Home",
    path: "/",
    status: "live",
    publishedAt: daysAgo(2),
    publishedBy: "BDM",
    description: "S.P.A. Ajibade & Co. is a full-service Nigerian law firm with offices in Lagos, Abuja and Ibadan.",
    versions: [],
    sections: [
      header(),
      // Same sections, order and field names as the live Home page (layout from /pages/home). The demo fill
      // replaces these values with what the live site shows when the API can be reached.
      sec("Page header", "“Counsel To The Institutions Building Nigeria's Economy.”", "hero", [
        f("hero.title", "Headline", "Counsel To The Institutions Building Nigeria's Economy."),
        f("hero.subtitle", "Intro", "For over five decades, we have advised governments, financial institutions and multinational corporations.", "long"),
        f("hero.images", "Pictures", "[]", "images"),
        f("hero.primaryCta", "Main button", "Discuss a Mandate → action:mandate", "link"),
        f("hero.secondaryCta", "Second button", "Explore Our Practice Areas → /practice-areas", "link"),
        f("hero.carousel.autoplay", "Change slides by itself", "yes", "toggle"),
        f("hero.carousel.intervalSeconds", "Seconds on each slide", "6", "number"),
        f("hero.carousel.pauseOnHover", "Pause while the mouse is on it", "yes", "toggle"),
        f("hero.carousel.showArrows", "Show the arrows", "yes", "toggle"),
        f("hero.carousel.showDots", "Show the dots", "yes", "toggle"),
      ], { slides: [] }),
      sec("Intro", "“A Firm Built On Integrity, Proven In Outcomes.”", "text", [
        f("aboutFirm.title", "Title", "A Firm Built On Integrity, Proven In Outcomes."),
        f("aboutFirm.paragraphs", "Text", "S. P. A. Ajibade & Co was founded in 1967.", "long"),
        f("aboutFirm.cta", "Button", "Learn more about our history → /about", "link"),
      ]),
      sec("Video", "No video link set", "split", [
        f("videoShowcase.videoUrl", "Video link", ""),
        f("videoShowcase.poster", "Picture before it plays", "", "image"),
        f("videoShowcase.caption", "Caption", "Relive our 18th Annual Business Luncheon with us.", "long"),
      ]),
      sec("Recognition", "“Ranked Among Nigeria's Top Firms By Key Global Legal Institutions.”", "split", [
        f("recognitionSection.eyebrow", "Small heading", "Recognition"),
        f("recognitionSection.title", "Title", "Ranked Among Nigeria's Top Firms By Key Global Legal Institutions."),
        f("recognitionSection.image", "Picture", "", "image"),
      ]),
      sec("Practice areas", "Practice areas chosen in Practice Areas", "grid", [
        f("practiceSection.eyebrow", "Small heading", "Services"),
        f("practiceSection.title", "Title", "Focused Practice Areas."),
      ]),
      sec("Our people", "People chosen in Our People", "grid", [
        f("leadershipSection.eyebrow", "Small heading", "Our People"),
        f("leadershipSection.title", "Title", "Behind Every Victory Is A Leadership You Can Trust"),
      ]),
      sec("Why choose us", "“Scale Hasn't Changed How We Treat A Matter.”", "split", [
        f("whyChooseUs.eyebrow", "Small heading", "Why Clients Choose SPA Ajibade"),
        f("whyChooseUs.title", "Title", "Scale Hasn't Changed How We Treat A Matter."),
        f("whyChooseUs.text", "Text", "Across every office and every practice area, the standard stays the same.", "long"),
        f("whyChooseUs.image", "Picture", "", "image"),
        f("whyChooseUs.points", "Reasons", "Proven Track Record\nTrial-Tested Attorneys\nClient-Centered Focus\nConfidential Handling", "list"),
      ]),
      sec("Latest insights", "The newest posts, from Insights & News", "grid", [
        f("insightsSection.eyebrow", "Small heading", "Insights and News"),
        f("insightsSection.title", "Title", "Recent Publications"),
      ]),
      sec("FAQs", "6 questions from the FAQs block", "list", [], { shared: "faqs" }),
      closing(),
      footer(),
    ],
  };
}

function aboutPage(): SitePage {
  return {
    id: "about",
    kind: "page",
    title: "About Us",
    path: "/about/",
    status: "live",
    publishedAt: daysAgo(2),
    publishedBy: "BDM",
    description: "Six decades of legal practice in Nigeria: who we are, our story, our values and recognition.",
    versions: [],
    sections: [
      header(),
      sec("Hero", "“Who We Are”", "hero", [f("label", "Small label", "About Us"), f("headline", "Headline", "Who We Are"), f("intro", "Intro", "Three generations of practice across Lagos, Abuja and Ibadan.", "long")]),
      sec("Our Story", "Founder quote, story and the firm profile PDF", "quote", [
        f("quote", "Founder quote", "The law is a calling to serve, not merely a trade.", "long"),
        f("story", "Story", "Chief S.P.A. Ajibade, SAN founded the firm in 1965…", "long"),
        f("photo", "Photo", "our-story.jpg · 1600 × 1200", "image", { src: "/figma/contact-callout.jpg" }),
        f("pdf", "Firm profile", "firm-profile-2026.pdf · 2.4 MB", "link"),
      ]),
      sec("Mission, Vision & Values", "3 cards and 5 values", "grid", [f("mission", "Mission", "To deliver excellent legal services…", "long"), f("vision", "Vision", "To be the firm of first choice…", "long"), f("values", "Values", "Integrity\nExcellence\nTeamwork\nInnovation\nService", "list")]),
      sec("Recognition", "Rankings and badges, newest first", "grid", [f("rankings", "Rankings", "Chambers Global 2026 · Band 2 Dispute Resolution\nLegal 500 EMEA 2026 · Tier 1 Tax\nIFLR1000 2026 · Notable firm", "list")]),
      closing(),
      footer(),
    ],
  };
}

function simplePage(id: string, title: string, path: string, sections: Section[], description: string, kind: PageKind = "page"): SitePage {
  return { id, kind, title, path, status: "live", publishedAt: daysAgo(9), publishedBy: "BDM", description, versions: [], sections: [header(), ...sections, footer()] };
}

const PRACTICE_AREAS: [string, string, string, number][] = [
  ["company-secretarial", "Company Secretarial", "[Name], Partner", 14],
  ["corporate-finance", "Corporate Finance and Capital Markets", "[Name], Partner +1", 27],
  ["data-protection", "Data Protection and Privacy", "[Name], Partner", 31],
  ["dispute-resolution", "Dispute Resolution and Arbitration", "Dr. Kolawole Mayomi +1", 48],
  ["energy", "Energy and Natural Resources", "[Name], Partner +1", 19],
  ["intellectual-property", "Intellectual Property", "Dr. John Onyido +1", 17],
  ["real-estate", "Real Estate and Succession", "[Name], Partner", 16],
  ["tax", "Tax", "Dr. John Onyido", 25],
  ["telecoms", "Telecommunications Regulatory", "Dr. John Onyido", 12],
];
const SAMPLE_AREA_IDS = new Set(PRACTICE_AREAS.map(([id]) => id));
function practicePage(id: string, title: string, contacts: string, posts: number): SitePage {
  return simplePage(
    id,
    title,
    `/practice-areas/${id}/`,
    [
      sec("Hero", title, "hero", [f("headline", "Headline", title), f("intro", "Intro", `Our ${title} team advises clients across Nigeria and beyond.`, "long"), f("image", "Image", `${id}.jpg · 2400 × 1200`, "image", { src: "/figma/hero-bg.jpg" })]),
      sec("Overview", "What the team does", "text", [f("text", "Text", "[Overview of the practice.]", "long")]),
      sec("Services", "List of services", "list", [f("services", "Services", "Advisory\nTransactions\nDisputes\nRegulatory", "list")]),
      sec("Key contacts", contacts, "contacts", [f("contacts", "Key contacts", contacts, "list")]),
      sec("Related insights", `${posts} tagged posts`, "grid", [], { automatic: true }),
      closing(),
    ],
    `${title} at S.P.A. Ajibade & Co.`,
    "practice-area",
  );
}

export type PersonGroup = "Management" | "Partners" | "Associates" | "Consultants";
const PEOPLE: [string, string, PersonGroup, string, string][] = [
  ["babatunde-ajibade", "Dr. Babatunde Ajibade, SAN, FCIArb", "Management", "Managing Partner", "Dispute Resolution"],
  ["olubanke-afolabi-johnson", "Olubanke Afolabi-Johnson", "Management", "Chief Operating Officer", "—"],
  ["john-onyido", "Dr. John Onyido", "Partners", "Partner", "Intellectual Property, Tax"],
  ["kolawole-mayomi", "Dr. Kolawole Mayomi, FCIArb", "Partners", "Partner", "Dispute Resolution"],
  ["clement-afolabi", "Clement Afolabi", "Associates", "Senior Associate", "Corporate"],
  ["attah-akejelu", "Attah Akejelu", "Associates", "Associate", "Energy"],
  ["albright-ehimze", "Albright Ehimze", "Associates", "Trainee Associate", "Real Estate"],
  ["faruq-anifowose", "Faruq Anifowose", "Associates", "Associate", "Tax"],
  ["andrea-ajibade", "Dr. Andrea Ajibade", "Consultants", "Consultant", "—"],
];
/** Portraits the site already has, for the demo previews. */
const PORTRAITS = new Set(["babatunde-ajibade", "emmanuel-bassey", "john-onyido", "kolawole-mayomi", "mindy-okibe"]);
function personPage(id: string, name: string, group: PersonGroup, title: string, areas: string): SitePage {
  return {
    ...simplePage(
      id,
      name,
      `/people/${id}/`,
      [
        sec("Header", "Role label, name with post-nominals and portrait", "profile", [f("role", "Role label", title), f("name", "Name with post-nominals", name), f("group", "Group", group), f("portrait", "Portrait", PORTRAITS.has(id) ? `portrait-${id}.jpg · 1200 × 1500` : "", "image", { hint: "Portraits use the firm's backdrop, shoulders up, 4:5.", src: PORTRAITS.has(id) ? `/figma/people/${id}.jpg` : undefined }), f("home", "Show in Our People on Home", "no")]),
        sec("Practice and contact", "Practice areas, email and LinkedIn", "contacts", [f("areas", "Practice areas", areas), f("email", "Email", `${id.split("-")[0]}@spaajibade.com`), f("linkedin", "LinkedIn", "")]),
        sec("Biography", "Paragraphs and lists", "text", [f("bio", "Biography", `[Biography of ${name}.]`, "long")]),
        sec("Recent insights", "Posts they wrote", "grid", [], { automatic: true }),
      ],
      `${name}, ${title} at S.P.A. Ajibade & Co.`,
      "person",
    ),
    meta: { group, title, areas },
  };
}

function legalPage(id: string, title: string, path: string): SitePage {
  const paras = id === "terms" ? ["Acceptance", "Use of the site", "Intellectual property", "No legal advice", "Liability", "Governing law"] : ["Information we collect", "Consent", "How we use it", "Sharing", "Your rights", "Retention", "Contact"];
  return simplePage(
    id,
    title,
    path,
    [
      sec("Header", "Title and intro", "hero", [f("headline", "Title", title), f("intro", "Intro", `This ${title} explains…`, "long")]),
      sec("Contents", "Built from the sections · 15 entries", "toc", [], { automatic: true }),
      sec("Last updated", "5 November 2025 · set when a version is published", "text", [], { automatic: true }),
      ...paras.map((p) => sec(p, "Paragraphs", "text", [f("text", "Text", `[${p}.]`, "long")])),
    ],
    `${title} for spaajibade.com.`,
    "legal",
  );
}

let PAGES: SitePage[] = [
  homePage(),
  aboutPage(),
  simplePage("responsible-business", "Responsible Business", "/responsible-business/", [
    sec("Hero", "“Law In Service Of Society”", "hero", [f("headline", "Headline", "Law In Service Of Society"), f("intro", "Intro", "Pro bono, mentoring and community work.", "long")]),
    sec("Pro bono", "Highlights and numbers", "split", [f("text", "Text", "[Pro bono highlights.]", "long")]),
    sec("Community", "Photo gallery and stories", "grid", [f("stories", "Stories", "Lagos food bank outreach\nLaw school mentoring", "list")]),
    closing(),
  ], "How the firm gives back."),
  simplePage("offices", "Our Offices", "/our-offices/", [
    sec("Hero", "“Three Offices, One Firm”", "hero", [f("headline", "Headline", "Three Offices, One Firm")]),
    sec("Offices", "From Footer and offices · 3 offices", "contacts", [], { shared: "footer" }),
    sec("Map", "Map with a pin for each office", "split", [], { automatic: true }),
  ], "Lagos, Abuja and Ibadan offices."),
  legalPage("terms", "Terms of Use", "/terms/"),
  legalPage("privacy", "Privacy Policy", "/privacy/"),
  simplePage("faq", "FAQs", "/faq/", [sec("Hero", "“Frequently Asked Questions”", "hero", [f("headline", "Headline", "Frequently Asked Questions")]), sec("FAQs", "All 24 FAQs, grouped", "list", [], { shared: "faqs" })], "Answers to common questions."),
  simplePage("discuss", "Discuss a Mandate", "/discuss/", [sec("Intro", "“Tell us about your matter”", "hero", [f("headline", "Headline", "Tell Us About Your Matter"), f("intro", "Intro", "Pick a lawyer and a time. We confirm by email.", "long")]), sec("Booking form", "The form people fill in", "list", [], { automatic: true })], "Book a meeting with a partner."),
  simplePage("unsubscribe", "Unsubscribe", "/unsubscribe/", [sec("Message", "What people see after unsubscribing", "text", [f("text", "Text", "You've been unsubscribed. You won't get any more emails from us.", "long")])], "Newsletter unsubscribe."),
  simplePage("not-found", "Page not found", "/404", [sec("Message", "“We couldn't find that page”", "text", [f("headline", "Headline", "We couldn't find that page"), f("text", "Text", "Try the menu, or search the site.", "long")])], "Shown for a broken link."),
  ...PRACTICE_AREAS.map(([id, t, c, n]) => practicePage(id, t, c, n)),
  ...PEOPLE.map(([id, n, g, t, a]) => personPage(id, n, g, t, a)),
  simplePage("practice-landing", "Practice Areas", "/practice-areas/", [sec("Hero", "“Our Practice Areas”", "hero", [f("headline", "Headline", "Our Practice Areas"), f("intro", "Intro", "Over twenty areas of law.", "long")]), sec("Areas grid", "9 areas, in this order", "grid", [], { automatic: true }), closing()], "All practice areas."),
  simplePage("people-landing", "Our People", "/people/", [sec("Hero", "“The People Behind The Practice”", "hero", [f("headline", "Headline", "The People Behind The Practice")]), sec("People grid", "Grouped: Management, Partners, Associates, Consultants", "grid", [], { automatic: true }), closing()], "Our lawyers."),
  simplePage("insights-landing", "Insights & News", "/insights/", [sec("Hero", "“Insights & News”", "hero", [f("headline", "Headline", "Insights & News")]), sec("Featured", "The newest post, large", "split", [], { automatic: true }), sec("All posts", "Filterable list", "grid", [], { automatic: true }), sec("Newsletter signup", "From the Newsletter signup block", "cta", [], { shared: "newsletter" })], "Insights, news and events."),
  simplePage("careers-landing", "Careers", "/careers/", [sec("Hero", "“Build Your Career With Us”", "hero", [f("headline", "Headline", "Build Your Career With Us"), f("intro", "Intro", "We hire graduates, NYSC members and experienced lawyers.", "long")]), sec("Openings", "Open roles, from Openings", "list", [], { automatic: true }), sec("Life at the firm", "Photos and quotes", "grid", [f("quotes", "Quotes", "“I learned more in a year than in law school.”", "list")])], "Careers at the firm."),
];
for (const p of PAGES) {
  p.versions = [
    { id: demoId(), at: p.publishedAt, by: p.publishedBy, note: "Current", sections: structuredClone(p.sections) },
    { id: demoId(), at: daysAgo(20), by: "BDM", note: "Earlier version", sections: structuredClone(p.sections).map((s) => ({ ...s, fields: s.fields.map((x) => ({ ...x, value: x.type === "long" ? `${x.value.split(".")[0]}.` : x.value })) })) },
  ];
}

const find = (id: string) => PAGES.find((p) => p.id === id) ?? null;

// Demo mode: swap the sample people for everyone on the live site, once, keeping the site's order.
// Started once; callers arriving while it runs wait for the same load.
let peopleLoad: Promise<void> | null = null;
function loadPeopleFromPublicSite() {
  if (!DEMO) return Promise.resolve();
  if (!peopleLoad) peopleLoad = loadPeople();
  return peopleLoad;
}
async function loadPeople() {
  const people = await fetchPublicPeople();
  if (people.length === 0) return;

  const fromSite = people.map((person) => {
    const role = person.roleLabel ?? "Associate";
    const group = groupForRole(role);
    const areas = person.practiceAreas.map((area) => area.title).join(", ") || "—";

    // The same tabs as the website: the Managing Partner and the Partners are under Management too.
    const inGroups = groupsOf(String((person as { role?: string }).role ?? ""));
    const groups = (inGroups.length ? inGroups : [group]).join(", ");
    const existing = find(person.slug);
    if (existing) {
      existing.meta = { ...existing.meta, group, groups, title: role, areas };
      return existing;
    }
    const page = personPage(person.slug, person.displayName, group, role, areas);
    page.meta = { ...page.meta, groups };
    return page;
  });
  const siteSlugs = new Set(people.map((person) => person.slug));
  const addedHere = PAGES.filter((page) => page.kind === "person" && !siteSlugs.has(page.id));
  const otherPages = PAGES.filter((page) => page.kind !== "person");
  PAGES = [...otherPages, ...fromSite, ...addedHere];
}

// Demo mode: swap the sample practice areas for the live site's, once, with their contacts and post counts.
let areasLoad: Promise<void> | null = null;
function loadAreasFromPublicSite() {
  if (!DEMO) return Promise.resolve();
  areasLoad ??= loadAreas();
  return areasLoad;
}
async function loadAreas() {
  const [areas, posts] = await Promise.all([fetchPublicAreas(), livePosts()]);
  if (areas.length === 0) return;
  const counts = new Map<string, number>();
  for (const post of posts ?? []) {
    for (const area of post.practiceAreas ?? []) counts.set(area.id, (counts.get(area.id) ?? 0) + 1);
  }
  const fromSite = await Promise.all(
    areas.map(async (area) => {
      const detail = await fetchPublicArea(area.slug);
      const people = [detail?.lead, ...(detail?.keyContacts ?? [])].filter((p): p is { displayName: string } => !!p);
      const contacts = people.map((p) => p.displayName).join(", ");
      const page = find(area.slug) ?? practicePage(area.slug, area.title, contacts || "—", counts.get(area.id) ?? 0);
      page.meta = { ...page.meta, contacts, posts: posts ? String(counts.get(area.id) ?? 0) : "" };
      return page;
    }),
  );
  const siteSlugs = new Set(areas.map((area) => area.slug));
  const addedHere = PAGES.filter((page) => page.kind === "practice-area" && !siteSlugs.has(page.id) && !SAMPLE_AREA_IDS.has(page.id));
  PAGES = [...PAGES.filter((page) => page.kind !== "practice-area"), ...fromSite, ...addedHere];
}

export async function getPage(id: string): Promise<SitePage | null> {
  if (!DEMO) {
    return getLivePage(id);
  }
  await Promise.all([loadPeopleFromPublicSite(), loadAreasFromPublicSite()]);
  // Fill the stored page itself (not a copy), so every later visit gets the same real content.
  const stored = find(id);
  if (stored) {
    await fillFromPublicSite(stored);
  }
  return demo("This page", () => find(id));
}
export async function listPages(kind: PageKind) {
  if (!DEMO && (kind === "person" || kind === "practice-area")) {
    return listLiveContent(kind);
  }
  if (!DEMO && kind === "legal") {
    return listLiveLegalPages();
  }
  if (kind === "person") {
    await loadPeopleFromPublicSite();
  }
  if (kind === "practice-area") {
    await loadAreasFromPublicSite();
  }
  if (kind === "legal") {
    await Promise.all(PAGES.filter((p) => p.kind === "legal").map((p) => fillFromPublicSite(p)));
  }
  return demo("Pages", () => PAGES.filter((p) => p.kind === kind));
}
export const OTHER_PAGE_IDS = ["faq", "discuss", "unsubscribe", "not-found"];
export async function listOtherPages() {
  if (!DEMO) {
    // FAQs and Recognition are fixed pages; the rest are pages added in the admin.
    const [faq, recognition, custom] = await Promise.all([getLivePage("faq"), getLivePage("recognition"), listLiveCustomPages()]);
    return [faq, recognition, ...custom];
  }
  return demo("Pages", () => PAGES.filter((p) => OTHER_PAGE_IDS.includes(p.id)));
}

/** Publish or schedule a whole page (its current sections). Adds a version. */
export function publishPage(id: string, sections: Section[], opts: { by: string; note: string; at?: string }) {
  return demo("Publishing", () => {
    const p = find(id);
    if (!p) throw new Error("That page no longer exists.");
    p.sections = sections;
    if (opts.at) {
      p.status = "scheduled";
      p.scheduledFor = opts.at;
    } else {
      p.status = "live";
      p.publishedAt = new Date().toISOString();
      p.publishedBy = opts.by;
      p.scheduledFor = undefined;
      p.versions = [{ id: demoId(), at: p.publishedAt, by: opts.by, note: opts.note, sections: structuredClone(sections) }, ...p.versions];
    }
    return p;
  });
}
export function savePageSettings(id: string, patch: Pick<SitePage, "title" | "path" | "description">) {
  return demo("Page settings", () => {
    const p = find(id);
    if (!p) throw new Error("That page no longer exists.");
    Object.assign(p, patch);
    return p;
  });
}
export function createPage(kind: PageKind, input: { title: string; slug: string; meta?: Record<string, string> }) {
  return demo("Creating pages", () => {
    if (PAGES.some((p) => p.id === input.slug)) throw new Error(`There is already a page at that address.`);
    const base =
      kind === "practice-area"
        ? practicePage(input.slug, input.title, input.meta?.contacts ?? "", 0)
        : kind === "person"
          ? personPage(input.slug, input.title, (input.meta?.group as PersonGroup) ?? "Associates", input.meta?.title ?? "Associate", input.meta?.areas ?? "")
          : kind === "legal"
            ? legalPage(input.slug, input.title, `/${input.slug}/`)
            : simplePage(input.slug, input.title, `/${input.slug}/`, [sec("Hero", input.title, "hero", [f("headline", "Headline", input.title)])], "");
    const p: SitePage = { ...base, status: "draft", publishedBy: "you", publishedAt: new Date().toISOString(), meta: { ...base.meta, ...input.meta }, versions: [] };
    PAGES = [...PAGES, p];
    if (kind === "page") ADDED.add(p.id);
    return p;
  });
}
/** Pages made with New page (demo mode), so Other pages can list them. */
const ADDED = new Set<string>();

/** Pages the firm added itself (events, campaigns), as opposed to the site's built-in pages. */
export async function listAddedPages() {
  if (!DEMO) return listLiveCustomPages();
  return demo("Pages", () => PAGES.filter((p) => ADDED.has(p.id)));
}
export function archivePage(id: string) {
  return demo("Archiving", () => {
    PAGES = PAGES.filter((p) => p.id !== id);
  });
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
