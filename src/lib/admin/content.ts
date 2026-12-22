import { DEMO, daysAgo, demoId } from "@/lib/admin/demo";
import {
  LAWYERS,
  OFFICES,
  demo,
  listBookings,
  listMessages,
  type Office,
} from "@/lib/admin/data";
import {
  PLACES,
  deleteLiveFaq,
  getLiveAnnouncement,
  getLiveContactDirectory,
  getLiveFooterOffices,
  getLiveMenu,
  getLiveSimpleBlock,
  getLiveSystemPages,
  listLiveFaqs,
  saveLiveAnnouncement,
  saveLiveContactDirectory,
  saveLiveFaq,
  saveLiveFooterOffices,
  saveLiveMenu,
  saveLiveSimpleBlock,
  saveLiveSystemPages,
  type ContactEntry,
} from "@/lib/admin/blocks-live";
import type { SystemPages } from "@/lib/api/schemas";
export type { SystemPages };
import {
  addLiveRedirect,
  deleteLiveRedirect,
  eraseLivePersonData,
  exportLiveContent,
  exportLivePersonData,
  findLivePersonData,
  getLiveGeneral,
  getLiveNotifications,
  getLivePrivacy,
  listLiveIntegrations,
  listLivePrivacyRequests,
  listLiveRedirects,
  listLiveTrash,
  previewLiveRestore,
  restoreLiveTrash,
  saveLiveGeneral,
  saveLiveNotifications,
  saveLiveRetention,
  searchLive,
} from "@/lib/admin/settings-live";
import {
  addLiveTimeOff,
  getLiveBookingSettings,
  listLivePeopleToAdd,
  saveLiveBookable,
  saveLiveEmail,
  saveLiveReminders,
  saveLiveRules,
} from "@/lib/admin/booking-live";
import { listPeople } from "@/lib/admin/directory";
import { liveFaqs, liveOffices, liveSite } from "@/lib/admin/demo-live";

/**
 * Sample data for AI chats, shared blocks, site settings and global search, shaped after part 2 of the admin
 * design. Same rule as data.ts: demo mode serves this, otherwise NotConnectedError until the API is wired.
 */

// --- AI chats (SPAACO AI, "Chat with us") ------------------------------------------------------------------

export type ChatTurn = {
  from: "visitor" | "ai";
  text: string;
  unanswered?: boolean;
  source?: string;
};
export type Chat = {
  id: string;
  firstQuestion: string;
  startedOn: string;
  at: string;
  result: "answered" | "unanswered";
  handedOver: boolean;
  reviewed: boolean;
  visitor: string;
  turns: ChatTurn[];
};

const CHATS: Chat[] = [
  {
    id: "c1",
    firstQuestion: "How much do you charge for a tax consultation?",
    startedOn: "/practice-areas/tax/",
    at: daysAgo(0, 10, 31),
    result: "unanswered",
    handedOver: true,
    reviewed: false,
    visitor: "Lagos · desktop",
    turns: [
      {
        from: "visitor",
        text: "Hello, how much do you charge for a tax consultation?",
      },
      {
        from: "ai",
        text: "I can't answer that from our FAQs. Fees depend on the matter, so the quickest way is to book a short call with our tax team.",
        unanswered: true,
      },
      { from: "visitor", text: "Is the first meeting free?" },
      {
        from: "ai",
        text: "I'm not sure. A member of the team can tell you when you book.",
        unanswered: true,
      },
      { from: "visitor", text: "Ok. Which partner handles VAT?" },
      {
        from: "ai",
        text: "Dr. John Onyido leads our Tax practice. You can book him through Discuss a Mandate.",
        source: "From the Tax practice area page",
      },
    ],
  },
  {
    id: "c2",
    firstQuestion: "Where is your Abuja office?",
    startedOn: "/our-people/",
    at: daysAgo(0, 9, 2),
    result: "answered",
    handedOver: false,
    reviewed: false,
    visitor: "Abuja · phone",
    turns: [
      { from: "visitor", text: "Where is your Abuja office?" },
      {
        from: "ai",
        text: "Our Abuja office is on the 2nd Floor, Left Wing, Commercial Plaza, Gudu.",
        source: "From Our Offices",
      },
      { from: "visitor", text: "What are the opening hours?" },
      {
        from: "ai",
        text: "Monday to Friday, 8:30 to 17:30.",
        source: "From Our Offices",
      },
    ],
  },
  {
    id: "c3",
    firstQuestion: "Do you handle divorce cases?",
    startedOn: "/practice-areas/",
    at: daysAgo(1, 15, 12),
    result: "answered",
    handedOver: false,
    reviewed: true,
    visitor: "Lagos · phone",
    turns: [
      { from: "visitor", text: "Do you handle divorce cases?" },
      {
        from: "ai",
        text: "Yes. Our Family and Matrimonial Causes team advises on divorce, custody and settlements.",
        source: "From the Practice Areas page",
      },
    ],
  },
  {
    id: "c4",
    firstQuestion: "Can I book a meeting on a Saturday?",
    startedOn: "/discuss-a-mandate/",
    at: daysAgo(1, 11, 40),
    result: "unanswered",
    handedOver: true,
    reviewed: false,
    visitor: "Ibadan · desktop",
    turns: [
      { from: "visitor", text: "Can I book a meeting on a Saturday?" },
      {
        from: "ai",
        text: "I can't answer that from our FAQs. You can see the times on offer when you book.",
        unanswered: true,
      },
    ],
  },
  {
    id: "c5",
    firstQuestion: "What is the NDPC registration deadline?",
    startedOn: "/insights/explainer/",
    at: daysAgo(12, 14, 5),
    result: "answered",
    handedOver: false,
    reviewed: true,
    visitor: "Lagos · desktop",
    turns: [
      { from: "visitor", text: "What is the NDPC registration deadline?" },
      {
        from: "ai",
        text: "Our explainer covers the registration rules and deadlines for data controllers.",
        source: "From Insights & News",
      },
    ],
  },
];

