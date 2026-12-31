// Insights & News: posts, the category list and topics.
//
// Posts come from /admin/content/insights; unpublishing, duplicates and bulk changes from /admin/insights. In demo
// mode the same records live in memory, so the screens behave the same either way.

import {
  adminJson,
  clearAdminCache,
  publishDoc,
  saveDoc,
  type DraftState,
  type Editable,
  type Page,
} from "@/lib/admin/api";
import { livePosts, publicData } from "@/lib/admin/demo-live";
import { DEMO, daysAgo, demoDelay, demoId } from "@/lib/admin/demo";
import { listAreas, listPeople } from "@/lib/admin/directory";
import type { FieldDef, FieldRef } from "@/lib/admin/fields";

// --- Types of post -----------------------------------------------------------------------------------------

export const POST_TYPES = {
  article: ["Article", "A long read by one of our lawyers"],
  announcement: ["Announcement", "Firm news: hires, promotions, rankings"],
  regulatory_update: ["Regulatory update", "A short note on a new law or rule"],
  event: ["Event", "A date, a place and a registration link"],
  gallery: ["Photo gallery", "Photos from an event, with captions"],
  newsletter: ["Newsletter issue", "The PDF, and what's in this issue"],
  external_publication: [
    "External publication",
    "Links to a piece we wrote elsewhere",
  ],
  video: ["Video", "A YouTube or Vimeo video with notes"],
  essay: ["Essay entry", "An entry to the annual essay competition"],
} as const;
export type PostType = keyof typeof POST_TYPES;

/** The fields each type of post has on top of the title, text, cover and summary. */
export const TYPE_FIELDS: Partial<Record<PostType, FieldDef[]>> = {
  event: [
    { key: "event.startsAt", label: "Starts (Lagos time)", type: "datetime" },
    { key: "event.endsAt", label: "Ends (Lagos time)", type: "datetime" },
    { key: "event.venue", label: "Place", type: "text", max: 300 },
    {
      key: "event.registrationUrl",
      label: "Registration link",
      type: "text",
      hint: "Paste the address of the form people sign up on.",
    },
    {
      key: "event.closeRegistration",
      label: "Hide the link once the event is past",
      type: "toggle",
    },
  ],
  announcement: [
    {
      key: "linkedPerson",
      label: "Who it's about",
      type: "pick",
      from: "people",
      single: true,
      hint: "Shows their profile card on the post.",
    },
  ],
  gallery: [
    { key: "gallery", label: "Photos", type: "images", limit: 40 },
    {
      key: "linkedPost",
      label: "The event these are from",
      type: "pick",
      from: "posts",
      single: true,
    },
  ],
  newsletter: [
    {
      key: "newsletter.issue",
      label: "Issue",
      type: "text",
      max: 60,
      hint: "For example December 2026.",
    },
    { key: "newsletter.contents", label: "In this issue", type: "list" },
    { key: "document", label: "The PDF", type: "document" },
  ],
  external_publication: [
    {
      key: "publication.publisher",
      label: "Where it appeared",
      type: "text",
      max: 120,
      hint: "For example ICLG.",
    },
    { key: "externalUrl", label: "Link to it", type: "text" },
    { key: "document", label: "PDF", type: "document" },
    {
      key: "publication.shareDocument",
      label: "The publisher lets us share the PDF",
      type: "toggle",
      hint: "When off, only the link shows.",
    },
  ],
  video: [
    {
      key: "videoUrl",
      label: "Video link",
      type: "text",
      hint: "Paste the YouTube or Vimeo address.",
    },
  ],
  regulatory_update: [
    {
      key: "linkedPost",
      label: "The post this updates",
      type: "pick",
      from: "posts",
      single: true,
    },
  ],
};

export const SEO_FIELDS: FieldDef[] = [
  {
    key: "seo.title",
    label: "Title in search results",
    type: "text",
    max: 200,
    hint: "Leave empty to use the post's title.",
  },
  {
    key: "seo.description",
    label: "Description in search results",
    type: "long",
    max: 400,
    hint: "Leave empty to use the summary.",
  },
  {
    key: "seo.ogImage",
    label: "Picture when shared",
    type: "image",
    hint: "Leave empty to use the cover.",
  },
];

