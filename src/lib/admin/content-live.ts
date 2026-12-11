// People and practice areas against the real API (/admin/content/people and /admin/content/practice-areas).
//
// Each record is shown in the page editor as a few sections of fields. Every field is mapped to the record by
// hand below, so it's clear what saving changes. Anything the editor doesn't show (publications, recognition,
// picked ids) is kept as it was and sent back untouched.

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
import type {
  PageVersion,
  PersonGroup,
  Section,
  SectionField,
  SitePage,
} from "@/lib/admin/pages";

type ContentKind = "person" | "practice-area";

type ContentDoc = Editable & {
  slug: string;
  status: "draft" | "published";
  publishedAt: string | null;
  updatedAt: string;
  draftState: DraftState;
  [key: string]: unknown;
};

const API_PATH: Record<ContentKind, string> = {
  person: "/admin/content/people",
  "practice-area": "/admin/content/practice-areas",
};

// Fields the API returns but doesn't take back.
const NOT_WRITABLE = ["status", "order", "legacy"];

// Our page ids carry the kind, so the editor knows which API to ask: "person-<id>", "practice-area-<id>".
const ID_PATTERN = /^(person|practice-area)-([a-f0-9]{24})$/;

export function isContentId(id: string) {
  return ID_PATTERN.test(id);
}

export function isContentPage(page: SitePage) {
  return isContentId(page.id);
}

function parseId(id: string) {
  const match = ID_PATTERN.exec(id);
  if (!match) throw new Error("This page can't be edited here.");
  const kind = match[1] as ContentKind;
  return { kind, path: `${API_PATH[kind]}/${match[2]}` };
}

// --- Roles ----------------------------------------------------------------------------------------------

const ROLE_LABELS: Record<string, string> = {
  managing_partner: "Managing Partner",
  partner: "Partner",
  executive: "Executive",
  associate_partner: "Associate Partner",
  senior_associate: "Senior Associate",
  associate: "Associate",
  trainee_associate: "Trainee Associate",
  consultant: "Consultant",
};

const ROLE_GROUPS: Record<string, PersonGroup> = {
  managing_partner: "Management",
  executive: "Management",
  partner: "Partners",
  associate_partner: "Partners",
  senior_associate: "Associates",
  associate: "Associates",
  trainee_associate: "Associates",
  consultant: "Consultants",
};

function roleFromLabel(label: string) {
  const wanted = label.trim().toLowerCase();
  for (const [role, roleLabel] of Object.entries(ROLE_LABELS)) {
    if (roleLabel.toLowerCase() === wanted) return role;
  }
  const allowed = Object.values(ROLE_LABELS).join(", ");
  throw new Error(`“${label}” isn't a role. Use one of: ${allowed}.`);
}

// --- Practice area names, for people's areas ---------------------------------------------------------------

type AreaName = { id: string; title: string };
let areaNames: Promise<AreaName[]> | null = null;

function loadAreaNames() {
  if (!areaNames) {
    areaNames = listAll("practice-area").then((docs) =>
      docs.map((doc) => ({ id: doc.id, title: String(doc.title ?? "") })),
    );
    // Try again next time if this one fails.
    areaNames.catch(() => (areaNames = null));
  }
  return areaNames;
}

function areaIdsFromTitles(text: string, areas: AreaName[]) {
  const titles = text
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  return titles.map((title) => {
    const area = areas.find(
      (a) => a.title.toLowerCase() === title.toLowerCase(),
    );
    if (!area) throw new Error(`There's no practice area called “${title}”.`);
    return area.id;
  });
}

// --- Small helpers -----------------------------------------------------------------------------------------

const field = (
  key: string,
  label: string,
  value: unknown,
  type: SectionField["type"] = "text",
  extra: Partial<SectionField> = {},
): SectionField => ({
  key,
  label,
  type,
  value: value == null ? "" : String(value),
  ...extra,
});

const yesNo = (value: unknown) => (value ? "yes" : "no");
const isYes = (value: string) => /^(yes|y|true|on|1)$/i.test(value.trim());
const lines = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
// Empty text goes back as null, the way the API stores "not set".
const orNull = (value: string) => (value.trim() === "" ? null : value);

