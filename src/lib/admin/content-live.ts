// People and practice areas in the API (/admin/content/people and /admin/content/practice-areas): their
// sections, their lists, and the things only they can do (leaving the firm, copying, archiving).

import { adminJson } from "@/lib/admin/api";
import { forgetDirectory, listAreas } from "@/lib/admin/directory";
import {
  readFields,
  refsFrom,
  writeFields,
  type FieldDef,
} from "@/lib/admin/fields";
import { listAll } from "@/lib/admin/pick-options";
import type { PersonGroup, Section, SitePage } from "@/lib/admin/pages";
import {
  makeSection,
  pageState,
  type LiveDoc,
  type LiveKind,
} from "@/lib/admin/sections";

type ContentKind = "person" | "practice-area";

const API_PATH: Record<ContentKind, string> = {
  person: "/admin/content/people",
  "practice-area": "/admin/content/practice-areas",
};

// Our page ids carry the kind, so the editor knows which API to ask: "person-<id>", "practice-area-<id>".
const ID_PATTERN = /^(person|practice-area)-([a-f0-9]{24})$/;

export const isContentId = (id: string) => ID_PATTERN.test(id);

/** The API's own id, from ours. */
export const recordId = (id: string) => id.slice(-24);

// --- Roles -------------------------------------------------------------------------------------------------

export const ROLES: [role: string, name: string, group: PersonGroup][] = [
  ["managing_partner", "Managing Partner", "Management"],
  ["executive", "Executive", "Management"],
  ["partner", "Partner", "Partners"],
  ["associate_partner", "Associate Partner", "Partners"],
  ["senior_associate", "Senior Associate", "Associates"],
  ["associate", "Associate", "Associates"],
  ["trainee_associate", "Trainee Associate", "Associates"],
  ["consultant", "Consultant", "Consultants"],
];

// The website's tabs, by role. Someone can be in two: the Managing Partner and the Partners show under
// both Management and Partners, as they do on spaajibade.com/people.
const GROUP_ROLES: [PersonGroup, string[]][] = [
  ["Management", ["managing_partner", "partner", "executive"]],
  ["Partners", ["managing_partner", "partner", "associate_partner"]],
  ["Associates", ["senior_associate", "associate", "trainee_associate"]],
  ["Consultants", ["consultant"]],
];

/** The website's order: most senior first. */
const SENIORITY = [
  "managing_partner",
  "partner",
  "executive",
  "associate_partner",
  "senior_associate",
  "associate",
  "trainee_associate",
  "consultant",
];

export const groupsOf = (role: string) =>
  GROUP_ROLES.filter(([, roles]) => roles.includes(role)).map(([group]) => group);

// --- What can be edited ------------------------------------------------------------------------------------

type SectionDef = {
  id: string;
  title: string;
  look: Section["look"];
  fields: FieldDef[];
};