// Empty versions of the parts that only some types have; the API wants every key when the part is there.
const TYPE_PARTS: Record<string, [PostType, Record<string, unknown>]> = {
  event: [
    "event",
    {
      startsAt: null,
      endsAt: null,
      venue: null,
      registrationUrl: null,
      closeRegistration: true,
    },
  ],
  newsletter: ["newsletter", { issue: null, contents: [] }],
  publication: [
    "external_publication",
    { publisher: null, shareDocument: false },
  ],
};

// --- Records -----------------------------------------------------------------------------------------------

export type CoAuthor = {
  person: string | null;
  name: string | null;
  photo: string | null;
};
export type Post = Editable & {
  slug: string;
  status: "draft" | "published";
  publishedAt: string | null;
  updatedAt: string;
  draftState: DraftState;
  title: string;
  excerpt: string | null;
  body: string | null;
  type: PostType;
  categories: string[];
  practiceAreas: string[];
  /** Topic ids, beside the practice areas. */
  topics: string[];
  author: string | null;
  authorName: string | null;
  authorPhoto: string | null;
  coAuthors: CoAuthor[];
  coverImage: string | null;
  showOnHome: boolean;
  [key: string]: unknown;
};

export type PostStage = "live" | "draft" | "scheduled";

/** Where a post stands, for its pill. */
export function stageOf(post: Post): PostStage {
  if (post.draftState?.scheduledFor) return "scheduled";
  return post.status === "published" ? "live" : "draft";
}

/** The date that matters for a post: when it goes live, went live, or was last changed. */
export function dateOf(post: Post) {
  return post.draftState?.scheduledFor ?? post.publishedAt ?? post.updatedAt;
}

/** Who wrote it, in words. `names` are people by id. */
export function authorText(post: Post, names: Record<string, FieldRef>) {
  if (post.authorName) return post.authorName;
  if (!post.author) return "S.P.A. Ajibade & Co.";
  return names[post.author]?.name ?? "A lawyer on the site";
}

// --- The list ----------------------------------------------------------------------------------------------

export type PostQuery = {
  q?: string;
  /** "all", a stage, "untagged" (no practice area and no topic), or "category:<key>". */
  filter: string;
  area?: string;
  topic?: string;
  page: number;
};
export type PostPage = { posts: Post[]; total: number; pages: number };

const INSIGHTS = "/admin/content/insights";
const ACTIONS = "/admin/insights";
const PAGE_SIZE = 25;
const json = (body: unknown) => JSON.stringify(body);

function apiFilter(filter: string): Record<string, string> {
  if (filter === "draft") return { status: "draft" };
  if (filter === "scheduled") return { scheduled: "true" };
  if (filter === "untagged") return { untagged: "true" };
  if (filter.startsWith("category:")) return { category: filter.slice(9) };
  return {};
}

export async function listPosts(query: PostQuery): Promise<PostPage> {
  if (DEMO) return demoList(query);
  const result = await adminJson<Page<Post>>(INSIGHTS, {
    query: {
      ...apiFilter(query.filter),
      q: query.q?.trim() || undefined,
      practiceArea: query.area || undefined,
      topic: query.topic || undefined,
      page: query.page,
      pageSize: PAGE_SIZE,
    },
  });
  return {
    posts: result.data,
    total: result.meta.total,
    pages: result.meta.totalPages,
  };
}

/** How many posts each filter chip has. */
export async function countPosts() {
  const count = async (filter: string) => {
    if (DEMO) return (await demoList({ filter, page: 1 })).total;
    const { meta } = await adminJson<Page<Post>>(INSIGHTS, {
      query: { ...apiFilter(filter), page: 1, pageSize: 1 },
    });
    return meta.total;
  };
  const [all, draft, scheduled, untagged] = await Promise.all([
    count("all"),
    count("draft"),
    count("scheduled"),
    count("untagged"),
  ]);
  return { all, draft, scheduled, untagged };
}