export type Unanswered = {
  id: string;
  topic: string;
  example: string;
  similar: number;
  asked: number;
  lastAsked: string;
};
let UNANSWERED: Unanswered[] = [
  {
    id: "u1",
    topic: "Fees for a first consultation",
    example: "How much do you charge for a tax consultation?",
    similar: 5,
    asked: 6,
    lastAsked: daysAgo(0, 10, 31),
  },
  {
    id: "u2",
    topic: "Meetings at the weekend",
    example: "Can I book a meeting on a Saturday?",
    similar: 2,
    asked: 3,
    lastAsked: daysAgo(1, 11, 40),
  },
  {
    id: "u3",
    topic: "Legal aid or free cases",
    example: "Do you take legal aid cases?",
    similar: 1,
    asked: 2,
    lastAsked: daysAgo(14, 12),
  },
  {
    id: "u4",
    topic: "Same-day notarisation",
    example: "Can you notarise a document today?",
    similar: 0,
    asked: 1,
    lastAsked: daysAgo(15, 16),
  },
];

export const listChats = () =>
  demo("AI chats", () => ({ chats: CHATS, unanswered: UNANSWERED }));
export const getChat = (id: string) =>
  demo("This chat", () => CHATS.find((c) => c.id === id) ?? null);
export const markChatReviewed = (id: string) =>
  demo("Marking chats", () => {
    const c = CHATS.find((x) => x.id === id);
    if (c) c.reviewed = true;
    return c ?? null;
  });
export const dismissUnanswered = (id: string) =>
  demo("The unanswered queue", () => {
    UNANSWERED = UNANSWERED.filter((u) => u.id !== id);
    return UNANSWERED;
  });

// --- FAQs (a shared block; SPAACO AI answers from these) ---------------------------------------------------

export const FAQ_PLACES = [
  "Home",
  "About Us",
  "Practice area pages",
  "Our People",
  "Insights & News",
  "Discuss a Mandate",
  "Careers",
  "Our Offices",
  "FAQs",
  "Privacy",
] as const;
export type FaqPlace = (typeof FAQ_PLACES)[number];
export type Faq = {
  id: string;
  question: string;
  answer: string;
  shownOn: FaqPlace[];
  live: boolean;
};

let FAQS: Faq[] = [
  {
    id: "f1",
    question: "How do I book a consultation?",
    answer:
      "Use Discuss a Mandate on any page. Pick a lawyer and a time, and we confirm by email.",
    shownOn: ["Home", "Discuss a Mandate"],
    live: true,
  },
  {
    id: "f2",
    question: "Which practice areas do you cover?",
    answer:
      "Over twenty, from Banking and Finance to Tax and Dispute Resolution. See Practice Areas.",
    shownOn: ["Home", "Practice area pages"],
    live: true,
  },
  {
    id: "f3",
    question: "Where are your offices?",
    answer: "Lagos, Abuja and Ibadan. Addresses are on Our Offices.",
    shownOn: ["Home", "Our Offices"],
    live: true,
  },
  {
    id: "f4",
    question: "Do you work with clients outside Nigeria?",
    answer:
      "Yes. We act for foreign investors and companies doing business in Nigeria.",
    shownOn: ["Home"],
    live: true,
  },
  {
    id: "f5",
    question: "How do you protect my information?",
    answer:
      "We follow the Nigeria Data Protection Act 2023. Our Privacy Policy explains how.",
    shownOn: ["Discuss a Mandate", "Privacy"],
    live: true,
  },
];

export const listFaqs = () =>
  DEMO ? demoLive("FAQs", () => FAQS) : listLiveFaqs();
export function saveFaq(
  input: Omit<Faq, "id" | "live"> & { id?: string },
  opts?: { answersUnanswered?: string },
) {
  if (!DEMO) return saveLiveFaq(input);
  return demo("Saving FAQs", () => {
    const existing = input.id ? FAQS.find((f) => f.id === input.id) : undefined;
    const faq: Faq = existing
      ? { ...existing, ...input, id: existing.id }
      : { ...input, id: demoId(), live: true };
    FAQS = existing
      ? FAQS.map((f) => (f.id === faq.id ? faq : f))
      : [...FAQS, faq];
    if (opts?.answersUnanswered)
      UNANSWERED = UNANSWERED.filter((u) => u.id !== opts.answersUnanswered);
    return faq;
  });
}
export const deleteFaq = (id: string) =>
  !DEMO
    ? deleteLiveFaq(id)
    : demo(
        "Deleting FAQs",
        () => void (FAQS = FAQS.filter((f) => f.id !== id)),
      );

// --- Shared blocks --------------------------------------------------------------------------------------

export type BlockSummary = {
  slug: string;
  title: string;
  text: string;
  meta: string;
  state: "live" | "hidden";
};

export const BLOCKS: BlockSummary[] = [
  {
    slug: "top-bar",
    title: "Top bar",
    text: "Phone, email and social links above the menu",
    meta: "Every page",
    state: "live",
  },
  {
    slug: "menu",
    title: "Header and menu",
    text: "Logo, menu with dropdowns, Discuss a Mandate button",
    meta: "7 items · 9 dropdown items",
    state: "live",
  },
  {
    slug: "announcement",
    title: "Announcement bar",
    text: "A thin strip across the site for closures or events",
    meta: "Off",
    state: "hidden",
  },
  {
    slug: "newsletter",
    title: "Newsletter signup",
    text: "Headline, privacy line and thank-you message",
    meta: "Footer of every page",
    state: "live",
  },
  {
    slug: "faqs",
    title: "FAQs",
    text: "Questions and answers, and which pages show them",
    meta: "“Still have questions?” box",
    state: "live",
  },
  {
    slug: "closing-banner",
    title: "Closing banner",
    text: "“Start With A Conversation, Not A Form.”",
    meta: "Bottom of every page",
    state: "live",
  },
  {
    slug: "footer",
    title: "Footer and offices",
    text: "Quick Links, practice areas, 3 offices, legal links",
    meta: "Every page",
    state: "live",
  },
  {
    slug: "contact-directory",
    title: "Contact directory",
    text: "The named inboxes that pages and forms can pick",
    meta: "Offices and other pages",
    state: "live",
  },
  {
    slug: "system-pages",
    title: "System page texts",
    text: "The 404, unsubscribe, search and Discuss a Mandate copy",
    meta: "Four pages",
    state: "live",
  },
  {
    slug: "assistant",
    title: "SPAACO AI assistant",
    text: "Greeting, suggested questions, what it answers from",
    meta: "“Chat with us” on every page",
    state: "live",
  },
];