const PERSON_SECTIONS: SectionDef[] = [
  {
    id: "header",
    title: "Header",
    look: "profile",
    fields: [
      {
        key: "honorific",
        label: "Title",
        type: "text",
        hint: "Dr., Mr., Mrs. or empty.",
      },
      { key: "firstName", label: "First name", type: "text", required: true },
      { key: "lastName", label: "Last name", type: "text", required: true },
      {
        key: "postNominals",
        label: "Letters after the name",
        type: "text",
        hint: "For example SAN, FCIArb.",
      },
      {
        key: "role",
        label: "Role",
        type: "choice",
        options: ROLES.map(([role, name]) => [role, name]),
        hint: "Decides their tab on Our People.",
      },
      {
        key: "jobTitle",
        label: "Show this title instead of the role (optional)",
        type: "text",
        max: 80,
        hint: "For example Chief Operating Officer.",
      },
      {
        key: "photo",
        label: "Portrait",
        type: "image",
        hint: "On the firm's backdrop, shoulders up.",
      },
      {
        key: "featuredInLeadership",
        label: "Management: show on Home and in the Management tab",
        type: "toggle",
      },
    ],
  },
  {
    id: "contact",
    title: "Practice and contact",
    look: "contacts",
    fields: [
      {
        key: "practiceAreas",
        label: "Practice areas",
        type: "pick",
        from: "areas",
      },
      {
        key: "primaryPracticeArea",
        label: "Main practice area",
        type: "pick",
        from: "areas",
        single: true,
      },
      {
        key: "office",
        label: "Office",
        type: "pick",
        from: "offices",
        single: true,
      },
      { key: "email", label: "Email", type: "text", hint: "Shown publicly." },
      { key: "linkedinUrl", label: "LinkedIn", type: "text" },
      { key: "instagramUrl", label: "Instagram", type: "text" },
    ],
  },
  {
    id: "bio",
    title: "Biography",
    look: "text",
    fields: [
      { key: "bio", label: "Biography", type: "rich" },
      { key: "cardBio", label: "Short version for their card", type: "long" },
      { key: "quote", label: "Quote", type: "long" },
    ],
  },
  {
    id: "education",
    title: "Education and memberships",
    look: "list",
    fields: [
      { key: "education.intro", label: "Intro", type: "long" },
      {
        key: "education.entries",
        label: "Education",
        type: "rows",
        rowName: "qualification",
        columns: [
          {
            key: "qualification",
            label: "Qualification",
            type: "text",
            required: true,
          },
          { key: "year", label: "Year", type: "number" },
        ],
      },
      { key: "memberships", label: "Memberships", type: "list" },
    ],
  },
  {
    id: "publications",
    title: "Publications",
    look: "grid",
    fields: [
      {
        key: "publications",
        label: "Publications",
        type: "rows",
        rowName: "publication",
        hint: "With none here, their profile shows their latest insights.",
        columns: [
          { key: "title", label: "Title", type: "text", required: true },
          {
            key: "insight",
            label: "One of our posts (optional)",
            type: "pick",
            from: "posts",
            single: true,
          },
          { key: "publisher", label: "Where it appeared", type: "text" },
          { key: "url", label: "Link", type: "text", hint: "https://" },
          { key: "document", label: "PDF to download", type: "document" },
          { key: "year", label: "Year", type: "number" },
          { key: "label", label: "Practice area or label", type: "text" },
          {
            key: "date",
            label: "Date, as it should read",
            type: "text",
            hint: "For example September 2025.",
          },
        ],
      },
    ],
  },
  {
    id: "recognition",
    title: "Recognition",
    look: "quote",
    fields: [
      {
        key: "recognition",
        label: "What the rankings say",
        type: "rows",
        rowName: "quote",
        limit: 20,
        columns: [
          {
            key: "quote",
            label: "Quote, word for word",
            type: "long",
            max: 1000,
            required: true,
          },
          {
            key: "source",
            label: "Source",
            type: "text",
            max: 200,
            required: true,
          },
          { key: "year", label: "Year", type: "number" },
        ],
      },
    ],
  },
];

const AREA_SECTIONS: SectionDef[] = [
  {
    id: "hero",
    title: "Header",
    look: "hero",
    fields: [
      { key: "title", label: "Title", type: "text", required: true },
      {
        key: "shortLabel",
        label: "Short name",
        type: "text",
        required: true,
        hint: "For tabs and chips where the full title is too long.",
      },
      { key: "heroIntro", label: "Intro", type: "long", required: true },
      { key: "image", label: "Picture on its card", type: "image" },
      { key: "heroImages", label: "Pictures in the header", type: "images" },
    ],
  },
  {
    id: "summaries",
    title: "Card texts",
    look: "text",
    fields: [
      {
        key: "summary",
        label: "On the Practice Areas page",
        type: "long",
        required: true,
      },
      { key: "homeSummary", label: "On Home", type: "long", required: true },
    ],
  },
  {
    id: "overview",
    title: "Overview",
    look: "text",
    fields: [{ key: "overview", label: "Overview", type: "long" }],
  },
  {
    id: "services",
    title: "Core services",
    look: "list",
    fields: [
      {
        key: "coreServices",
        label: "Services, in order",
        type: "rows",
        rowName: "service",
        limit: 6,
        columns: [
          { key: "title", label: "Service", type: "text", required: true },
          {
            key: "description",
            label: "One sentence about it",
            type: "long",
            required: true,
          },
          { key: "icon", label: "Icon", type: "icon" },
        ],
      },
    ],
  },
  {
    id: "approach",
    title: "Our approach",
    look: "text",
    fields: [
      { key: "approach.text", label: "Text", type: "long", required: true },
      { key: "approach.points", label: "Points", type: "list" },
    ],
  },
  {
    id: "industries",
    title: "Industries",
    look: "grid",
    fields: [
      {
        key: "industries",
        label: "Industries, in order",
        type: "pick",
        from: "industries",
      },
    ],
  },
  {
    id: "contacts",
    title: "Key contacts",
    look: "contacts",
    fields: [
      {
        key: "keyContacts",
        label: "Key contacts, in order",
        type: "pick",
        from: "people",
        limit: 6,
        hint: "The first one is the main contact. Their profiles are kept in step.",
      },
    ],
  },
  {
    id: "insights",
    title: "Recent publications",
    look: "grid",
    fields: [
      {
        key: "pinnedPublications",
        label: "Posts to show first, in order",
        type: "pick",
        from: "posts",
        limit: 6,
        hint: "Posts tagged with this area follow by themselves.",
      },
    ],
  },
  {
    id: "placement",
    title: "Where it shows",
    look: "text",
    fields: [
      { key: "featuredOnHome", label: "Show on Home", type: "toggle" },
      { key: "homeOrder", label: "Its place on Home", type: "number" },
      { key: "showInFooter", label: "Show in the footer", type: "toggle" },
    ],
  },
];