/** Posts for the calendar: everything scheduled, the drafts, and the latest published ones. */
export async function listCalendarPosts(): Promise<Post[]> {
  if (DEMO) {
    await loadLivePosts();
    return demoPosts.slice(0, 80);
  }
  const read = async (query: Record<string, string | number>) => {
    const { data } = await adminJson<Page<Post>>(INSIGHTS, {
      query: { pageSize: 50, page: 1, ...query },
    });
    return data;
  };
  const lists = await Promise.all([
    read({ scheduled: "true" }),
    read({ status: "draft" }),
    read({ status: "published" }),
    read({ status: "published", page: 2 }),
  ]);
  return [...new Map(lists.flat().map((post) => [post.id, post])).values()];
}

// --- One post ----------------------------------------------------------------------------------------------

export async function getPost(id: string): Promise<Post | null> {
  if (DEMO) {
    await loadLivePosts();
    const found = demoPosts.find((p) => p.id === id);
    if (found) await loadLiveBody(found);
    return demoChange(id, () => {});
  }
  const { data } = await adminJson<{ data: Post }>(`${INSIGHTS}/${id}`, {
    fresh: true,
  });
  return withTypeParts(data);
}

/** Gives a post the empty parts its type needs, and takes away the ones it doesn't. */
export function withTypeParts(post: Post): Post {
  const next: Post = { ...post };
  for (const [key, [type, blank]] of Object.entries(TYPE_PARTS)) {
    if (post.type !== type) next[key] = null;
    else next[key] = { ...blank, ...(post[key] as object | null) };
  }
  if (post.type !== "announcement") next.linkedPerson = null;
  if (post.type !== "video") next.videoUrl = null;
  return next;
}

const FIRST_TITLES: Partial<Record<PostType, string>> = {
  event: "New event",
  video: "New video",
};

const USUAL_CATEGORY: Partial<Record<PostType, string>> = {
  announcement: "firm_news",
  event: "events",
  gallery: "events",
  newsletter: "firm_news",
  regulatory_update: "regulatory_updates",
};

export async function createPost(
  type: PostType,
  categories: Category[],
  videoUrl: string | null = null,
): Promise<Post> {
  // Every post needs a category, so it starts in the one that fits its type.
  const category =
    categories.find((c) => c.key === USUAL_CATEGORY[type]) ??
    categories.find((c) => c.key === "articles") ??
    categories[0];
  const body = {
    title: FIRST_TITLES[type] ?? `New ${POST_TYPES[type][0].toLowerCase()}`,
    type,
    categories: category ? [category.key] : [],
    ...(type === "video" ? { videoUrl } : {}),
  };
  if (DEMO) {
    await demoDelay();
    const post = samplePost({ ...body, status: "draft", publishedAt: null });
    demoPosts = [post, ...demoPosts];
    return post;
  }
  const { data } = await adminJson<{ data: Post }>(INSIGHTS, {
    method: "POST",
    body: json(body),
  });
  return data;
}

const NOT_WRITABLE = ["status", "order", "legacy", "format"];

/** Saves the post as a draft; a live post keeps showing the published version until it's published again. */
export async function savePost(post: Post): Promise<Post> {
  if (DEMO) {
    return demoChange(post.id, (saved) => {
      Object.assign(saved, post);
      saved.draftState = { ...saved.draftState, hasDraft: true };
    });
  }
  const saved = await saveDoc<Post>(
    `${INSIGHTS}/${post.id}`,
    withTypeParts(post),
    NOT_WRITABLE,
    "PATCH",
  );
  return withTypeParts(saved);
}

/** Publishes now, or at a time. */
export async function publishPost(id: string, at?: string) {
  if (DEMO) return demoPublish(id, at);
  await publishDoc(`${INSIGHTS}/${id}`, { at });
  return getPost(id);
}