/** Simple blocks edited as a list of text fields. */
export type SimpleBlock = {
  slug: string;
  fields: {
    key: string;
    label: string;
    value: string;
    long?: boolean;
    hint?: string;
  }[];
};
const SIMPLE: Record<string, SimpleBlock> = {
  "top-bar": {
    slug: "top-bar",
    fields: [
      { key: "phone", label: "Phone", value: "+234 811 890 3060" },
      { key: "email", label: "Email", value: "lagos@spaajibade.com" },
      { key: "instagram", label: "Instagram", value: "https://www.instagram.com/spa_ajibade/" },
      { key: "facebook", label: "Facebook", value: "https://www.facebook.com/SPA.Ajibade/" },
      { key: "x", label: "X (Twitter)", value: "https://x.com/SPA_Ajibade" },
      { key: "linkedin", label: "LinkedIn", value: "https://www.linkedin.com/company/spaajibade/" },
      { key: "youtube", label: "YouTube", value: "https://youtube.com/@s.p.a.ajibadeco.5301" },
    ],
  },
  search: {
    slug: "search",
    fields: [
      {
        key: "helper",
        label: "Helper text",
        value: "Find practice areas, attorneys and insights. Type at least two characters.",
        long: true,
      },
      {
        key: "empty",
        label: "When nothing is found",
        value: "Try a different word, such as a practice area or an attorney's name.",
        long: true,
      },
    ],
  },
  newsletter: {
    slug: "newsletter",
    fields: [
      { key: "headline", label: "Headline", value: "Subscribe for legal insights" },
      {
        key: "privacy",
        label: "Privacy line",
        value: "Your information is kept confidential",
        long: true,
        hint: "An “Unsubscribe” link is added after it.",
      },
      {
        key: "success",
        label: "After signing up",
        value: "",
        long: true,
        hint: "Left empty, the site says “You're subscribed.”",
      },
    ],
  },
  "closing-banner": {
    slug: "closing-banner",
    fields: [
      {
        key: "headline",
        label: "Headline",
        value: "Start With A Conversation, Not A Form.",
      },
      {
        key: "text",
        label: "Text",
        value:
          "Tell us what you need and a partner will get back to you within one working day.",
        long: true,
      },
      { key: "button", label: "Button", value: "Discuss a Mandate" },
    ],
  },
};
export const getSimpleBlock = (slug: string) =>
  DEMO
    ? demoLive("This block", () => SIMPLE[slug] ?? null)
    : getLiveSimpleBlock(slug);
export const saveSimpleBlock = (block: SimpleBlock) =>
  DEMO
    ? demo("Saving blocks", () => ((SIMPLE[block.slug] = block), block))
    : saveLiveSimpleBlock(block);

export type { ContactEntry };
let CONTACT_DIRECTORY: ContactEntry[] = [
  { key: "general", label: "General enquiries", email: "info@spaajibade.com" },
  { key: "careers", label: "Careers", email: "careers@spaajibade.com" },
  { key: "media", label: "Media", email: "media@spaajibade.com" },
];
export const getContactDirectory = () =>
  DEMO
    ? demo("Contact directory", () => structuredClone(CONTACT_DIRECTORY))
    : getLiveContactDirectory();
export const saveContactDirectory = (list: ContactEntry[]) =>
  DEMO
    ? demo("Saving contact directory", () => {
        CONTACT_DIRECTORY = structuredClone(list);
        return structuredClone(list);
      })
    : saveLiveContactDirectory(list);

// What the live site shows today: none of these are set in the CMS yet, so the site uses its own wording.
let SYSTEM_PAGES: SystemPages = {
  notFound: {
    heading: "We couldn't find that page.",
    text: "It may have been moved, or it isn't published yet. Try one of these instead.",
    links: [
      { label: "Practice areas", href: "/practice-areas/", kind: "internal" },
      { label: "Our people", href: "/people/", kind: "internal" },
    ],
  },
  unsubscribe: {
    heading: "Unsubscribe",
    text: "Enter the email address you subscribed with and we will take it off the legal insights list.",
    fieldLabel: "Email address",
    buttonLabel: "Unsubscribe",
    successMessage: "You've been unsubscribed.",
  },
  search: {
    helperText: "Find practice areas, attorneys and insights. Type at least two characters.",
    noResultsMessage: "Try a different word, such as a practice area or an attorney's name.",
    links: [],
  },
  mandate: {
    stepNames: ["Your Info", "Select Staff", "Book Time"],
    fieldLabels: {},
    consentText:
      "I agree that SPA Ajibade & Co. may use the information I have provided to respond to this request, in line with the Nigeria Data Protection Act 2023. Sending this form does not create a lawyer-client relationship.",
    confirmationTitle: "Request received",
    confirmationText:
      "Your request to meet with the lawyer has been sent. A confirmation email is on its way to you.",
  },
};
export const getSystemPages = () =>
  DEMO
    ? demo("System page texts", () => structuredClone(SYSTEM_PAGES))
    : getLiveSystemPages();
export const saveSystemPages = (pages: SystemPages) =>
  DEMO
    ? demo("Saving system page texts", () => {
        SYSTEM_PAGES = structuredClone(pages);
        return structuredClone(pages);
      })
    : saveLiveSystemPages(pages);