function imageField(
  key: string,
  label: string,
  mediaId: unknown,
  doc: ContentDoc,
  hint?: string,
) {
  const media =
    typeof mediaId === "string" ? doc._expanded?.[mediaId] : undefined;
  if (media?.kind !== "media") {
    return field(key, label, "", "image", { hint });
  }
  const name = media.url.split("/").pop() ?? "";
  const value = media.alt ? `${name} · ${media.alt}` : name;
  return field(key, label, value, "image", { src: media.url, hint });
}

function personName(personId: unknown, doc: ContentDoc) {
  if (typeof personId !== "string") return "";
  const person = doc._expanded?.[personId];
  return person?.kind === "person" ? person.displayName : "";
}

function section(
  id: string,
  title: string,
  look: Section["look"],
  fields: SectionField[],
  extra: Partial<Section> = {},
): Section {
  return {
    id,
    title,
    look,
    summary: fields.find((f) => f.type === "text" && f.value)?.value ?? "",
    state: "live",
    fields,
    ...extra,
  };
}

const valueOf = (sections: Section[], sectionId: string, key: string) =>
  sections.find((s) => s.id === sectionId)?.fields.find((f) => f.key === key)
    ?.value;

// --- People ------------------------------------------------------------------------------------------------

function displayName(doc: ContentDoc) {
  const name = [doc.honorific, doc.firstName, doc.lastName]
    .filter(Boolean)
    .join(" ");
  return doc.postNominals ? `${name}, ${doc.postNominals}` : name;
}

function personSections(doc: ContentDoc, areas: AreaName[]): Section[] {
  const areaTitles = ((doc.practiceAreas as string[]) ?? [])
    .map((id) => areas.find((a) => a.id === id)?.title ?? "")
    .filter(Boolean)
    .join(", ");
  const education = (doc.education ?? {}) as {
    intro?: string | null;
    entries?: { qualification: string; year: number | null }[];
  };
  const publications = (doc.publications as unknown[]) ?? [];
  const recognition = (doc.recognition as unknown[]) ?? [];

  return [
    section("header", "Header", "profile", [
      field("honorific", "Title", doc.honorific, "text", {
        hint: "Dr., Mr., Mrs. or empty.",
      }),
      field("firstName", "First name", doc.firstName),
      field("lastName", "Last name", doc.lastName),
      field("postNominals", "Post-nominals", doc.postNominals, "text", {
        hint: "For example SAN, FCIArb.",
      }),
      field("role", "Role", ROLE_LABELS[String(doc.role)] ?? doc.role, "text", {
        hint: `Decides the tab on Our People: ${Object.values(ROLE_LABELS).join(", ")}.`,
      }),
      field("jobTitle", "Job title", doc.jobTitle, "text", {
        hint: "Shown instead of the role, such as Chief Operating Officer. Leave empty to show the role.",
      }),
      imageField(
        "portrait",
        "Portrait",
        doc.photo,
        doc,
        "Portraits use the firm's backdrop, shoulders up, 4:5. Change it in Media.",
      ),
      field(
        "featuredInLeadership",
        "Show in Our People on Home",
        yesNo(doc.featuredInLeadership),
      ),
    ]),
    section("contact", "Practice and contact", "contacts", [
      field("areas", "Practice areas", areaTitles, "text", {
        hint: "Practice area names, separated by commas.",
      }),
      field("email", "Email", doc.email),
      field("linkedin", "LinkedIn", doc.linkedinUrl),
      field("instagram", "Instagram", doc.instagramUrl),
    ]),
    section("card", "Card", "text", [
      field("cardBio", "Short bio on their card", doc.cardBio, "long"),
    ]),
    section("bio", "Biography", "text", [
      field("bio", "Biography", doc.bio, "long"),
    ]),
    section("quote", "Quote", "quote", [
      field("quote", "Quote", doc.quote, "long"),
    ]),
    section("education", "Education", "list", [
      field("intro", "Intro", education.intro, "long"),
      field(
        "entries",
        "Qualifications",
        (education.entries ?? [])
          .map((e) =>
            e.year ? `${e.qualification}, ${e.year}` : e.qualification,
          )
          .join("\n"),
        "list",
        { hint: "One per line, with the year after a comma." },
      ),
    ]),
    section("memberships", "Memberships", "list", [
      field(
        "memberships",
        "Memberships",
        ((doc.memberships as string[]) ?? []).join("\n"),
        "list",
        { hint: "One per line." },
      ),
    ]),
    section("publications", "Publications and recognition", "grid", [], {
      automatic: true,
      summary: `${publications.length} publications · ${recognition.length} recognition quotes`,
    }),
  ];
}