/** Keeps the changes, but they no longer go live by themselves. */
export async function cancelSchedule(id: string) {
  if (DEMO) {
    return demoChange(id, (post) => {
      post.draftState = { ...post.draftState, scheduledFor: null };
    });
  }
  await adminJson(`${INSIGHTS}/${id}/schedule`, { method: "DELETE" });
  return getPost(id);
}

export async function discardPostChanges(id: string) {
  if (DEMO) {
    return demoChange(id, (post) => {
      post.draftState = { ...post.draftState, hasDraft: false };
    });
  }
  await adminJson(`${INSIGHTS}/${id}/draft`, { method: "DELETE" });
  return getPost(id);
}

export async function deletePost(id: string) {
  if (DEMO) {
    await demoDelay();
    demoPosts = demoPosts.filter((post) => post.id !== id);
    return;
  }
  await adminJson(`${INSIGHTS}/${id}`, { method: "DELETE" });
}

export type UnpublishChoice = {
  redirect: "listing" | "post" | "none";
  redirectTo?: string;
  removeFromFeatured: boolean;
  removeFromProfile: boolean;
};
export async function unpublishPost(id: string, choice: UnpublishChoice) {
  if (DEMO) {
    return demoChange(id, (post) => {
      post.status = "draft";
    });
  }
  await adminJson(`${ACTIONS}/${id}/unpublish`, {
    method: "POST",
    body: json(choice),
  });
  clearAdminCache();
  return getPost(id);
}

export type Duplicate = {
  post: { id: string; title: string };
  publishedAt: string | null;
  similarTitle: boolean;
};

/** Live posts this one may repeat, shown before it's published. */
export async function findDuplicates(id: string): Promise<Duplicate[]> {
  if (DEMO) return [];
  const { data } = await adminJson<{ data: Duplicate[] }>(
    `${ACTIONS}/${id}/duplicates`,
    { fresh: true },
  );
  return data;
}

// --- Many posts at once ------------------------------------------------------------------------------------

export type BulkChange =
  | {
      action: "add_practice_area" | "remove_practice_area";
      practiceArea: string;
    }
  | { action: "add_topic" | "remove_topic"; topic: string }
  | { action: "set_category"; category: string }
  | { action: "unpublish" };

export async function changePosts(ids: string[], change: BulkChange) {
  if (DEMO) {
    for (const id of ids) {
      await demoChange(id, (post) => {
        if (change.action === "unpublish") post.status = "draft";
        if (change.action === "set_category") {
          post.categories = [change.category];
        }
        if (change.action === "add_practice_area") {
          post.practiceAreas = [...post.practiceAreas, change.practiceArea];
        }
        if (change.action === "remove_practice_area") {
          post.practiceAreas = post.practiceAreas.filter(
            (area) => area !== change.practiceArea,
          );
        }
        if (change.action === "add_topic" && !post.topics.includes(change.topic)) {
          post.topics = [...post.topics, change.topic];
        }
        if (change.action === "remove_topic") {
          post.topics = post.topics.filter((topic) => topic !== change.topic);
        }
      });
    }
    return ids.length;
  }
  const { data } = await adminJson<{ data: { updated: number } }>(
    `${ACTIONS}/bulk`,
    { method: "POST", body: json({ ids, ...change }) },
  );
  clearAdminCache();
  return data.updated;
}

// --- Categories --------------------------------------------------------------------------------------------

export type Category = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  showInMenu: boolean;
  /** Built in: can be renamed but not removed. */
  system: boolean;
  postCount: number;
};
export type CategoryInput = Pick<
  Category,
  "name" | "description" | "showInMenu"
>;

const CATEGORIES = "/admin/insight-categories";

const sampleCategory = (key: string, name: string): Category => ({
  id: key,
  key,
  name,
  description: null,
  showInMenu: true,
  system: true,
  postCount: 0,
});
let demoCategories = [
  sampleCategory("insights", "Insights"),
  sampleCategory("articles", "Articles"),
  sampleCategory("firm_news", "Firm News"),
  sampleCategory("regulatory_updates", "Regulatory Updates"),
  sampleCategory("events", "Events"),
];

