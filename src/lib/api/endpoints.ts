import "server-only";
import { cache } from "react";
import { z } from "zod";
import { unstable_cache } from "next/cache";
import { ALL_CONTENT_TAG, apiGet, apiList, ApiNotFoundError, REVALIDATE_SECONDS } from "./client";
import { CURATED_PUBLICATIONS } from "@/lib/curated-publications";
import { matchesInsightSearch } from "@/lib/insights-index";
import { BUILT_IN_STORIES, RESPONSIBLE_BUSINESS_STORY_SLUG } from "@/lib/mock/csr-stories";
import { withAwardOverrides } from "@/lib/award-overrides";
import {
  InsightCard,
  TopicRef,
  CustomPage,
  InsightCategory,
  InsightDetail,
  LegalPageSchema,
  RedirectTarget,
  JobSchema,
  OfficeSchema,
  PageSchemas,
  PersonDetail,
  PersonRole,
  PersonSummary,
  PracticeAreaCard,
  PracticeAreaDetail,
  RecognitionDirectoryPage,
  SiteSchema,
  StoryCard,
  StoryDetail,
  type PageKey,
  type PageOf,
} from "./schemas";

// React.cache dedupes identical calls within one render (layout + page + metadata).

const DIRECTORY_PERSON_ORDER = [
  "babatunde-ajibade",
  "john-onyido",
  "kolawole-mayomi",
  "bolaji-gabari",
  "peter-olalere",
  "moruf-sowunmi",
  "magnus-ejelonu",
  "emmanuel-bassey",
  "david-essien",
  "damilola-akinsanya",
  "opeyemi-c-ojebode",
  "mindy-okibe",
  "maryam-abdulsalam",
  "ahmad-oluwanishola-dasuki",
  "idorenyin-ekpenyong",
  "adedolapo-akano",
  "attah-akejelu",
  "becky-nwaroh",
  "clement-afolabi",
  "tolulope-adeyemi",
  "chidumebi-nwosu",
  "chisom-ofoma",
  "hilda-okoduwa",
  "oluchi-ogbodo",
  "mary-ojo",
  "florence-onagoruwa",
  "abasiekeme-okon",
  "faruq-anifowose",
  "oluwabusayomi-elujoba",
  "oreoluwa-adejumo",
  "ayanfeoluwa-aina",
  "albright-ehimze",
  "yewande-shoyemi",
];
const DIRECTORY_PERSON_ORDER_BY_SLUG = new Map(DIRECTORY_PERSON_ORDER.map((slug, index) => [slug, index]));

export const getSite = cache(() => apiGet("/site", SiteSchema, { tags: ["site"] }));

export const getPage = cache(<K extends PageKey>(key: K): Promise<PageOf<K>> =>
  apiGet(`/pages/${key}`, PageSchemas[key] as z.ZodTypeAny, { tags: [`page:${key}`] }),
);

export const getPracticeAreas = cache(() =>
  apiList("/practice-areas", PracticeAreaCard, { tags: ["practice-areas"] }).then((r) => r.data),
);

export const getPracticeArea = cache((slug: string) =>
  apiGet(`/practice-areas/${encodeURIComponent(slug)}`, PracticeAreaDetail, {
    tags: ["practice-areas", `practice-area:${slug}`],
  }),
);

export const getPeople = cache(
  async (params: { role?: string; practiceArea?: string; sort?: "seniority" | "name_asc" | "name_desc"; page?: number; pageSize?: number }) => {
    // Fetch every page so the directory can show a whole tab at once (pageSize: Infinity).
    const fetchPage = (page: number) =>
      apiList("/people", PersonSummary, { query: { ...params, page, pageSize: 50 }, tags: ["people"] });
    const first = await fetchPage(1);
    const rest = await Promise.all(Array.from({ length: Math.max(0, (first.meta?.totalPages ?? 1) - 1) }, (_, i) => fetchPage(i + 2)));
    const fetched = [first, ...rest].flatMap((r) => r.data);
    // Name sorts keep the API's order. Seniority: group by role here so a role corrected in lib/person-overrides
    // lands in its group (Associates before Trainee Associates). Associate levels are alphabetical within each
    // role; partners and management keep the API's seniority order (the sort is stable).
    const rank = (p: Pick<PersonSummary, "role">) => PersonRole.options.indexOf(p.role);
    const sortName = (p: PersonSummary) => p.displayName.replace(/^(Dr|Mr|Mrs|Ms|Prof)\.?\s+/i, "");
    const all = params.sort && params.sort !== "seniority" ? fetched : fetched
      .sort(
        (a, b) =>
          (DIRECTORY_PERSON_ORDER_BY_SLUG.get(a.slug) ?? Number.MAX_SAFE_INTEGER) -
            (DIRECTORY_PERSON_ORDER_BY_SLUG.get(b.slug) ?? Number.MAX_SAFE_INTEGER) ||
          rank(a) - rank(b) ||
          (rank(a) >= rank({ role: "senior_associate" }) ? sortName(a).localeCompare(sortName(b), "en", { sensitivity: "base" }) : 0),
      );
    const pageSize = params.pageSize ?? 15;
    const page = params.page ?? 1;
    return {
      data: all.slice((page - 1) * pageSize, page * pageSize),
      meta: { page, pageSize, total: all.length, totalPages: Math.max(1, Math.ceil(all.length / pageSize)) },
    };
  },
);