function applyPersonSections(
  doc: ContentDoc,
  sections: Section[],
  areas: AreaName[],
) {
  const next = structuredClone(doc);
  const get = (sectionId: string, key: string) =>
    valueOf(sections, sectionId, key);

  const text: [string, string, string][] = [
    ["header", "honorific", "honorific"],
    ["header", "postNominals", "postNominals"],
    ["header", "jobTitle", "jobTitle"],
    ["contact", "email", "email"],
    ["contact", "linkedin", "linkedinUrl"],
    ["contact", "instagram", "instagramUrl"],
    ["card", "cardBio", "cardBio"],
    ["bio", "bio", "bio"],
    ["quote", "quote", "quote"],
  ];
  for (const [sectionId, key, docKey] of text) {
    const value = get(sectionId, key);
    if (value !== undefined) next[docKey] = orNull(value);
  }

  const firstName = get("header", "firstName");
  if (firstName !== undefined) next.firstName = firstName.trim();
  const lastName = get("header", "lastName");
  if (lastName !== undefined) next.lastName = lastName.trim();

  const role = get("header", "role");
  if (role !== undefined && role !== ROLE_LABELS[String(doc.role)]) {
    next.role = roleFromLabel(role);
  }
  const featured = get("header", "featuredInLeadership");
  if (featured !== undefined) next.featuredInLeadership = isYes(featured);

  const areaText = get("contact", "areas");
  if (areaText !== undefined) {
    next.practiceAreas = areaIdsFromTitles(areaText, areas);
  }

  const intro = get("education", "intro");
  const entries = get("education", "entries");
  if (intro !== undefined || entries !== undefined) {
    next.education = {
      intro: orNull(intro ?? ""),
      entries: lines(entries ?? "").map((line) => {
        const match = /^(.*),\s*(\d{4})$/.exec(line);
        return match
          ? { qualification: (match[1] ?? "").trim(), year: Number(match[2]) }
          : { qualification: line, year: null };
      }),
    };
  }

  const memberships = get("memberships", "memberships");
  if (memberships !== undefined) next.memberships = lines(memberships);

  return next;
}

// --- Practice areas ----------------------------------------------------------------------------------------

function practiceSections(doc: ContentDoc): Section[] {
  const services =
    (doc.coreServices as { title: string; description: string }[]) ?? [];
  const approach = doc.approach as { text: string; points: string[] } | null;
  const contacts = [doc.lead, ...((doc.keyContacts as string[]) ?? [])]
    .map((id) => personName(id, doc))
    .filter(Boolean);

  return [
    section("hero", "Hero", "hero", [
      field("headline", "Title", doc.title),
      field("shortLabel", "Short label", doc.shortLabel, "text", {
        hint: "Used in tabs and chips where the full title is too long.",
      }),
      field("intro", "Intro", doc.heroIntro, "long"),
      imageField("image", "Image", doc.image, doc, "Change it in Media."),
    ]),
    section("summaries", "Summaries", "text", [
      field("text", "Summary on the Practice Areas page", doc.summary, "long"),
      field("homeSummary", "Summary on Home", doc.homeSummary, "long"),
    ]),
    section("overview", "Overview", "text", [
      field("text", "Overview", doc.overview, "long"),
    ]),
    section("services", "Core services", "list", [
      field(
        "services",
        "Services",
        services
          .map((s) =>
            s.description ? `${s.title} — ${s.description}` : s.title,
          )
          .join("\n"),
        "list",
        {
          hint: "One per line: the service, then “ — ” and a sentence about it.",
        },
      ),
    ]),
    section("approach", "Our approach", "text", [
      field("text", "Text", approach?.text, "long"),
      field("points", "Points", (approach?.points ?? []).join("\n"), "list", {
        hint: "One per line.",
      }),
    ]),
    section("contacts", "Key contacts", "contacts", [], {
      automatic: true,
      summary: contacts.length ? contacts.join(", ") : "No key contacts picked",
      items: contacts.map((name) => ({ title: name })),
    }),
    section("placement", "Where it shows", "text", [
      field("featuredOnHome", "Show on Home", yesNo(doc.featuredOnHome)),
      field("showInFooter", "Show in the footer", yesNo(doc.showInFooter)),
    ]),
    section("insights", "Related insights", "grid", [], {
      automatic: true,
      summary: "Posts tagged with this area",
    }),
  ];
}