export async function listCategories(): Promise<Category[]> {
  if (DEMO) {
    await loadLivePosts();
    return demoCategories.map((category) => ({
      ...category,
      postCount: demoPosts.filter((p) => p.categories.includes(category.key))
        .length,
    }));
  }
  const { data } = await adminJson<{ data: Category[] }>(CATEGORIES);
  return data;
}

/** Adds a category, or changes the one with this id. Live at once. */
export async function saveCategory(id: string | null, input: CategoryInput) {
  if (DEMO) {
    const key = input.name.toLowerCase().replace(/\W+/g, "_");
    demoCategories = id
      ? demoCategories.map((c) => (c.id === id ? { ...c, ...input } : c))
      : [
          ...demoCategories,
          { ...sampleCategory(key, ""), ...input, system: false },
        ];
    return;
  }
  await adminJson(id ? `${CATEGORIES}/${id}` : CATEGORIES, {
    method: id ? "PATCH" : "POST",
    body: json(input),
  });
}

export async function orderCategories(ids: string[]) {
  if (DEMO) {
    demoCategories = ids.map((id) => demoCategories.find((c) => c.id === id)!);
    return;
  }
  await adminJson(`${CATEGORIES}/order`, {
    method: "PUT",
    body: json({ ids }),
  });
}

export async function deleteCategory(id: string) {
  if (DEMO) {
    demoCategories = demoCategories.filter((c) => c.id !== id);
    return;
  }
  await adminJson(`${CATEGORIES}/${id}`, { method: "DELETE" });
}

// --- Topics ------------------------------------------------------------------------------------------------

export type Topic = {
  id: string;
  name: string;
  slug: string;
  postCount: number;
};

const TOPICS = "/admin/topics";

const slugOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

let demoTopics: Topic[] = ["Data protection", "Energy transition", "Fintech"].map(
  (name) => ({ id: slugOf(name), name, slug: slugOf(name), postCount: 0 }),
);

export async function listTopics(): Promise<Topic[]> {
  if (DEMO) {
    await loadLivePosts();
    return demoTopics.map((topic) => ({
      ...topic,
      postCount: demoPosts.filter((p) => p.topics.includes(topic.id)).length,
    }));
  }
  const { data } = await adminJson<{ data: Topic[] }>(TOPICS);
  return data;
}

/** Adds a topic, or renames the one with this id. Live at once. */
export async function saveTopic(id: string | null, name: string) {
  if (DEMO) {
    const isTaken = demoTopics.some(
      (t) => t.id !== id && t.name.toLowerCase() === name.toLowerCase(),
    );
    if (isTaken) throw new Error("There's already a topic with that name.");
    const slug = slugOf(name);
    demoTopics = id
      ? demoTopics.map((t) => (t.id === id ? { ...t, name, slug } : t))
      : [...demoTopics, { id: demoId(), name, slug, postCount: 0 }];
    return;
  }
  await adminJson(id ? `${TOPICS}/${id}` : TOPICS, {
    method: id ? "PATCH" : "POST",
    body: json({ name }),
  });
}

export async function orderTopics(ids: string[]) {
  if (DEMO) {
    demoTopics = ids.map((id) => demoTopics.find((t) => t.id === id)!);
    return;
  }
  await adminJson(`${TOPICS}/order`, { method: "PUT", body: json({ ids }) });
}

/** Deletes a topic and takes it off every post that has it. */
export async function deleteTopic(id: string) {
  if (DEMO) {
    demoTopics = demoTopics.filter((t) => t.id !== id);
    for (const post of demoPosts) {
      post.topics = post.topics.filter((topic) => topic !== id);
    }
    return;
  }
  await adminJson(`${TOPICS}/${id}`, { method: "DELETE" });
  clearAdminCache();
}

// --- Guest authors -----------------------------------------------------------------------------------------

export type GuestAuthor = {
  id: string;
  name: string;
  organisation: string | null;
  photo: string | null;
  /** The profile they were linked to, once they joined the firm. */
  person: string | null;
  posts: number;
};