export const getPerson = cache((slug: string) =>
  apiGet(`/people/${encodeURIComponent(slug)}`, PersonDetail, { tags: ["people", `person:${slug}`] }),
);

export const getInsights = cache(
  async (params: {
    category?: z.infer<typeof InsightCategory>;
    practiceArea?: string;
    topic?: string;
    sort?: "newest" | "oldest";
    page?: number;
    pageSize?: number;
    /** Person slug: only insights whose main author is this attorney. */
    author?: string;
  }) => {
    if (params.author) return byAuthor({ ...params, author: params.author });
    const result = await apiList("/insights", InsightCard, { query: params, tags: ["insights"] });
    return {
      ...result,
      data: result.data.filter((insight) => insight.slug !== RESPONSIBLE_BUSINESS_STORY_SLUG),
    };
  },
);

/** Every insight matching the filters: the API caps pages at 50, so walk them all. */
export const getAllInsights = cache(async (category?: z.infer<typeof InsightCategory>, practiceArea?: string, sort?: "newest" | "oldest", topic?: string) => {
  const fetchPage = (page: number) =>
    apiList("/insights", InsightCard, { query: { category, practiceArea, topic, sort, page, pageSize: 50 }, tags: ["insights"] });
  const first = await fetchPage(1);
  const rest = await Promise.all(Array.from({ length: Math.max(0, (first.meta?.totalPages ?? 1) - 1) }, (_, i) => fetchPage(i + 2)));
  return [first, ...rest]
    .flatMap((r) => r.data)
    .filter((insight) => insight.slug !== RESPONSIBLE_BUSINESS_STORY_SLUG);
});

/** The Insights page's topic filter: the topics at least one post has. Empty when there are none, or on any failure. */
export const getTopicFilters = cache(async () => {
  try {
    const { data } = await apiList("/topics", TopicRef, { tags: ["insights"] });
    return data.map((topic) => ({ value: topic.slug, label: topic.name }));
  } catch (error) {
    console.error("[api] Could not load topics", error);
    return [];
  }
});

/** The listing's search filter (A7). `GET /insights` has no search parameter, so the full list is searched here. */
export async function searchInsights(q: string, params: { category?: string; practiceArea?: string; topic?: string; sort?: "newest" | "oldest"; page: number; pageSize: number }) {
  const found = (await getAllInsights(params.category, params.practiceArea, params.sort, params.topic)).filter((i) => matchesInsightSearch(i, q));
  return {
    data: found.slice((params.page - 1) * params.pageSize, params.page * params.pageSize),
    meta: { page: params.page, pageSize: params.pageSize, total: found.length, totalPages: Math.max(1, Math.ceil(found.length / params.pageSize)) },
  };
}

/** The publications a profile shows: a curated list where one exists, else the API's own (newest first). */
export async function getProfilePublications(person: PersonDetail) {
  const curated = CURATED_PUBLICATIONS[person.slug];
  if (!curated) return (person.recentPublications ?? person.insights ?? []).slice(0, 3);
  const wanted = new Set(curated.profile);
  return (await getAllInsights()).filter((i) => wanted.has(i.slug));
}

async function byAuthor(params: { category?: z.infer<typeof InsightCategory>; practiceArea?: string; topic?: string; sort?: "newest" | "oldest"; page?: number; pageSize?: number; author: string }) {
  // The API has no author filter yet: filter the full list here, then paginate the result.
  // Curated attorneys get their hand-picked list; everyone else gets the insights they are the main author of.
  const curated = CURATED_PUBLICATIONS[params.author];
  const wanted = curated ? new Set([...curated.profile, ...curated.more]) : null;
  const mine = (await getAllInsights(params.category, params.practiceArea, params.sort, params.topic)).filter((i) =>
    wanted ? wanted.has(i.slug) : i.author.type === "person" && i.author.person.slug === params.author,
  );
  const pageSize = params.pageSize ?? 9;
  const page = params.page ?? 1;
  const totalPages = Math.max(1, Math.ceil(mine.length / pageSize));
  return {
    data: mine.slice((page - 1) * pageSize, page * pageSize),
    meta: { page, pageSize, total: mine.length, totalPages },
  };
}