export type MenuItem = {
  id: string;
  label: string;
  href: string;
  button?: boolean;
  children: MenuItem[];
};
const sub = (label: string, href: string): MenuItem => ({
  id: demoId(),
  label,
  href,
  children: [],
});
let MENU: MenuItem[] = [
  sub("Home", "/"),
  {
    ...sub("About Us", "/about-us/"),
    children: [
      sub("Who We Are", "/about-us/#"),
      sub("Our Story", "/about-us/#"),
      sub("Mission and Values", "/about-us/#"),
      sub("Recognition", "/about-us/#"),
    ],
  },
  sub("Practice Areas", "/practice-areas/"),
  sub("Our People", "/our-people/"),
  {
    ...sub("Insights & News", "/insights/"),
    children: [
      sub("Insights", "/insights/#"),
      sub("News", "/insights/#"),
      sub("Newsletters", "/insights/#"),
      sub("Events", "/insights/#"),
      sub("Client alerts", "/insights/#"),
    ],
  },
  sub("Careers", "/careers/"),
  { ...sub("Discuss a Mandate", "/discuss/"), button: true },
];
export const getMenu = () =>
  DEMO ? demoLive("The menu", () => MENU) : getLiveMenu(structuredClone(MENU));
export const saveMenu = (items: MenuItem[]) =>
  DEMO ? demo("Saving the menu", () => (MENU = items)) : saveLiveMenu(items);

export type OfficeEntry = {
  id: string;
  name: string;
  address: string;
  email: string;
  phone: string;
  map: string;
};
let FOOTER_OFFICES: OfficeEntry[] = [
  {
    id: "o1",
    name: "Lagos",
    address: "Suite 201, SPAACO House, 27A Macarthy Street, Onikan",
    email: "lagosoffice@spaajibade.com",
    phone: "+234 806 437 3384",
    map: "",
  },
  {
    id: "o2",
    name: "Abuja",
    address: "2nd Floor, Left Wing, Commercial Plaza, Gudu",
    email: "abujaoffice@spaajibade.com",
    phone: "+234 909 487 9809",
    map: "",
  },
  {
    id: "o3",
    name: "Ibadan",
    address: "Top Floor Suite, SPAACO House, 13B Liberty Stadium Road",
    email: "ibadanoffice@spaajibade.com",
    phone: "+234 811 389 8219",
    map: "",
  },
];
export const getFooterOffices = () =>
  DEMO
    ? demoLive("Footer and offices", () => FOOTER_OFFICES)
    : getLiveFooterOffices();
export const saveFooterOffices = (list: OfficeEntry[]) =>
  DEMO
    ? demo("Saving offices", () => (FOOTER_OFFICES = list))
    : saveLiveFooterOffices(list);

export type Assistant = {
  enabled: boolean;
  greeting: string;
  suggestions: string[];
  sources: { label: string; on: boolean }[];
};
let ASSISTANT: Assistant = {
  enabled: true,
  greeting:
    "Hello, I'm SPAACO AI. I can answer questions about the firm from our FAQs.",
  suggestions: [
    "How do I book a consultation?",
    "Where are your offices?",
    "Which practice areas do you cover?",
  ],
  sources: [
    { label: "FAQs", on: true },
    { label: "Practice area pages", on: true },
    { label: "Our Offices", on: true },
    { label: "Insights & News", on: false },
  ],
};
export const getAssistant = () => demo("The assistant", () => ASSISTANT);
export const saveAssistant = (a: Assistant) =>
  demo("Saving the assistant", () => (ASSISTANT = a));

export type Announcement = {
  text: string;
  linkLabel: string;
  linkTo: string;
  enabled: boolean;
  starts: string;
  ends: string;
  colour: "black" | "slate";
  dismissible: boolean;
};
let ANNOUNCEMENT: Announcement = {
  text: "Our offices are closed from 24 December to 1 January. You can still book a meeting online.",
  linkLabel: "Book a meeting",
  linkTo: "/discuss/",
  enabled: false,
  starts: "2026-12-23T17:00",
  ends: "2027-01-02T08:00",
  colour: "black",
  dismissible: true,
};
export const getAnnouncement = () =>
  DEMO
    ? demoLive("The announcement bar", () => ANNOUNCEMENT)
    : getLiveAnnouncement(ANNOUNCEMENT);
export const saveAnnouncement = (a: Announcement) =>
  !DEMO
    ? saveLiveAnnouncement(a)
    : demo("Saving the announcement bar", () => {
        ANNOUNCEMENT = a;
        const b = BLOCKS.find((x) => x.slug === "announcement")!;
        b.state = a.enabled ? "live" : "hidden";
        b.meta = a.enabled ? "Scheduled · ends itself" : "Off";
        return a;
      });
// The list of blocks and what each is for is the same signed in; each block loads its own content.
export const listBlocks = async () =>
  DEMO ? demoLive("Shared blocks", () => BLOCKS) : structuredClone(BLOCKS);

// --- Discuss a Mandate booking settings ---------------------------------------------------------------

export const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
] as const;
export type Hours = {
  day: (typeof WEEKDAYS)[number];
  from: string;
  to: string;
  off: boolean;
};
export type TimeOff = {
  id: string;
  from: string;
  to: string;
  type: "Leave" | "Court" | "Other";
};
export type Bookable = {
  id: string;
  /** Their Our People profile, when they're being added. */
  personId?: string;
  name: string;
  role: string;
  office: Office;
  /** The practice areas step 2 shows under their name. */
  areas?: string[];
  hours: Hours[];
  timeOff: TimeOff[];
  teams: boolean;
  inPerson: boolean;
  bookable: boolean;
};
const week = (from: string, to: string, off: string[] = []): Hours[] =>
  WEEKDAYS.map((day) => ({ day, from, to, off: off.includes(day) }));