const SLUG: FieldDef = {
  key: "slug",
  label: "Address",
  type: "text",
  required: true,
  hint: "The last part of the link. The old address sends people to the new one.",
};
const AREA_SETTINGS: FieldDef[] = [
  SLUG,
  {
    key: "seo.title",
    label: "Title in search results",
    type: "text",
    max: 70,
    hint: "Leave empty to use the area's name.",
  },
  {
    key: "seo.description",
    label: "Description for search and link previews",
    type: "long",
    max: 160,
  },
];

// --- Record → page -----------------------------------------------------------------------------------------

function displayName(doc: LiveDoc) {
  const name = [doc.honorific, doc.firstName, doc.lastName]
    .filter(Boolean)
    .join(" ");
  return doc.postNominals ? `${name}, ${doc.postNominals}` : name;
}

function toPage(kind: ContentKind, doc: LiveDoc): SitePage {
  const isPerson = kind === "person";
  const refs = refsFrom(doc._expanded);
  const defs = isPerson ? PERSON_SECTIONS : AREA_SECTIONS;
  const settings = isPerson ? [SLUG] : AREA_SETTINGS;
  const seo = doc.seo as { description?: string | null } | undefined;

  const page: SitePage = {
    id: `${kind}-${doc.id}`,
    kind,
    title: isPerson ? displayName(doc) : String(doc.title ?? ""),
    path: isPerson ? `/people/${doc.slug}/` : `/practice-areas/${doc.slug}/`,
    description: String((isPerson ? doc.cardBio : seo?.description) ?? ""),
    sections: defs.map((def) =>
      makeSection(
        def.id,
        def.title,
        def.look,
        readFields(def.fields, doc, refs),
      ),
    ),
    settings: readFields(settings, doc, refs),
    fixedLayout: true,
    ...pageState(doc),
  };

  const wasLive = page.status === "draft" && !!doc.publishedAt;
  if (doc.leftAt) page.badge = "Left the firm";
  else if (wasLive) page.badge = isPerson ? "Off the site" : "Archived";

  if (isPerson) {
    const role = ROLES.find(([key]) => key === doc.role);
    const photo = typeof doc.photo === "string" ? refs[doc.photo]?.url : undefined;
    const groups = groupsOf(String(doc.role ?? ""));
    page.meta = {
      group: role?.[2] ?? "Associates",
      groups: (groups.length ? groups : [role?.[2] ?? "Associates"]).join(", "),
      title: String(doc.jobTitle || role?.[1] || ""),
      // The list shows the portrait, not initials, when there is one.
      ...(photo ? { photo } : {}),
    };
  } else {
    const posts = Number(doc.taggedPosts ?? 0);
    const contacts = ((doc.keyContacts as string[]) ?? [])
      .map((id) => refs[id]?.name)
      .filter(Boolean);
    page.meta = {
      contacts: contacts.join(", "),
      posts: posts === 1 ? "1 post" : `${posts} posts`,
    };
  }
  return page;
}

function applySections(doc: LiveDoc, sections: Section[]): LiveDoc {
  const next = structuredClone(doc);
  for (const section of sections) writeFields(next, section.fields);
  // "Our approach" with nothing in it is left out, not saved empty.
  const approach = next.approach as { text?: string; points?: string[] } | null;
  if (approach && !approach.text && !approach.points?.length) {
    next.approach = null;
  }
  return next;
}

export function contentKind(id: string): LiveKind {
  const match = ID_PATTERN.exec(id);
  if (!match) throw new Error("This page can't be edited here.");
  const kind = match[1] as ContentKind;
  return {
    path: `${API_PATH[kind]}/${match[2]}`,
    method: "PATCH",
    readOnly: ["status", "order", "legacy", "taggedPosts"],
    toPage: (doc) => toPage(kind, doc),
    applySections,
  };
}

// --- Lists -------------------------------------------------------------------------------------------------