export const getInsight = cache(async (slug: string) => {
  return apiGet(`/insights/${encodeURIComponent(slug)}`, InsightDetail, { tags: ["insights", `insight:${slug}`] });
});

export const getOffices = cache(() =>
  apiList("/offices", OfficeSchema, { tags: ["offices"] }).then((r) => r.data),
);

export const getJobs = cache(() => apiList("/jobs", JobSchema, { tags: ["jobs"] }).then((r) => r.data));

export const getJob = cache((id: string) =>
  apiGet(`/jobs/${encodeURIComponent(id)}`, JobSchema, { tags: ["jobs", `job:${id}`] }),
);

export const getRecognitionDirectory = cache((slug: string) =>
  apiGet(`/recognitions/${encodeURIComponent(slug)}`, RecognitionDirectoryPage, {
    tags: ["recognitions", `recognition:${slug}`],
  }).then(withAwardOverrides),
);

/**
 * Every Responsible Business story, newest first as the API sends them (A13), then the built-in ones the CMS
 * doesn't have yet. The page filters and pages this list itself, so it also works in the static export.
 */
export const getStories = cache(async (): Promise<StoryCard[]> => {
  const fetchPage = (page: number) => apiList("/stories", StoryCard, { query: { page, pageSize: 50 }, tags: ["stories"] });
  const first = await fetchPage(1);
  const rest = await Promise.all(Array.from({ length: Math.max(0, (first.meta?.totalPages ?? 1) - 1) }, (_, i) => fetchPage(i + 2)));
  const stories = [first, ...rest].flatMap((r) => r.data);
  const builtIn = BUILT_IN_STORIES.filter((b) => !stories.some((s) => s.slug === b.slug)).map((b) => StoryCard.parse(b));
  return [...stories, ...builtIn];
});

export const getStory = cache(async (slug: string): Promise<StoryDetail> => {
  try {
    return await apiGet(`/stories/${encodeURIComponent(slug)}`, StoryDetail, { tags: ["stories", `story:${slug}`] });
  } catch (error) {
    const builtIn = BUILT_IN_STORIES.find((story) => story.slug === slug);
    if (builtIn) return builtIn;
    throw error;
  }
});

/**
 * Lookups that usually miss (most unknown paths have no custom page, legal page or redirect) are cached with
 * their answer, null included, so a bad URL doesn't reach the API on every request. Same lifetime and tags
 * as every other read: the revalidation webhook refreshes them (tags custom-page:<slug>, legal:<key>, redirects).
 */
function cachedLookup<A extends string, T>(fn: (arg: A) => Promise<T>, name: string, tags: (arg: A) => string[]) {
  return cache((arg: A) =>
    unstable_cache(() => fn(arg), [name, arg], { revalidate: REVALIDATE_SECONDS, tags: [ALL_CONTENT_TAG, ...tags(arg)] })(),
  );
}

/** An editor-built page at /{slug} (A11), or null when there is none. */
export const getCustomPage = cachedLookup(
  (slug: string) =>
    apiGet(`/custom-pages/${encodeURIComponent(slug)}`, CustomPage, { tags: ["custom-pages", `custom-page:${slug}`] }).catch(orNull),
  "custom-page",
  (slug) => ["custom-pages", `custom-page:${slug}`],
);

/** A legal page by key (A10), or null when there is none. */
export const getLegalPage = cachedLookup(
  (key: string) => apiGet(`/legal/${encodeURIComponent(key)}`, LegalPageSchema, { tags: ["legal", `legal:${key}`] }).catch(orNull),
  "legal",
  (key) => ["legal", `legal:${key}`],
);

/**
 * Where an unknown path should go (A12), or null. Runs before every 404, so it is cached like other reads
 * (tag `redirects`). Any failure (the API down, a rate limit) counts as "no redirect" and is not cached,
 * so the visitor still gets the 404 page and the next request asks again.
 */
const lookupRedirect = cachedLookup(
  (path: string) => apiGet("/redirects/resolve", RedirectTarget, { query: { path } }).catch(orNull),
  "redirect",
  () => ["redirects"],
);
export const resolveRedirect = cache((path: string) => lookupRedirect(path).catch(() => null));

function orNull(error: unknown): null {
  if (error instanceof ApiNotFoundError) return null;
  throw error;
}