// The eight people on the live form's step 2 (spaajibade.com/discuss), with the titles and practice areas it
// shows. The site gives everyone the same hours: Monday to Friday, 09:00 to 15:00, on Microsoft Teams.
const person = (id: string, name: string, role: string, areas: string[]): Bookable => ({
  id,
  name,
  role,
  areas,
  office: "Lagos",
  hours: week("09:00", "15:00"),
  timeOff: [],
  teams: true,
  inPerson: false,
  bookable: true,
});
let BOOKABLE: Bookable[] = [
  person("l-ajibade", "Dr. Babatunde Ajibade, SAN", "Managing Partner", ["Dispute Resolution & Arbitration", "Corporate Finance", "Real Estate"]),
  person("l-onyido", "Dr. John Onyido", "Partner", ["Intellectual Property & Technology"]),
  person("l-mayomi", "Dr. Kolawole Mayomi", "Partner", ["Dispute Resolution & Arbitration"]),
  person("l-afolabi-johnson", "Olubanke Afolabi-Johnson", "Chief Operating Officer", ["Cross Departmental"]),
  person("l-olalere", "Peter Olalere", "Associate Partner", ["Dispute Resolution & Arbitration", "Energy and Natural Resources"]),
  person("l-ejelonu", "Magnus Ejelonu", "Associate Partner", ["Energy & Natural Resources"]),
  person("l-gabari", "Bolaji Gabari", "Associate Partner", ["Corporate Finance"]),
  person("l-sowunmi", "Moruf Sowunmi", "Associate Partner", ["Real Estate & Succession"]),
];
export type MeetingRules = {
  minutes: 30 | 45 | 60;
  gap: number;
  weeksAhead: number;
  earliest: string;
  /** yyyy-mm-dd, blocked for everyone. */ holidays: string[];
};
// As the live form works today: 30-minute calls back to back, later today is allowed, any month ahead.
let RULES: MeetingRules = {
  minutes: 30,
  gap: 0,
  weeksAhead: 0,
  earliest: "Same day",
  holidays: [],
};
export type EmailTemplate = {
  id: string;
  name: string;
  when: string;
  subject: string;
  body: string;
  ics?: boolean;
};
let EMAILS: EmailTemplate[] = [
  {
    id: "e0",
    name: "Thank-you message on the website",
    when: "Shown after they book",
    subject: "",
    body: "Thank you. Your request has been sent. We'll email you when a lawyer confirms.",
  },
  {
    id: "e1",
    name: "To the client: request received",
    when: "Sent straight away",
    subject: "We've got your request",
    body: "Dear {firstName},\n\nThanks for booking with S.P.A. Ajibade & Co. {lawyer} will confirm your meeting shortly.\n\nS.P.A. Ajibade & Co.",
  },
  {
    id: "e2",
    name: "To the client: meeting confirmed",
    when: "Sent when you confirm",
    subject: "Your meeting with {lawyer} is confirmed",
    body: "Dear {firstName},\n\nYour meeting with {lawyer} is confirmed for {dateTime} (Lagos time).\n\nWhere: {where}\n\nWe will remind you the day before.\n\nS.P.A. Ajibade & Co.",
    ics: true,
  },
  {
    id: "e3",
    name: "To the lawyer: new booking",
    when: "Sent straight away",
    subject: "New booking {reference}",
    body: "{lawyer},\n\nA client has booked a meeting with you on {dateTime} (Lagos time), reference {reference}.\n\nOpen it in the dashboard: {link}",
  },
  {
    id: "e4",
    name: "To the client: reminder",
    when: "The day before, at 9am",
    subject: "Reminder: your meeting with {lawyer} tomorrow",
    body: "Dear {firstName}, a reminder of your meeting tomorrow, {dateTime} (Lagos time).\nWhere: {where}\nNeed to change it? Reply to this email.",
  },
];
export type Reminders = {
  email: boolean;
  replyTo: string;
  teams: boolean;
  zoom: boolean;
  sms: boolean;
  whatsapp: boolean;
};
let REMINDERS: Reminders = {
  email: true,
  replyTo: "lagosoffice@spaajibade.com",
  teams: true,
  zoom: false,
  sms: false,
  whatsapp: false,
};
export type BookingForm = {
  steps: string[];
  fields: { label: string; required: boolean }[];
};
const FORM: BookingForm = {
  steps: ["Your Info", "Select Staff", "Book Time"],
  fields: [
    { label: "First name", required: true },
    { label: "Last name", required: true },
    { label: "Email", required: true },
    { label: "Phone number", required: true },
    { label: "What they need help with", required: false },
    { label: "Data protection consent box", required: true },
  ],
};
export const getBookingSettings = async () =>
  !DEMO
    ? { ...(await getLiveBookingSettings()), form: FORM }
    : demo("Booking settings", () => ({
        lawyers: BOOKABLE,
        rules: RULES,
        emails: EMAILS,
        reminders: REMINDERS,
        form: FORM,
      }));
export const saveBookable = (l: Bookable) =>
  !DEMO
    ? saveLiveBookable(l)
    : demo(
        "Saving lawyers",
        () => (
          (BOOKABLE = BOOKABLE.some((x) => x.id === l.id)
            ? BOOKABLE.map((x) => (x.id === l.id ? l : x))
            : [...BOOKABLE, l]),
          l
        ),
      );
export const saveRules = (r: MeetingRules) =>
  !DEMO ? saveLiveRules(r) : demo("Saving meeting rules", () => (RULES = r));
export const saveEmail = (e: EmailTemplate) =>
  !DEMO
    ? saveLiveEmail(e)
    : demo(
        "Saving emails",
        () => ((EMAILS = EMAILS.map((x) => (x.id === e.id ? e : x))), e),
      );
export const saveReminders = (r: Reminders) =>
  !DEMO
    ? saveLiveReminders(r)
    : demo("Saving reminders", () => (REMINDERS = r));
/** Who can be added to Select Staff. */
export const listPeopleToAdd = () =>
  DEMO
    ? listPeople().then((people) =>
        people.filter((p) => !BOOKABLE.some((l) => l.name === p.name)),
      )
    : listLivePeopleToAdd();
