// Insights & News posts and Careers openings against the real API.
//
// Posts: /admin/content/insights for the post itself, /admin/insights/{id}/… for the review steps (submit,
// comments, send back, approve). Openings: /admin/content/jobs. The screens keep working with the same Post and
// Opening shapes as in demo mode; the API record each one came from is kept so saving only changes what the
// screen changed.

import {
  adminJson,
  publishDoc,
  saveDoc,
  type DraftState,
  type Editable,
  type Page,
} from "@/lib/admin/api";
import type { Opening, Post, PostComment, PostType } from "@/lib/admin/posts";

type Doc = Editable & {
  slug: string;
  status: "draft" | "published";
  publishedAt: string | null;
  updatedAt: string;
  draftState: DraftState;
  [key: string]: unknown;
};

const NOT_WRITABLE = ["status", "order", "legacy", "review", "closed"];

const json = (body: unknown) => JSON.stringify(body);
const orNull = (value: string) => (value.trim() === "" ? null : value);

/** Every record under a list path; the API gives at most 50 a page. */
async function listAll<T>(path: string) {
  const all: T[] = [];
  for (let page = 1; ; page++) {
    const result = await adminJson<Page<T>>(path, {
      query: { page, pageSize: 50 },
    });
    all.push(...result.data);
    if (page >= result.meta.totalPages) break;
  }
  return all;
}

// Names for the ids records point at, loaded once.
type Named = { id: string; name: string };
const named = new Map<string, Promise<Named[]>>();

function loadNames(path: string, nameKey: string) {
  let names = named.get(path);
  if (!names) {
    names = listAll<Record<string, unknown>>(path).then((list) =>
      list.map((item) => ({
        id: String(item.id),
        name: String(item[nameKey] ?? ""),
      })),
    );
    names.catch(() => named.delete(path));
    named.set(path, names);
  }
  return names;
}

const areaNames = () => loadNames("/admin/content/practice-areas", "title");
const officeNames = () => loadNames("/admin/content/offices", "name");

const nameOf = (list: Named[], id: unknown) =>
  list.find((item) => item.id === id)?.name ?? "";

function idOf(list: Named[], name: string, what: string) {
  const wanted = name.trim().toLowerCase();
  if (!wanted) return null;
  const found = list.find((item) => item.name.toLowerCase() === wanted);
  if (!found) throw new Error(`There's no ${what} called “${name}”.`);
  return found.id;
}

function mediaName(doc: Doc, mediaId: unknown) {
  const media =
    typeof mediaId === "string" ? doc._expanded?.[mediaId] : undefined;
  if (media?.kind !== "media") return "";
  const name = media.url.split("/").pop() ?? "";
  return media.alt ? `${name} · ${media.alt}` : name;
}

// --- Posts -------------------------------------------------------------------------------------------------

const INSIGHTS = "/admin/content/insights";
const REVIEW = "/admin/insights";

const TYPES: Record<string, PostType> = {
  article: "Article",
  announcement: "Announcement",
  regulatory_update: "Regulatory update",
  event: "Event",
  gallery: "Photo gallery",
  newsletter: "Newsletter issue",
  external_publication: "External publication",
  video: "Video",
  essay: "Essay entry",
};

function apiType(type: PostType) {
  const found = Object.entries(TYPES).find(([, label]) => label === type);
  return found ? found[0] : "article";
}

function categoryFor(type: PostType): Post["category"] {
  if (type === "Event") return "Events";
  if (type === "Newsletter issue") return "Newsletters";
  if (type === "Announcement") return "News";
  return "Insights";
}

type Review = {
  state: "in_review" | "changes_requested" | "approved";
  reviewer: { id: string; name: string };
  note: string | null;
  comments: {
    id: string;
    author: { name: string };
    quote: string;
    body: string;
    createdAt: string;
    resolvedAt: string | null;
  }[];
} | null;

type Event = {
  startsAt: string | null;
  endsAt: string | null;
  venue: string | null;
  registrationUrl: string | null;
  closeRegistration: boolean;
} | null;

// The API record each post came from, by post id, for saving.
const postDocs = new Map<string, Doc>();

