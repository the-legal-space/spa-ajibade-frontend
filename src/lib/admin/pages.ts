import { DEMO, daysAgo, demoId } from "@/lib/admin/demo";
import { PAGE_KEYS, getLivePage } from "@/lib/admin/pages-live";
import { createLiveContent, getLiveContent, isContentId, listLiveContent } from "@/lib/admin/content-live";
import { createLiveMorePage, getLiveMorePage, isMorePageId, listLiveCustomPages, listLiveLegalPages } from "@/lib/admin/more-pages-live";
import { demo } from "@/lib/admin/data";
import { fetchPublicPeople, fillFromPublicSite, groupForRole } from "@/lib/admin/demo-fill";

/**
 * Website pages for the part 1 editors: every page is a stack of sections, and every section is a set of
 * fields. Home, About Us, each practice area, each person, the legal pages and the "other pages" all use this
 * one shape, so one editor serves them all. Sample data in demo mode; NotConnectedError otherwise.
 */

export type FieldType = "text" | "long" | "image" | "link" | "list";
export type SectionField = { key: string; label: string; type: FieldType; value: string; hint?: string; max?: number; /** Image fields: the picture's address, for previews. */ src?: string };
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
  description: string;
  /** Extra columns for list screens. */
  meta?: Record<string, string>;
  /** Live mode: a saved draft exists that isn't published yet. */
  hasDraft?: boolean;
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

function slide(n: number, title: string, headline: string, para: string) {
  return {
    id: demoId(),
    title,
    state: "live" as SectionState,
    fields: [
      f("image", "Image", `home-slide-${n}.jpg · 2400 × 1350 · 610 KB`, "image", { src: n % 2 ? "/figma/hero-bg.jpg" : "/figma/home-hero-second-slide.jpg" }),
      f("alt", "Alt text", title),
      f("headline", "Headline", headline, "text", { max: 70, hint: "Keep the headline under 70 characters so it fits on two lines." }),
      f("paragraph", "Paragraph", para, "long"),
      f("button1", "First button", "Discuss a Mandate → /discuss/", "link"),
      f("button2", "Second button", "Our Practice Areas → /practice-areas/", "link"),
    ],
  };
}