/** Adds time off, and says how many bookings the lawyer already has then. */
export async function addTimeOff(l: Bookable, t: TimeOff) {
  if (!DEMO) return addLiveTimeOff(l.id, t);
  const clashing = await bookingsClashing(l.id, t.from, t.to);
  return {
    lawyer: await saveBookable({ ...l, timeOff: [...l.timeOff, t] }),
    affected: clashing.length,
  };
}
/** Bookings that fall inside a lawyer's time off, so they can be moved. */
export async function bookingsClashing(
  lawyerId: string,
  from: string,
  to: string,
) {
  const { bookings } = await listBookings();
  const a = new Date(from).getTime();
  const b = new Date(to).getTime() + 86_400_000;
  return bookings.filter(
    (x) =>
      x.lawyerId === lawyerId &&
      ["new", "confirmed"].includes(x.status) &&
      +new Date(x.start) >= a &&
      +new Date(x.start) < b,
  );
}

// --- Site settings ----------------------------------------------------------------------------------------

/** Who hears about one kind of thing: admin accounts and extra inboxes, by email and in the bell. */
export type NotifyRoute = {
  users: string[];
  emails: string[];
  email: boolean;
  bell: boolean;
};
export type Notify = { id: string; title: string; route: NotifyRoute };
const route = (emails: string[], users: string[] = []): NotifyRoute => ({
  users,
  emails,
  email: true,
  bell: true,
});
let NOTIFY: Notify[] = [
  ...OFFICES.map((o) => ({
    id: o,
    title: `New bookings, ${o}`,
    route: route([`${o.toLowerCase()}office@spaajibade.com`]),
  })),
  {
    id: "messages",
    title: "New messages",
    route: route(["lagosoffice@spaajibade.com"]),
  },
  { id: "reviews", title: "Posts sent for review", route: route([], ["u1"]) },
];
export const getNotifications = () =>
  DEMO ? demo("Notifications", () => NOTIFY) : getLiveNotifications();
export const saveNotifications = (n: Notify[]) =>
  DEMO
    ? demo("Saving notifications", () => (NOTIFY = n))
    : saveLiveNotifications(n);

export type Redirect = {
  id: string;
  from: string;
  to: string;
  hits: number;
  addedAt: string;
};
let REDIRECTS: Redirect[] = [
  { id: "r1", from: "/book/", to: "/discuss/", hits: 412, addedAt: daysAgo(3) },
  {
    id: "r2",
    from: "/wp-content/uploads/2023/05/Firm-Profile.pdf",
    to: "/documents/firm-profile-2026.pdf",
    hits: 96,
    addedAt: daysAgo(40),
  },
  {
    id: "r3",
    from: "/our-team/",
    to: "/our-people/",
    hits: 1288,
    addedAt: daysAgo(60),
  },
];
export const listRedirects = () =>
  DEMO ? demo("Redirects", () => REDIRECTS) : listLiveRedirects();
export function addRedirect(from: string, to: string) {
  if (!DEMO) return addLiveRedirect(from, to);
  return demo("Saving redirects", () => {
    const clean = (p: string) =>
      p.startsWith("http") ? p : `/${p.replace(/^\/+/, "")}`;
    if (REDIRECTS.some((r) => r.from === clean(from)))
      throw new Error(`${clean(from)} already redirects somewhere.`);
    const r = {
      id: demoId(),
      from: clean(from),
      to: clean(to),
      hits: 0,
      addedAt: new Date().toISOString(),
    };
    REDIRECTS = [r, ...REDIRECTS];
    return r;
  });
}
export const deleteRedirect = (id: string) =>
  !DEMO
    ? deleteLiveRedirect(id)
    : demo(
        "Deleting redirects",
        () => void (REDIRECTS = REDIRECTS.filter((r) => r.id !== id)),
      );

export type Integration = {
  id: string;
  name: string;
  text: string;
  connected: boolean;
  detail?: string;
};
const INTEGRATIONS: Integration[] = [
  {
    id: "cloudinary",
    name: "Cloudinary",
    text: "Stores and resizes pictures",
    connected: true,
    detail: "255 files",
  },
  {
    id: "email_platform",
    name: "Email platform",
    text: "Sends newsletters to subscribers",
    connected: false,
  },
  {
    id: "microsoft_365",
    name: "Microsoft 365",
    text: "Puts bookings in lawyers' calendars and adds Teams links",
    connected: false,
  },
  {
    id: "analytics",
    name: "Analytics",
    text: "Counts visits and popular pages",
    connected: false,
  },
];
export const listIntegrations = () =>
  DEMO ? demo("Integrations", () => INTEGRATIONS) : listLiveIntegrations();

/** Every page, setting and collection, as one JSON file. */
export const exportContent = () =>
  DEMO
    ? demo(
        "Export",
        () =>
          new Blob(
            [
              JSON.stringify({
                exportedAt: new Date().toISOString(),
                note: "Sample data",
              }),
            ],
            { type: "application/json" },
          ),
      )
    : exportLiveContent();

// Privacy and data (NDPA 2023): how long things are kept, and finding, copying or erasing one person's data.
export type PrivacyOverview = {
  retention: { bookingsNotEngagedDays: number; messagesDays: number };
  consents: { days: number; bookings: number; subscribers: number };
};
export type PrivacyRequest = {
  id: string;
  kind: string;
  note: string;
  records: number;
  by: string;
  at: string;
};
export type PersonData = {
  query: string;
  places: { where: string; detail: string; count: number }[];
};

let PRIVACY: PrivacyOverview = {
  retention: { bookingsNotEngagedDays: 730, messagesDays: 730 },
  consents: { days: 30, bookings: 14, subscribers: 9 },
};
let PRIVACY_REQUESTS: PrivacyRequest[] = [
  {
    id: "p1",
    kind: "Subscriber removed",
    note: "Asked by email",
    records: 1,
    by: "COO",
    at: daysAgo(6),
  },
];

export const getPrivacy = () =>
  DEMO ? demo("Privacy and data", () => PRIVACY) : getLivePrivacy();
export const saveRetention = (retention: PrivacyOverview["retention"]) =>
  DEMO
    ? demo("Saving retention", () => (PRIVACY = { ...PRIVACY, retention }))
    : saveLiveRetention(retention);