function toPost(doc: Doc, areas: Named[]): Post {
  postDocs.set(doc.id, doc);
  const type = TYPES[String(doc.type)] ?? "Article";
  const review = doc.review as Review;
  const event = doc.event as Event;
  const author =
    (doc.authorName as string | null) ||
    (typeof doc.author === "string" &&
    doc._expanded?.[doc.author]?.kind === "person"
      ? (doc._expanded[doc.author] as { displayName: string }).displayName
      : "");

  let status: Post["status"] = doc.status === "published" ? "live" : "draft";
  if (doc.draftState?.scheduledFor) status = "scheduled";
  if (review?.state === "in_review") status = "review";

  const comments: PostComment[] = (review?.comments ?? []).map((c) => ({
    id: c.id,
    by: c.author.name,
    at: c.createdAt,
    quote: c.quote,
    text: c.body,
    resolved: !!c.resolvedAt,
  }));

  const post: Post = {
    id: doc.id,
    title: String(doc.title ?? ""),
    type,
    category: categoryFor(type),
    areas: ((doc.practiceAreas as string[]) ?? [])
      .map((id) => nameOf(areas, id))
      .filter(Boolean),
    author,
    reviewer: review?.reviewer.name ?? "",
    status,
    date: doc.publishedAt ?? doc.updatedAt,
    scheduledFor: doc.draftState?.scheduledFor ?? undefined,
    summary: String(doc.excerpt ?? ""),
    cover: mediaName(doc, doc.coverImage),
    body: String(doc.body ?? ""),
    onHome: !!doc.featured,
    note: review?.note ?? undefined,
    comments,
  };
  if (type === "Event") {
    post.event = {
      when: event?.startsAt ?? "",
      where: event?.venue ?? "",
      registration: !!event?.registrationUrl,
      capacity: 0,
      registered: [],
    };
  }
  return post;
}

export async function listLivePosts() {
  const [docs, areas] = await Promise.all([
    listAll<Doc>(INSIGHTS),
    areaNames(),
  ]);
  return docs.map((doc) => toPost(doc, areas));
}

export async function getLivePost(id: string) {
  const [{ data }, areas] = await Promise.all([
    adminJson<{ data: Doc }>(`${INSIGHTS}/${id}`, { fresh: true }),
    areaNames(),
  ]);
  return toPost(data, areas);
}

export async function createLivePost(type: PostType) {
  const categories = await loadNames("/admin/insight-categories", "name");
  const wanted = categoryFor(type).toLowerCase();
  const category =
    categories.find((c) => c.name.toLowerCase() === wanted) ?? categories[0];
  const { data } = await adminJson<{ data: Doc }>(INSIGHTS, {
    method: "POST",
    body: json({
      title: type === "Event" ? "New event" : `New ${type.toLowerCase()}`,
      type: apiType(type),
      categories: category ? [category.id] : [],
    }),
  });
  return toPost(data, await areaNames());
}

export async function deleteLivePost(id: string) {
  await adminJson(`${INSIGHTS}/${id}`, { method: "DELETE" });
  postDocs.delete(id);
}

/** Writes the post's own fields into its record. Returns null when nothing changed. */
async function postChanges(doc: Doc, post: Post) {
  const next = structuredClone(doc);
  next.title = post.title;
  next.excerpt = orNull(post.summary);
  next.body = orNull(post.body);
  next.featured = post.onHome;
  next.type = apiType(post.type);

  const areas = await areaNames();
  next.practiceAreas = post.areas
    .map((name) => idOf(areas, name, "practice area"))
    .filter(Boolean);

  if (post.event) {
    const event = (doc.event as Event) ?? {
      startsAt: null,
      endsAt: null,
      venue: null,
      registrationUrl: null,
      closeRegistration: false,
    };
    next.event = {
      ...event,
      startsAt: post.event.when || null,
      venue: orNull(post.event.where),
    };
  }

  const fields = [
    "title",
    "excerpt",
    "body",
    "featured",
    "type",
    "practiceAreas",
    "event",
  ];
  const changed = fields.some(
    (key) => JSON.stringify(next[key]) !== JSON.stringify(doc[key]),
  );
  return changed ? next : null;
}