const GUESTS = "/admin/guest-authors";
let demoGuests: GuestAuthor[] = [
  {
    id: "g-1",
    name: "Prof. Amina Yusuf",
    organisation: "University of Lagos",
    photo: null,
    person: null,
    posts: 2,
  },
];

export async function listGuestAuthors(): Promise<GuestAuthor[]> {
  if (DEMO) return demoGuests;
  const { data } = await adminJson<{ data: GuestAuthor[] }>(GUESTS);
  return data;
}

export async function addGuestAuthor(input: {
  name: string;
  organisation: string | null;
  photo: string | null;
}): Promise<GuestAuthor> {
  if (DEMO) {
    const guest = { ...input, id: demoId(), person: null, posts: 0 };
    demoGuests = [...demoGuests, guest];
    return guest;
  }
  const { data } = await adminJson<{ data: GuestAuthor }>(GUESTS, {
    method: "POST",
    body: json(input),
  });
  return data;
}

/** They joined the firm: links them to their profile. Their posts keep the byline they have. */
export async function linkGuestAuthor(id: string, person: string) {
  if (DEMO) {
    demoGuests = demoGuests.map((g) => (g.id === id ? { ...g, person } : g));
    return;
  }
  await adminJson(`${GUESTS}/${id}/link`, {
    method: "POST",
    body: json({ person }),
  });
}

/** People and practice areas by id, for names in the list. */
export async function listNames() {
  const [people, areas] = await Promise.all([listPeople(), listAreas()]);
  const names: Record<string, FieldRef> = {};
  for (const person of people) names[person.id] = { name: person.name };
  for (const area of areas) names[area.id] = { name: area.title };
  return names;
}

/** A first summary from the opening paragraph, cut at a whole word. */
export function suggestSummary(post: Pick<Post, "title" | "body">) {
  const paragraphs = (post.body ?? "")
    .replace(/<h\d[^>]*>.*?<\/h\d>/gis, "")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .split("\n")
    .map((text) => text.replace(/\s+/g, " ").trim());
  const first = paragraphs.find((text) => text.length > 40) ?? "";
  if (first.length <= 200) return first;
  return `${first.slice(0, 200).replace(/\s+\S*$/, "")}…`;
}

const TEMPLATE_PLACEHOLDER = "[Opening paragraph:";

export function hasTemplateBody(post: Pick<Post, "body">) {
  return (post.body ?? "").includes(TEMPLATE_PLACEHOLDER);
}

// --- Demo records ------------------------------------------------------------------------------------------

const SAMPLE_BODY =
  "<p>[Opening paragraph: what has changed, who it affects and from when.]</p><h2>[Subheading: what the new rules say]</h2><p>[Second paragraph: the key provisions, with section numbers.]</p><h2>What to do now</h2><p>[Practical steps for clients.]</p>";

function samplePost(values: Partial<Post>): Post {
  const post = {
    id: demoId(),
    revision: 1,
    slug: "sample",
    status: "published",
    publishedAt: daysAgo(30),
    updatedAt: daysAgo(0),
    draftState: {
      hasDraft: false,
      savedAt: null,
      savedBy: null,
      scheduledFor: null,
    },
    title: "",
    excerpt: null,
    body: SAMPLE_BODY,
    type: "article",
    categories: ["articles"],
    practiceAreas: [],
    topics: [],
    author: "6abbcc2411fbbe763d07aea9",
    authorName: null,
    authorPhoto: null,
    coAuthors: [],
    coverImage: null,
    gallery: [],
    showOnHome: false,
    seo: { title: null, description: null, ogImage: null },
    ...values,
  } as Post;
  return withTypeParts(post);
}