export const listPrivacyRequests = () =>
  DEMO
    ? demo("Privacy requests", () => PRIVACY_REQUESTS)
    : listLivePrivacyRequests();

/** Finds one person's data by email address or phone number. */
export async function findPersonData(query: string): Promise<PersonData> {
  if (!DEMO) return findLivePersonData(query.trim());
  const q = query.trim().toLowerCase();
  const [{ bookings }, messages] = await Promise.all([
    listBookings(),
    listMessages(),
  ]);
  return demo("Privacy and data", () => {
    const b = bookings.filter(
      (x) => x.email.toLowerCase() === q || x.phone === query.trim(),
    );
    const m = messages.filter(
      (x) => x.email.toLowerCase() === q || x.phone === query.trim(),
    );
    const places = [
      {
        where: "Bookings",
        detail: b.map((x) => x.clientName).join(", "),
        count: b.length,
      },
      {
        where: "Messages",
        detail: m.map((x) => x.subject).join(", "),
        count: m.length,
      },
    ];
    return { query: query.trim(), places: places.filter((p) => p.count > 0) };
  });
}

/** Both are logged by the API, with counts and no personal details. */
function logPrivacyRequest(kind: string) {
  PRIVACY_REQUESTS = [
    {
      id: demoId(),
      kind,
      note: "",
      records: 1,
      by: "You",
      at: new Date().toISOString(),
    },
    ...PRIVACY_REQUESTS,
  ];
}
export function exportPersonData(data: PersonData) {
  if (!DEMO) return exportLivePersonData(data.query);
  return demo("Exporting a copy", () => {
    logPrivacyRequest("Copy exported");
    return new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
  });
}
export const erasePersonData = (query: string) =>
  DEMO
    ? demo("Erasing data", () => logPrivacyRequest("Erased"))
    : eraseLivePersonData(query);

export type TrashItem = {
  id: string;
  label: string;
  canBeLive: boolean;
  deletedBy: string;
  deletedAt: string;
  daysLeft: number;
};
let TRASH: TrashItem[] = [
  {
    id: "t1",
    label: "Section: About Us, Recognition",
    canBeLive: true,
    deletedBy: "you",
    deletedAt: daysAgo(0, 9),
    daysLeft: 30,
  },
  {
    id: "t2",
    label: "Career: Trainee Associate (closed role)",
    canBeLive: true,
    deletedBy: "BDM",
    deletedAt: daysAgo(20),
    daysLeft: 10,
  },
  {
    id: "t3",
    label: "File: luncheon-2024-hall.jpg",
    canBeLive: false,
    deletedBy: "BDM",
    deletedAt: daysAgo(26),
    daysLeft: 4,
  },
];
export const listTrash = () =>
  DEMO ? demo("Trash", () => TRASH) : listLiveTrash();
/** What comes back with an item when it's restored. */
export const previewRestore = (id: string) =>
  DEMO
    ? demo("Trash", () =>
        id === "t2"
          ? [
              { label: "Sections", value: "Overview, What we do, FAQs" },
              { label: "Key contacts", value: "Dr. John Onyido" },
              { label: "Posts", value: "4 posts tagged with it" },
            ]
          : [],
      )
    : previewLiveRestore(id);
export const restoreTrash = (id: string, as: "draft" | "live") =>
  DEMO
    ? demo("Restoring", () => void (TRASH = TRASH.filter((t) => t.id !== id)))
    : restoreLiveTrash(id, as);

type Picture = { id: string; name: string; url: string | null };
export type General = {
  siteName: string;
  tagline: string;
  /** For pages without their own. */
  title: string;
  description: string;
  logo: Picture | null;
  favicon: Picture | null;
  shareImage: Picture | null;
};
let GENERAL: General = {
  siteName: "S.P.A. Ajibade & Co.",
  tagline: "Legal practitioners, arbitrators and notaries public since 1965",
  title: "S.P.A. Ajibade & Co. | Legal Practitioners",
  description:
    "A full-service Nigerian law firm with offices in Lagos, Abuja and Ibadan.",
  logo: null,
  favicon: null,
  shareImage: {
    id: "f1",
    name: "SPA Ajibade & Co. offices",
    url: "/figma/home-hero-second-slide.jpg",
  },
};
export const getGeneral = () =>
  DEMO ? demoLive("General settings", () => GENERAL) : getLiveGeneral();
export const saveGeneral = (g: General) =>
  DEMO ? demo("Saving settings", () => (GENERAL = g)) : saveLiveGeneral(g);

// --- Demo mode: the live site's own content -----------------------------------------------------------------

/**
 * Demo mode reads the live site's FAQs, menu, offices and site settings once, so the shared blocks and
 * settings show what visitors see today. Without the API the samples below stay.
 */