function homePage(): SitePage {
  return {
    id: "home",
    kind: "page",
    title: "Home",
    path: "/",
    status: "live",
    publishedAt: daysAgo(2),
    publishedBy: "Ada",
    description: "S.P.A. Ajibade & Co. is a full-service Nigerian law firm with offices in Lagos, Abuja and Ibadan.",
    versions: [],
    sections: [
      header(),
      sec("Hero carousel", "3 slides · changes every 6 seconds", "carousel", [f("interval", "Change every", "6", "text"), f("arrows", "Show arrows", "no"), f("dots", "Show dots", "yes")], {
        slides: [
          slide(1, "Lady Justice statue", "Trusted Counsel For Nigeria's Most Complex Mandates.", "For over five decades, we have advised governments, financial institutions and multinational corporations."),
          slide(2, "Gavel", "Six Decades Of Practice Across Lagos, Abuja And Ibadan.", "A full-service firm with partners who stay with your matter from first call to final order."),
          slide(3, "Handshake", "Recognised By Chambers, Legal 500 And IFLR1000.", "Independent rankings, year after year, across disputes, tax, energy and corporate work."),
        ],
      }),
      sec("Intro", "“A Firm Built On Integrity, Proven In Outcomes.”", "split", [
        f("headline", "Headline", "A Firm Built On Integrity, Proven In Outcomes."),
        f("text", "Text", "Founded in 1965, S.P.A. Ajibade & Co. has grown into one of Nigeria's leading full-service law firms.", "long"),
        f("link", "Link", "About the firm → /about-us/", "link"),
      ]),
      sec("Practice areas", "Grid of 8 practice areas, chosen in Practice Areas", "grid", [f("headline", "Headline", "Our Practice Areas"), f("count", "How many", "8")]),
      sec("Stats", "4 numbers: years, lawyers, offices, rankings", "grid", [
        f("s1", "Number 1", "60+ · Years in practice"),
        f("s2", "Number 2", "70+ · Lawyers"),
        f("s3", "Number 3", "3 · Offices"),
        f("s4", "Number 4", "25+ · Rankings this year"),
      ]),
      sec("Our people", "6 people, chosen in Our People", "grid", [f("headline", "Headline", "The People Behind The Practice")]),
      sec("Latest insights", "The newest 3 posts, from Insights & News", "grid", [f("headline", "Headline", "Insights & News")], { automatic: true }),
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
    path: "/about-us/",
    status: "live",
    publishedAt: daysAgo(2),
    publishedBy: "Ada",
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
  return { id, kind, title, path, status: "live", publishedAt: daysAgo(9), publishedBy: "Ada", description, versions: [], sections: [header(), ...sections, footer()] };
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
      `/our-people/${id}/`,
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
  simplePage("discuss", "Discuss a Mandate", "/discuss/", [sec("Intro", "“Tell us about your matter”", "hero", [f("headline", "Headline", "Tell Us About Your Matter"), f("intro", "Intro", "Pick a lawyer and a time. We confirm by email.", "long")]), sec("Booking form", "From the Discuss a Mandate booking block", "list", [], { shared: "booking" })], "Book a meeting with a partner."),
  simplePage("unsubscribe", "Unsubscribe", "/unsubscribe/", [sec("Message", "What people see after unsubscribing", "text", [f("text", "Text", "You've been unsubscribed. You won't get any more emails from us.", "long")])], "Newsletter unsubscribe."),
  simplePage("not-found", "Page not found", "/404", [sec("Message", "“We couldn't find that page”", "text", [f("headline", "Headline", "We couldn't find that page"), f("text", "Text", "Try the menu, or search the site.", "long")])], "Shown for a broken link."),
  ...PRACTICE_AREAS.map(([id, t, c, n]) => practicePage(id, t, c, n)),
  ...PEOPLE.map(([id, n, g, t, a]) => personPage(id, n, g, t, a)),
  simplePage("practice-landing", "Practice Areas", "/practice-areas/", [sec("Hero", "“Our Practice Areas”", "hero", [f("headline", "Headline", "Our Practice Areas"), f("intro", "Intro", "Over twenty areas of law.", "long")]), sec("Areas grid", "9 areas, in this order", "grid", [], { automatic: true }), closing()], "All practice areas."),
  simplePage("people-landing", "Our People", "/our-people/", [sec("Hero", "“The People Behind The Practice”", "hero", [f("headline", "Headline", "The People Behind The Practice")]), sec("People grid", "Grouped: Management, Partners, Associates, Consultants", "grid", [], { automatic: true }), closing()], "Our lawyers."),
  simplePage("insights-landing", "Insights & News", "/insights/", [sec("Hero", "“Insights & News”", "hero", [f("headline", "Headline", "Insights & News")]), sec("Featured", "The newest post, large", "split", [], { automatic: true }), sec("All posts", "Filterable list", "grid", [], { automatic: true }), sec("Newsletter signup", "From the Newsletter signup block", "cta", [], { shared: "newsletter" })], "Insights, news and events."),
  simplePage("careers-landing", "Careers", "/careers/", [sec("Hero", "“Build Your Career With Us”", "hero", [f("headline", "Headline", "Build Your Career With Us"), f("intro", "Intro", "We hire graduates, NYSC members and experienced lawyers.", "long")]), sec("Openings", "Open roles, from Openings", "list", [], { automatic: true }), sec("Life at the firm", "Photos and quotes", "grid", [f("quotes", "Quotes", "“I learned more in a year than in law school.”", "list")])], "Careers at the firm."),
];
for (const p of PAGES) {
  p.versions = [
    { id: demoId(), at: p.publishedAt, by: p.publishedBy, note: "Current", sections: structuredClone(p.sections) },
    { id: demoId(), at: daysAgo(20), by: "Ada", note: "Earlier version", sections: structuredClone(p.sections).map((s) => ({ ...s, fields: s.fields.map((x) => ({ ...x, value: x.type === "long" ? `${x.value.split(".")[0]}.` : x.value })) })) },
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

    const existing = find(person.slug);
    if (existing) {
      existing.meta = { ...existing.meta, group, title: role, areas };
      return existing;
    }
    return personPage(person.slug, person.displayName, group, role, areas);
  });
  const siteSlugs = new Set(people.map((person) => person.slug));
  const addedHere = PAGES.filter((page) => page.kind === "person" && !siteSlugs.has(page.id));
  const otherPages = PAGES.filter((page) => page.kind !== "person");
  PAGES = [...otherPages, ...fromSite, ...addedHere];
}

export async function getPage(id: string): Promise<SitePage | null> {
  if (!DEMO && PAGE_KEYS[id]) {
    return getLivePage(id);
  }
  if (!DEMO && isContentId(id)) {
    return getLiveContent(id);
  }
  if (!DEMO && isMorePageId(id)) {
    return getLiveMorePage(id);
  }
  await loadPeopleFromPublicSite();
  // Fill the stored page itself (not a copy), so every later visit gets the same real content.
  const stored = find(id);
  if (stored && DEMO) {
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
  return demo("Pages", () => PAGES.filter((p) => p.kind === kind));
}
export const OTHER_PAGE_IDS = ["faq", "discuss", "unsubscribe", "not-found"];
export async function listOtherPages() {
  if (!DEMO) {
    // The FAQ page is one of the fixed pages; the rest are pages added in the admin.
    const [faq, custom] = await Promise.all([getLivePage("faq"), listLiveCustomPages()]);
    return [faq, ...custom];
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
  if (!DEMO && (kind === "person" || kind === "practice-area")) {
    return createLiveContent(kind, input);
  }
  if (!DEMO && (kind === "legal" || kind === "page")) {
    return createLiveMorePage(kind, input);
  }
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
    return p;
  });
}
export function archivePage(id: string) {
  return demo("Archiving", () => {
    PAGES = PAGES.filter((p) => p.id !== id);
  });
}

export const blankSection = (): Section => sec("New section", "Text", "text", [f("headline", "Headline", ""), f("text", "Text", "", "long")], { state: "draft" });
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