let demoPosts: Post[] = [
  samplePost({
    title: "[New tax article title]",
    status: "draft",
    publishedAt: null,
    practiceAreas: ["6abbcc2311fbbe763d07aea3"],
    author: "6ac69e99b2127f8383cf1077",
  }),
  samplePost({
    title: "[Draft: Finance Act 2026 explained]",
    status: "draft",
    publishedAt: null,
    type: "regulatory_update",
    categories: ["regulatory_updates"],
    practiceAreas: ["6abbcc2311fbbe763d07aea3"],
    author: "6ac69e99b2127f8383cf1077",
  }),
  samplePost({
    title: "[Scheduled: Arbitration week recap]",
    status: "draft",
    publishedAt: null,
    type: "announcement",
    categories: ["firm_news"],
    practiceAreas: ["6abbcc2311fbbe763d07ae9b"],
    draftState: {
      hasDraft: true,
      savedAt: daysAgo(0),
      savedBy: null,
      scheduledFor: daysAgo(-3, 9),
    },
  }),
];

/** Live post types the admin knows; anything else reads as an article. */
const liveType = (type: string): PostType => (type in POST_TYPES ? (type as PostType) : "article");

/**
 * Demo mode: every post on the live site (published, newest first) after the sample drafts that show
 * drafts and scheduling. Read once; the text of a post is read when it's opened.
 */
let livePostsLoaded: Promise<void> | null = null;
function loadLivePosts() {
  livePostsLoaded ??= livePosts().then((live) => {
    if (!live?.length) return;
    const samples: Post[] = [];
    const published = live.map((item) => {
      const person = item.author?.type === "person" ? item.author.person : null;
      const post = samplePost({
        id: item.id,
        slug: item.slug,
        title: item.title,
        excerpt: item.excerpt,
        body: null,
        type: liveType(item.type),
        categories: item.categories ?? [],
        practiceAreas: (item.practiceAreas ?? []).map((area) => area.id),
        author: person?.id ?? null,
        authorName: person ? null : (item.author?.name ?? null),
        publishedAt: item.publishedAt,
        updatedAt: item.publishedAt,
        showOnHome: !!item.featured,
        coverImage: item.coverImage?.url ?? null,
      });
      if (item.coverImage?.url) {
        post._expanded = {
          // The small copy: the originals are too big to show quickly.
          [item.coverImage.url]: {
            kind: "media",
            url: item.coverImage.sizes?.md ?? item.coverImage.url,
            alt: item.coverImage.alt ?? item.title,
          },
        };
      }
      return post;
    });
    demoPosts = [...samples, ...published];
  });
  return livePostsLoaded;
}

/** The text of a live post, read the first time it's opened. */
async function loadLiveBody(post: Post) {
  if (post.body !== null || post.slug === "sample") return;
  const full = await publicData<{ body?: string | null }>(`/insights/${encodeURIComponent(post.slug)}`);
  post.body = full?.body ?? "";
}

async function demoList(query: PostQuery): Promise<PostPage> {
  await loadLivePosts();
  await demoDelay();
  const needle = (query.q ?? "").toLowerCase();
  const posts = demoPosts.filter((post) => {
    if (!post.title.toLowerCase().includes(needle)) return false;
    if (query.area && !post.practiceAreas.includes(query.area)) return false;
    if (query.topic && !post.topics.includes(query.topic)) return false;
    if (query.filter === "all") return true;
    if (query.filter === "untagged") {
      return !post.practiceAreas.length && !post.topics.length;
    }
    if (query.filter.startsWith("category:")) {
      return post.categories.includes(query.filter.slice(9));
    }
    if (query.filter === "draft") return post.status === "draft";
    return stageOf(post) === query.filter;
  });
  const page = Math.max(1, query.page || 1);
  return {
    posts: structuredClone(posts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)),
    total: posts.length,
    pages: Math.max(1, Math.ceil(posts.length / PAGE_SIZE)),
  };
}

async function demoChange(id: string, change: (post: Post) => void) {
  await demoDelay();
  const post = demoPosts.find((p) => p.id === id);
  if (!post) throw new Error("That post no longer exists.");
  change(post);
  return structuredClone(withTypeParts(post));
}

function demoPublish(id: string, at?: string) {
  return demoChange(id, (post) => {
    if (!at) {
      post.status = "published";
      post.publishedAt ??= new Date().toISOString();
    }
    post.draftState = {
      ...post.draftState,
      hasDraft: !!at,
      scheduledFor: at ?? null,
    };
  });
}