let liveContentLoaded: Promise<void> | null = null;
function loadLiveContent() {
  liveContentLoaded ??= Promise.all([liveSite(), liveFaqs(), liveOffices()]).then(([site, faqs, offices]) => {
    if (faqs?.length) {
      FAQS = faqs.map((faq) => ({
        id: faq.id,
        question: faq.question,
        answer: faq.answer,
        // No list means everywhere FAQs show.
        shownOn: faq.showOn === null ? [...FAQ_PLACES] : FAQ_PLACES.filter((place) => faq.showOn!.includes(PLACES[place])),
        live: true,
      }));
    }
    if (offices?.length) {
      FOOTER_OFFICES = offices.map((office) => ({
        id: office.id,
        name: office.name,
        address: office.address,
        email: office.email,
        phone: office.phone,
        map: office.directionsUrl ?? "",
      }));
      const footer = BLOCKS.find((b) => b.slug === "footer");
      if (footer) footer.text = `Quick Links, practice areas, ${offices.length} offices, legal links`;
    }
    if (!site) return;
    const { settings } = site;
    if (site.nav?.length) {
      // The site always ends the menu with the Discuss a Mandate button.
      const button = site.menuButton ?? { label: "Discuss a Mandate", href: "action:mandate" };
      const dropdown = site.nav.reduce((n, item) => n + item.children.length, 0);
      const menuBlock = BLOCKS.find((b) => b.slug === "menu");
      if (menuBlock) menuBlock.meta = `${site.nav.length} items · ${dropdown} dropdown items`;
      MENU = [
        ...site.nav.map((item) => ({
          ...sub(item.label, item.href),
          children: item.children.map((child) => sub(child.label, child.href)),
        })),
        { ...sub(button.label, button.href), button: true },
      ];
    }
    const setValue = (block: string, key: string, value: string | null | undefined) => {
      const field = SIMPLE[block]?.fields.find((f) => f.key === key);
      if (field && value != null) field.value = value;
    };
    setValue("top-bar", "phone", settings.phone);
    setValue("top-bar", "email", settings.email);
    for (const key of ["instagram", "facebook", "x", "linkedin", "youtube"])
      setValue("top-bar", key, settings.socials?.[key]);
    const callout = site.contactCallout;
    setValue("closing-banner", "headline", callout?.title);
    setValue("closing-banner", "text", callout?.text);
    setValue("closing-banner", "button", callout?.primaryCta?.label);
    GENERAL = {
      ...GENERAL,
      siteName: settings.firmName,
      tagline: settings.tagline ?? settings.legalDescriptor ?? "",
      title: settings.seoDefaults?.title ?? "",
      description: settings.seoDefaults?.description ?? "",
      logo: settings.logo?.url ? { id: settings.logo.url, name: settings.logo.alt ?? "Logo", url: settings.logo.url } : null,
      favicon: settings.favicon?.url ? { id: settings.favicon.url, name: "Favicon", url: settings.favicon.url } : null,
      shareImage: settings.shareImage?.url
        ? { id: settings.shareImage.url, name: settings.shareImage.alt ?? "Share picture", url: settings.shareImage.url }
        : null,
    };
    if (!site.announcement) {
      ANNOUNCEMENT = { ...ANNOUNCEMENT, enabled: false };
      const block = BLOCKS.find((b) => b.slug === "announcement");
      if (block) {
        block.state = "hidden";
        block.meta = "Off";
      }
    }
  });
  return liveContentLoaded;
}

/** `demo`, after the live content is in. */
const demoLive = <T>(what: string, fn: () => T) => loadLiveContent().then(() => demo(what, fn));

// --- Global search (top bar) ------------------------------------------------------------------------------

export type SearchHit = {
  group:
    | "People"
    | "Practice areas"
    | "Insights"
    | "Careers"
    | "Pages"
    | "Bookings"
    | "Messages"
    | "AI chats"
    | "Shared blocks"
    | "Settings"
    | "Shows on";
  label: string;
  detail: string;
  href: string;
};
export async function searchAdmin(q: string): Promise<SearchHit[]> {
  const needle = q.trim().toLowerCase();
  if (needle.length < 2) return [];
  const has = (...v: (string | null | undefined)[]) =>
    v.some((x) => x?.toLowerCase().includes(needle));
  const screens: SearchHit[] = [
    ...BLOCKS.filter((b) => has(b.title, b.text)).map((b) => ({
      group: "Shared blocks" as const,
      label: b.title,
      detail: b.text,
      href: `/admin/blocks/${b.slug}/`,
    })),
    ...SETTINGS_AREAS.filter((s) => has(s.title, s.text)).map((s) => ({
      group: "Settings" as const,
      label: s.title,
      detail: s.text,
      href: s.href,
    })),
  ];
  if (!DEMO) return [...(await searchLive(needle)), ...screens];
  const [messages, { chats }] = await Promise.all([
    listMessages(),
    listChats(),
  ]);
  const hits: SearchHit[] = [
    ...LAWYERS.filter((l) => has(l.name)).map((l) => ({
      group: "People" as const,
      label: l.name,
      detail: `${l.office} · Discuss a Mandate`,
      href: "/admin/discuss/",
    })),
    ...messages
      .filter((m) => has(m.name, m.subject, m.body))
      .map((m) => ({
        group: "Messages" as const,
        label: m.subject,
        detail: m.name,
        href: `/admin/messages/view/?id=${m.id}`,
      })),
    ...chats
      .filter((c) => has(c.firstQuestion))
      .map((c) => ({
        group: "AI chats" as const,
        label: c.firstQuestion,
        detail: c.startedOn,
        href: `/admin/chats/view/?id=${c.id}`,
      })),
    ...screens,
  ];
  return hits.slice(0, 20);
}
export const SETTINGS_AREAS = [
  {
    slug: "general",
    title: "General",
    text: "Site name, logo, favicon, default share image",
    href: "/admin/settings/general/",
  },
  {
    slug: "search",
    title: "Search defaults",
    text: "Default page title and description",
    href: "/admin/settings/general/",
  },
  {
    slug: "notifications",
    title: "Notifications",
    text: "Who hears about bookings, messages and reviews",
    href: "/admin/settings/notifications/",
  },
  {
    slug: "redirects",
    title: "Redirects",
    text: "Old link to new link, including old /wp-content/ PDFs",
    href: "/admin/settings/redirects/",
  },
  {
    slug: "legal",
    title: "Legal pages",
    text: "Terms of Service and Privacy Policy",
    href: "/admin/settings/legal/",
  },
  {
    slug: "integrations",
    title: "Integrations",
    text: "Cloudinary, email platform, calendar, analytics",
    href: "/admin/settings/integrations/",
  },
  {
    slug: "export",
    title: "Export and backup",
    text: "Download all content",
    href: "/admin/settings/export/",
  },
  {
    slug: "privacy",
    title: "Privacy and data",
    text: "Consent log, retention, find, export or erase one person's data",
    href: "/admin/settings/privacy/",
  },
  {
    slug: "trash",
    title: "Trash",
    text: "Deleted items, kept for 30 days",
    href: "/admin/settings/trash/",
  },
] as const;