/** Names of the people who can review posts. */
export async function listLiveReviewers() {
  const { data } = await adminJson<{ data: { id: string; name: string }[] }>(
    `${REVIEW}/reviewers`,
  );
  return data.map((reviewer) => reviewer.name);
}

async function reviewerId(name: string) {
  const { data } = await adminJson<{ data: { id: string; name: string }[] }>(
    `${REVIEW}/reviewers`,
  );
  const found = data.find((r) => r.name === name) ?? data[0];
  if (!found) throw new Error("Nobody can review posts yet.");
  return found.id;
}

/**
 * Saves a post the way the screen changed it: its fields as a draft, new and resolved comments, then the step
 * its status moved to (submit for review, send back, approve, publish or schedule).
 */
export async function saveLivePost(id: string, patch: Partial<Post>) {
  const before = await getLivePost(id);
  const doc = postDocs.get(id)!;
  const post: Post = { ...before, ...patch };
  const path = `${INSIGHTS}/${id}`;

  const changed = await postChanges(doc, post);
  if (changed) {
    await saveDoc<Doc>(path, changed, NOT_WRITABLE, "PATCH");
  }

  for (const comment of post.comments) {
    const old = before.comments.find((c) => c.id === comment.id);
    if (!old) {
      await adminJson(`${REVIEW}/${id}/comments`, {
        method: "POST",
        body: json({ quote: comment.quote, body: comment.text }),
      });
    } else if (comment.resolved !== old.resolved) {
      await adminJson(`${REVIEW}/${id}/comments/${comment.id}`, {
        method: "PATCH",
        body: json({ resolved: comment.resolved }),
      });
    }
  }

  const from = before.status;
  const to = post.status;
  const at = post.scheduledFor ?? null;
  if (to === "review" && from !== "review") {
    await adminJson(`${REVIEW}/${id}/submit`, {
      method: "POST",
      body: json({
        reviewer: await reviewerId(post.reviewer),
        note: post.note ?? null,
      }),
    });
  } else if (to === "draft" && from === "review") {
    const open = post.comments.filter((c) => !c.resolved).length;
    await adminJson(`${REVIEW}/${id}/send-back`, {
      method: "POST",
      body: json({
        message: open
          ? `Sent back with ${open} open comment${open === 1 ? "" : "s"}.`
          : "Sent back for changes.",
      }),
    });
  } else if ((to === "live" || to === "scheduled") && from === "review") {
    await adminJson(`${REVIEW}/${id}/approve`, {
      method: "POST",
      body: json({
        at: to === "scheduled" ? at : null,
        note: null,
        notifyAuthor: true,
      }),
    });
  } else if (
    to === "scheduled" ||
    (to === "live" && (from !== "live" || changed))
  ) {
    await publishDoc(path, {
      at: to === "scheduled" ? (at ?? undefined) : undefined,
    });
  }

  return getLivePost(id);
}

// --- Careers -----------------------------------------------------------------------------------------------

const JOBS = "/admin/content/jobs";

const EMPLOYMENT: Record<string, Opening["type"]> = {
  full_time: "Full time",
  part_time: "Part time",
  contract: "One year",
  internship: "Internship",
  nysc: "NYSC",
};

const jobDocs = new Map<string, Doc>();

function toOpening(doc: Doc, areas: Named[], offices: Named[]): Opening {
  jobDocs.set(doc.id, doc);
  let status: Opening["status"] = "draft";
  if (doc.status === "published") status = doc.closed ? "closed" : "open";

  const apply =
    doc.applyBy === "form"
      ? String(doc.applyUrl ?? "")
      : String(doc.applyEmail ?? "");

  return {
    id: doc.id,
    title: String(doc.title ?? ""),
    office: (nameOf(offices, doc.office) || "Lagos") as Opening["office"],
    area: nameOf(areas, doc.practiceArea),
    type: EMPLOYMENT[String(doc.employmentType)] ?? "Full time",
    closes: String(doc.closingDate ?? ""),
    autoClose: !!doc.autoClose,
    status,
    about: String(doc.description ?? ""),
    need: String(doc.requirements ?? ""),
    apply,
  };
}