function applyPracticeSections(doc: ContentDoc, sections: Section[]) {
  const next = structuredClone(doc);
  const get = (sectionId: string, key: string) =>
    valueOf(sections, sectionId, key);

  const title = get("hero", "headline");
  if (title !== undefined) next.title = title.trim();
  const shortLabel = get("hero", "shortLabel");
  if (shortLabel !== undefined) next.shortLabel = shortLabel.trim();
  const intro = get("hero", "intro");
  if (intro !== undefined) next.heroIntro = intro;
  const summary = get("summaries", "text");
  if (summary !== undefined) next.summary = summary;
  const homeSummary = get("summaries", "homeSummary");
  if (homeSummary !== undefined) next.homeSummary = homeSummary;
  const overview = get("overview", "text");
  if (overview !== undefined) next.overview = orNull(overview);

  const services = get("services", "services");
  if (services !== undefined) {
    const old =
      (doc.coreServices as { title: string; icon: string | null }[]) ?? [];
    next.coreServices = lines(services).map((line) => {
      const [first = "", ...rest] = line.split(" — ");
      const serviceTitle = first.trim();
      const kept = old.find((s) => s.title === serviceTitle);
      return {
        title: serviceTitle,
        description: rest.join(" — ").trim(),
        icon: kept?.icon ?? null,
      };
    });
  }

  const approachText = get("approach", "text");
  const points = get("approach", "points");
  if (approachText !== undefined || points !== undefined) {
    const pointList = lines(points ?? "");
    next.approach =
      !approachText?.trim() && pointList.length === 0
        ? null
        : { text: approachText ?? "", points: pointList };
  }

  const onHome = get("placement", "featuredOnHome");
  if (onHome !== undefined) next.featuredOnHome = isYes(onHome);
  const inFooter = get("placement", "showInFooter");
  if (inFooter !== undefined) next.showInFooter = isYes(inFooter);

  return next;
}

// --- Record → page -----------------------------------------------------------------------------------------

function toSitePage(
  kind: ContentKind,
  doc: ContentDoc,
  areas: AreaName[],
  versions: PageVersion[] = [],
): SitePage {
  const isPerson = kind === "person";
  const title = isPerson ? displayName(doc) : String(doc.title ?? "");
  const scheduled = doc.draftState?.scheduledFor;
  const seo = doc.seo as { description?: string | null } | undefined;

  const page: SitePage = {
    id: `${kind}-${doc.id}`,
    kind,
    title,
    path: isPerson
      ? `/our-people/${doc.slug}/`
      : `/practice-areas/${doc.slug}/`,
    status: scheduled
      ? "scheduled"
      : doc.status === "published"
        ? "live"
        : "draft",
    scheduledFor: scheduled ?? undefined,
    publishedAt: doc.publishedAt ?? doc.updatedAt,
    publishedBy: versions[0]?.by ?? "—",
    description: isPerson
      ? String(doc.cardBio ?? "")
      : (seo?.description ?? ""),
    sections: isPerson ? personSections(doc, areas) : practiceSections(doc),
    versions,
    hasDraft: !!doc.draftState?.hasDraft,
    raw: doc,
    fixedLayout: true,
  };

  if (isPerson) {
    const role = String(doc.role);
    page.meta = {
      group: ROLE_GROUPS[role] ?? "Associates",
      title: String(doc.jobTitle || ROLE_LABELS[role] || ""),
      areas: valueOf(page.sections, "contact", "areas") ?? "",
    };
  }
  if (page.hasDraft) {
    for (const s of page.sections) s.state = "draft";
  }
  return page;
}

// --- Reading -----------------------------------------------------------------------------------------------

/** Every record of a kind; the API gives at most 50 a page. */
async function listAll(kind: ContentKind) {
  const all: ContentDoc[] = [];
  for (let page = 1; ; page++) {
    const result = await adminJson<Page<ContentDoc>>(API_PATH[kind], {
      query: { page, pageSize: 50 },
    });
    all.push(...result.data);
    if (page >= result.meta.totalPages) break;
  }
  return all;
}

export async function listLiveContent(kind: ContentKind) {
  const [docs, areas] = await Promise.all([
    listAll(kind),
    kind === "person" ? loadAreaNames() : Promise.resolve([]),
  ]);
  return docs.map((doc) => toSitePage(kind, doc, areas));
}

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