export async function listLiveContent(kind: ContentKind) {
  const [docs, areas, people] = await Promise.all([
    listAll<LiveDoc>(API_PATH[kind]),
    kind === "person" ? listAreas() : [],
    // The list of practice areas doesn't carry the key contacts' names, so they're looked up here.
    kind === "practice-area" ? listAll<LiveDoc>(API_PATH.person).catch(() => []) : [],
  ]);
  const pages = docs.map((doc) => {
    const page = toPage(kind, doc);
    if (kind === "person") {
      const names = ((doc.practiceAreas as string[]) ?? [])
        .map((id) => areas.find((area) => area.id === id)?.title)
        .filter(Boolean);
      page.meta = { ...page.meta, areas: names.join(", ") };
    } else if (!page.meta?.contacts) {
      const names = ((doc.keyContacts as string[]) ?? [])
        .map((id) => people.find((person) => person.id === id))
        .filter((person): person is LiveDoc => !!person)
        .map(displayName);
      page.meta = { ...page.meta, contacts: names.join(", ") };
    }
    return { page, doc };
  });
  if (kind !== "person") return pages.map(({ page }) => page);
  // People in the website's order: who is on the site first, most senior first, then the rest by name.
  const onSite = (page: SitePage) => page.status !== "draft" && !page.badge;
  const rank = (doc: LiveDoc) => {
    const index = SENIORITY.indexOf(String(doc.role ?? ""));
    return index < 0 ? SENIORITY.length : index;
  };
  return pages
    .sort(
      (a, b) =>
        Number(onSite(b.page)) - Number(onSite(a.page)) ||
        (onSite(a.page) ? rank(a.doc) - rank(b.doc) : 0) ||
        (onSite(a.page) ? Number(a.doc.order ?? 0) - Number(b.doc.order ?? 0) : 0) ||
        a.page.title.replace(/^(Dr|Mr|Mrs|Ms|Prof)\.? /, "").localeCompare(b.page.title.replace(/^(Dr|Mr|Mrs|Ms|Prof)\.? /, "")),
    )
    .map(({ page }) => page);
}

/** The order people or practice areas show in on the site. Changes it at once. */
export async function orderContent(kind: ContentKind, ids: string[]) {
  await adminJson(`${API_PATH[kind]}/reorder`, {
    method: "PATCH",
    body: JSON.stringify({ ids: ids.map(recordId) }),
  });
  forgetDirectory();
}

// --- Adding ------------------------------------------------------------------------------------------------

async function create(kind: ContentKind, body: Record<string, unknown>) {
  const { data } = await adminJson<{ data: LiveDoc }>(API_PATH[kind], {
    method: "POST",
    body: JSON.stringify(body),
  });
  forgetDirectory();
  return toPage(kind, data);
}

export type NewPerson = {
  honorific: string;
  firstName: string;
  lastName: string;
  postNominals: string;
  role: string;
  practiceAreas: string[];
  photo: string | null;
  email: string;
};

export function createPerson(person: NewPerson) {
  return create("person", {
    firstName: person.firstName.trim(),
    lastName: person.lastName.trim(),
    honorific: person.honorific.trim() || null,
    postNominals: person.postNominals.trim() || null,
    role: person.role,
    practiceAreas: person.practiceAreas,
    photo: person.photo,
    email: person.email.trim() || null,
  });
}

/** A new area only needs a name: the API fills in the rest from its template. */
export function createPracticeArea(title: string, keyContacts: string[]) {
  return create("practice-area", {
    title,
    ...(keyContacts.length ? { keyContacts } : {}),
  });
}

/** A new draft area from this one. With `copyContent` off, only the template is used. */
export async function duplicateArea(
  id: string,
  title: string,
  copyContent: boolean,
) {
  const { data } = await adminJson<{ data: LiveDoc }>(
    `${contentKind(id).path}/duplicate`,
    { method: "POST", body: JSON.stringify({ title, copyContent }) },
  );
  return toPage("practice-area", data);
}

// --- Leaving the site --------------------------------------------------------------------------------------

/** Takes a live area off the site and sends its old address somewhere useful. Publishing it brings it back. */
export async function archiveArea(id: string, redirectTo: string) {
  await adminJson(`${contentKind(id).path}/archive`, {
    method: "POST",
    body: JSON.stringify({ redirectTo }),
  });
  forgetDirectory();
}

/** To the Trash, for 30 days. */
export async function deleteContent(id: string) {
  await adminJson(contentKind(id).path, { method: "DELETE" });
  forgetDirectory();
}

export type Leaver = {
  insights: number;
  keyContactFor: { id: string; title: string }[];
  onHome: boolean;
  leftAt: string | null;
};
export type LeaveChoice = {
  removeKeyContact: boolean;
  removeFromHome: boolean;
  redirect: boolean;
};

/** What a person's leaving touches: their posts, the areas they're a contact for, and Home. */
export async function getLeaver(id: string) {
  const { data } = await adminJson<{ data: Leaver }>(
    `/admin/people/${recordId(id)}/leave`,
    { fresh: true },
  );
  return data;
}

export async function markAsLeft(id: string, choice: LeaveChoice) {
  await adminJson(`/admin/people/${recordId(id)}/leave`, {
    method: "POST",
    body: JSON.stringify(choice),
  });
  forgetDirectory();
}