async function openingBody(o: Opening) {
  const [areas, offices] = await Promise.all([areaNames(), officeNames()]);
  const employment =
    Object.entries(EMPLOYMENT).find(([, label]) => label === o.type)?.[0] ??
    "full_time";
  const isUrl = /^https?:\/\//.test(o.apply.trim());
  const email = /[^\s<>]+@[^\s<>]+\.[a-z]+/i.exec(o.apply)?.[0] ?? null;
  return {
    title: o.title,
    office: idOf(offices, o.office, "office"),
    practiceArea: idOf(areas, o.area, "practice area"),
    employmentType: employment,
    closingDate: o.closes || null,
    autoClose: o.autoClose,
    description: o.about,
    requirements: orNull(o.need),
    applyBy: isUrl ? "form" : "email",
    applyUrl: isUrl ? o.apply.trim() : null,
    applyEmail: isUrl ? null : email,
  };
}

export async function listLiveOpenings() {
  const [docs, areas, offices, noOpenings] = await Promise.all([
    listAll<Doc>(JOBS),
    areaNames(),
    officeNames(),
    getNoOpeningsText(),
  ]);
  return {
    openings: docs.map((doc) => toOpening(doc, areas, offices)),
    noOpenings,
  };
}

/** Creates the opening if it's new, saves its fields, then opens (publishes), closes or leaves it a draft. */
export async function saveLiveOpening(o: Opening) {
  const body = await openingBody(o);
  const existing = jobDocs.get(o.id);
  let doc: Doc;
  if (existing) {
    doc = await saveDoc<Doc>(
      `${JOBS}/${o.id}`,
      { ...existing, ...body },
      NOT_WRITABLE,
      "PATCH",
    );
  } else {
    const created = await adminJson<{ data: Doc }>(JOBS, {
      method: "POST",
      body: json(body),
    });
    doc = created.data;
  }
  const path = `${JOBS}/${doc.id}`;

  if (o.status === "open") {
    if (doc.isOpen === false) {
      doc = await saveDoc<Doc>(
        path,
        { ...doc, isOpen: true },
        NOT_WRITABLE,
        "PATCH",
      );
    }
    await publishDoc(path);
  } else if (o.status === "closed" && doc.status === "published") {
    // "Close role now": the job stays published, marked closed.
    await saveDoc<Doc>(path, { ...doc, isOpen: false }, NOT_WRITABLE, "PATCH");
    await publishDoc(path);
  }

  const [areas, offices] = await Promise.all([areaNames(), officeNames()]);
  const { data } = await adminJson<{ data: Doc }>(path, { fresh: true });
  return toOpening(data, areas, offices);
}

// The "no openings" text lives on the Careers page, in the jobs section's empty state.

type PageDoc = Editable & Record<string, unknown>;

async function careersPage() {
  const { data } = await adminJson<{ data: PageDoc }>("/admin/pages/careers", {
    fresh: true,
  });
  const key = Object.keys(data).find((k) => {
    const value = data[k];
    return !!value && typeof value === "object" && "emptyState" in value;
  });
  return { doc: data, key };
}

const htmlToText = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .trim();

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function getNoOpeningsText() {
  const { doc, key } = await careersPage().catch(() => ({
    doc: null,
    key: undefined,
  }));
  if (!doc || !key) return "";
  const section = doc[key] as { emptyState: { body?: string } | null };
  return htmlToText(section.emptyState?.body ?? "");
}

export async function saveLiveNoOpenings(text: string) {
  const { doc, key } = await careersPage();
  if (!key)
    throw new Error("The Careers page has no jobs section to put this in.");
  const section = doc[key] as { emptyState: Record<string, unknown> | null };
  const body = text
    .split(/\n{2,}/)
    .map((para) => `<p>${escape(para.trim())}</p>`)
    .join("");
  const next = structuredClone(doc);
  (next[key] as typeof section).emptyState = {
    title: "No openings right now",
    ctaLabel: "Send your CV",
    email: null,
    ...section.emptyState,
    body,
  };
  await saveDoc("/admin/pages/careers", next, ["key"]);
  await publishDoc("/admin/pages/careers", { note: "No-openings text" });
}