export async function getLiveContent(id: string) {
  const { kind, path } = parseId(id);
  const [{ data }, versions, areas] = await Promise.all([
    adminJson<{ data: ContentDoc }>(path),
    versionsOf(path),
    kind === "person" ? loadAreaNames() : Promise.resolve([]),
  ]);
  return toSitePage(kind, data, areas, versions);
}

export async function getLiveContentVersionSections(id: string, n: number) {
  const { kind, path } = parseId(id);
  const doc = await getVersion<ContentDoc>(path, n);
  const areas = kind === "person" ? await loadAreaNames() : [];
  return toSitePage(kind, doc, areas).sections;
}

// --- Writing -----------------------------------------------------------------------------------------------

async function applySections(page: SitePage, sections: Section[]) {
  const doc = page.raw as ContentDoc;
  if (page.kind === "person") {
    return applyPersonSections(doc, sections, await loadAreaNames());
  }
  return applyPracticeSections(doc, sections);
}

function save(path: string, doc: ContentDoc) {
  return saveDoc<ContentDoc>(path, doc, NOT_WRITABLE, "PATCH");
}

/** Saves the sections as a draft. Saving never changes the live site. */
export async function saveLiveContentDraft(
  page: SitePage,
  sections: Section[],
) {
  const { path } = parseId(page.id);
  await save(path, await applySections(page, sections));
  return getLiveContent(page.id);
}

/** Saves (if anything changed) and publishes now, or schedules for `at`. */
export async function publishLiveContent(
  page: SitePage,
  sections: Section[] | null,
  opts: { note: string; at?: string },
) {
  const { path } = parseId(page.id);
  if (sections) await save(path, await applySections(page, sections));
  await publishDoc(path, opts);
  return getLiveContent(page.id);
}

export async function discardLiveContentDraft(page: SitePage) {
  await discardDraft(parseId(page.id).path);
  return getLiveContent(page.id);
}

export async function restoreLiveContent(page: SitePage, n: number) {
  await restoreVersion(parseId(page.id).path, n);
  return getLiveContent(page.id);
}

/** Page settings: practice areas keep a search description; a person's is their card bio. */
export async function saveLiveContentSettings(
  page: SitePage,
  settings: { title: string; description: string },
) {
  const { path } = parseId(page.id);
  const doc = structuredClone(page.raw as ContentDoc);
  if (page.kind === "person") {
    doc.cardBio = orNull(settings.description);
  } else {
    const seo = (doc.seo ?? {}) as Record<string, unknown>;
    doc.seo = {
      ...seo,
      title: orNull(settings.title),
      description: orNull(settings.description),
    };
  }
  await save(path, doc);
  return getLiveContent(page.id);
}

/** Adds a person or practice area as a draft; it goes live when published. */
export async function createLiveContent(
  kind: ContentKind,
  input: { title: string; slug: string; meta?: Record<string, string> },
) {
  let body: Record<string, unknown>;
  if (kind === "person") {
    const words = input.title.trim().split(/\s+/);
    const honorific = /^(dr|mr|mrs|ms|prof)\.?$/i.test(words[0] ?? "")
      ? words.shift()
      : null;
    const lastName = words.length > 1 ? words.pop()! : "";
    const title = input.meta?.title ?? "Associate";
    const isRole = Object.values(ROLE_LABELS).some(
      (label) => label.toLowerCase() === title.toLowerCase(),
    );
    body = {
      slug: input.slug,
      honorific,
      firstName: words.join(" "),
      lastName,
      role: isRole ? roleFromLabel(title) : "executive",
      jobTitle: isRole ? null : title,
      cardBio: orNull(input.meta?.bio ?? ""),
      practiceAreas: areaIdsFromTitles(
        input.meta?.areas ?? "",
        await loadAreaNames(),
      ),
    };
  } else {
    body = {
      slug: input.slug,
      title: input.title,
      summary: input.meta?.summary ?? "",
      featuredOnHome: input.meta?.home === "true",
    };
  }
  const { data } = await adminJson<{ data: ContentDoc }>(API_PATH[kind], {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (kind === "practice-area") areaNames = null;
  const areas = kind === "person" ? await loadAreaNames() : [];
  return toSitePage(kind, data, areas);
}
