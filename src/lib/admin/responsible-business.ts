import {
  adminJson,
  discardDraft,
  publishDoc,
  saveDoc,
  type DraftState,
  type Editable,
} from "@/lib/admin/api";
import { liveStories, publicData } from "@/lib/admin/demo-live";
import type { StoryDetail } from "@/lib/api/schemas";
import { BUILT_IN_STORIES } from "@/lib/mock/csr-stories";
import { DEMO, demoDelay, demoId } from "@/lib/admin/demo";
import {
  readFields,
  refsFrom,
  writeFields,
  type FieldDef,
} from "@/lib/admin/fields";
import { listAll } from "@/lib/admin/pick-options";
import { makeSection } from "@/lib/admin/sections";
import type { Section } from "@/lib/admin/pages";

const STORIES = "/admin/content/stories";
const READ_ONLY = ["status", "order", "legacy"];
const json = (body: unknown) => JSON.stringify(body);

export type StoryDoc = Editable & {
  title: string;
  slug: string;
  startDate: string | null;
  endDate: string | null;
  location: string | null;
  summary: string | null;
  cover: string | null;
  causes: string[];
  body: string | null;
  gallery: { image: string; caption: string | null }[];
  videos: {
    video: string | null;
    url: string | null;
    poster: string | null;
    caption: string | null;
  }[];
  links: { label: string; url: string }[];
  partners: string[];
  impact: { label: string; value: number }[];
  people: string[];
  downloads: { document: string }[];
  seo: {
    title: string | null;
    description: string | null;
    ogImage: string | null;
  };
  status: "draft" | "published";
  draftState: DraftState;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
};

export const STORY_FIELDS: FieldDef[] = [
  { key: "title", label: "Title", type: "text", required: true, max: 200 },
  {
    key: "slug",
    label: "Address",
    type: "text",
    required: true,
    hint: "The part after /responsible-business/",
  },
  { key: "startDate", label: "Date", type: "date" },
  { key: "endDate", label: "End date", type: "date" },
  { key: "location", label: "Location", type: "text", max: 200 },
  { key: "summary", label: "Summary", type: "long", max: 500 },
  { key: "cover", label: "Cover picture", type: "image" },
  { key: "causes", label: "Causes", type: "pick", from: "causes", limit: 10 },
  { key: "body", label: "Write-up", type: "rich" },
  {
    key: "gallery",
    label: "Photos",
    type: "rows",
    rowName: "Photo",
    columns: [
      { key: "image", label: "Picture", type: "image" },
      { key: "caption", label: "Caption", type: "text" },
    ],
  },
  {
    key: "videos",
    label: "Videos",
    type: "rows",
    rowName: "Video",
    columns: [
      { key: "video", label: "Uploaded video", type: "video" },
      { key: "url", label: "Video link", type: "text" },
      { key: "poster", label: "Poster picture", type: "image" },
      { key: "caption", label: "Caption", type: "text" },
    ],
  },
  {
    key: "links",
    label: "Partner's website",
    type: "rows",
    rowName: "link",
    hint: "The page on the partner's site about this activity. It's the Visit Website button.",
    columns: [
      {
        key: "label",
        label: "Name shown",
        type: "text",
        required: true,
        hint: "For example lagosfoodbank.org",
      },
      { key: "url", label: "Address", type: "text", required: true },
    ],
  },
  {
    key: "partners",
    label: "Partners",
    type: "pick",
    from: "partners",
    limit: 20,
  },
  {
    key: "impact",
    label: "Impact figures",
    type: "rows",
    rowName: "Figure",
    columns: [
      { key: "label", label: "Label", type: "text", required: true },
      { key: "value", label: "Number", type: "number", required: true },
    ],
  },
  {
    key: "people",
    label: "People involved",
    type: "pick",
    from: "people",
    limit: 20,
  },
  {
    key: "downloads",
    label: "Downloads",
    type: "rows",
    rowName: "File",
    columns: [
      { key: "document", label: "PDF", type: "document", required: true },
    ],
  },
  {
    key: "seo.title",
    label: "Title in search results",
    type: "text",
    max: 200,
  },
  {
    key: "seo.description",
    label: "Description in search results",
    type: "long",
    max: 400,
  },
  { key: "seo.ogImage", label: "Picture when shared", type: "image" },
];

// Only what the website shows for an activity. The record's other parts (causes, partners, impact figures…)
// are left as they are when it's saved.
const STORY_SECTION_KEYS: Record<string, string[]> = {
  header: ["title", "startDate", "cover"],
  gallery: ["gallery"],
  body: ["body"],
  videos: ["videos"],
  links: ["links"],
};

const STORY_EMPTY_SUMMARIES: Record<string, string> = {
  header: "Not set yet",
  gallery: "No photos yet",
  body: "Empty",
  videos: "No videos",
  links: "No link yet",
};

const STORY_SECTION_META: {
  id: string;
  title: string;
  look: Section["look"];
}[] = [
  { id: "story-header", title: "Title, date and picture", look: "hero" },
  { id: "story-gallery", title: "Photos", look: "grid" },
  { id: "story-body", title: "Write-up", look: "text" },
  { id: "story-videos", title: "Videos", look: "grid" },
  { id: "story-links", title: "Partner's website", look: "list" },
];

/** The story as the UI's section stack. The API still receives one flat story record. */
export function storySections(story: StoryDoc): Section[] {
  const refs = refsFrom(story._expanded);
  const byKey = new Map(STORY_FIELDS.map((field) => [field.key, field]));
  const state = story.status === "draft" ? "draft" : "live";
  const sections = STORY_SECTION_META.map((meta, index) => {
    const key = Object.keys(STORY_SECTION_KEYS)[index]!;
    const fields = readFields(
      STORY_SECTION_KEYS[key]!.map((fieldKey) => byKey.get(fieldKey)!),
      story,
      refs,
    );
    const section = makeSection(meta.id, meta.title, meta.look, fields, {
      state,
    });
    if (key === "gallery" || key === "videos") {
      const n = (key === "gallery" ? story.gallery : story.videos).length;
      const word = key === "gallery" ? "photo" : "video";
      section.summary = n ? `${n} ${word}${n === 1 ? "" : "s"}` : "";
    } else if (key === "header" && story.startDate) {
      section.summary = new Date(`${story.startDate.slice(0, 10)}T12:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
    if (!section.summary) {
      section.summary = STORY_EMPTY_SUMMARIES[key]!;
    }
    return section;
  });
  return [
    makeSection("story-site-header", "Site header", "header", [], {
      shared: "menu",
      state: "live",
      summary: "Logo, menu and the Discuss a Mandate button",
    }),
    ...sections,
  ];
}

/** Applies one section editor's fields to the flat story record. */
export function applyStorySection(story: StoryDoc, section: Section) {
  const next = structuredClone(story);
  writeFields(next, section.fields);
  return next;
}

export type StoryQuery = {
  q?: string;
  cause?: string;
  partner?: string;
  year?: string;
};

export function storyProblem(story: StoryDoc) {
  if (!story.title.trim()) return "Give the story a title.";
  if (!story.slug.trim()) return "Give the story an address.";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(story.slug)) {
    return "Use lowercase letters, numbers and hyphens in the address.";
  }
  if (story.startDate && story.endDate && story.endDate < story.startDate) {
    return "The end date cannot be before the start date.";
  }
  return null;
}

const demoStory = (
  id: string,
  title: string,
  slug: string,
  cause: string,
  partner: string,
): StoryDoc => ({
  id,
  revision: 1,
  title,
  slug,
  startDate: "2026-11-17",
  endDate: null,
  location: "Lagos",
  summary: "A community outreach story.",
  cover: null,
  causes: [cause],
  body: "<p>Community work by the firm.</p>",
  gallery: [],
  videos: [],
  links: [],
  partners: [partner],
  impact: [{ label: "People helped", value: 120 }],
  people: [],
  downloads: [],
  seo: { title: null, description: null, ogImage: null },
  status: "published",
  draftState: {
    hasDraft: false,
    savedAt: null,
    savedBy: null,
    scheduledFor: null,
  },
  publishedAt: "2026-11-18T10:00:00.000Z",
  createdAt: "2026-11-17T10:00:00.000Z",
  updatedAt: "2026-11-18T10:00:00.000Z",
});

let demoStories: StoryDoc[] = [
  demoStory(
    "demo-story-food-bank",
    "Lagos Food Bank outreach",
    "lagos-food-bank-outreach",
    "Community",
    "Lagos Food Bank",
  ),
  demoStory(
    "demo-story-school-books",
    "Books for Ibadan schools",
    "books-for-ibadan-schools",
    "Education",
    "Slum2School",
  ),
];

/** Demo mode: the stories the live site has, in place of the samples. Read once. */
let liveStoriesLoaded: Promise<void> | null = null;
function loadLiveStories() {
  liveStoriesLoaded ??= liveStories().then(async (live) => {
    if (!live) return;
    demoStories = await Promise.all(
      live.map(async (story) => {
        const full = await publicData<Partial<StoryDetail> & { id?: string }>(`/stories/${encodeURIComponent(story.slug)}`);
        const doc = demoStory(full?.id ?? story.slug, story.title, story.slug, "", "");
        return {
          ...doc,
          startDate: story.startDate ?? doc.startDate,
          endDate: story.endDate,
          location: story.location,
          summary: story.summary,
          cover: story.cover?.url ?? null,
          causes: [],
          partners: [],
          impact: [],
          body: full?.body ?? "",
          publishedAt: story.startDate ? `${story.startDate}T09:00:00.000Z` : doc.publishedAt,
          ...mediaOf(full ?? {}),
        };
      }),
    );
    // The site also shows the Lagos Food Bank activity from its own code until it's entered in the CMS.
    for (const built of BUILT_IN_STORIES) {
      if (demoStories.some((story) => story.slug === built.slug)) continue;
      const doc = demoStory(`site-${built.slug}`, built.title, built.slug, "", "");
      demoStories.push({
        ...doc,
        startDate: built.startDate,
        location: built.location,
        summary: built.summary,
        causes: [],
        partners: [],
        impact: [],
        body: built.body?.trim() ?? "",
        publishedAt: `${built.startDate}T09:00:00.000Z`,
        ...mediaOf(built),
      });
    }
    demoStories.sort((a, b) => (b.startDate ?? "").localeCompare(a.startDate ?? ""));
  });
  return liveStoriesLoaded;
}

/** A public story's pictures, videos and links in the admin's shape: files by address, named in `_expanded`. */
function mediaOf(story: Partial<StoryDetail>): Partial<StoryDoc> {
  const expanded: Record<string, { kind: "media"; url: string; alt: string }> = {};
  const file = (item: { url: string; alt?: string | null } | null | undefined) => {
    if (!item?.url) return null;
    const name = decodeURIComponent(item.url.split("/").pop() ?? "");
    expanded[item.url] = { kind: "media", url: item.url, alt: item.alt || name };
    return item.url;
  };
  return {
    cover: file(story.cover),
    gallery: (story.gallery ?? []).map((photo) => ({ image: file(photo.image)!, caption: photo.caption })),
    videos: (story.videos ?? []).map((video) => ({
      video: file(video.video),
      url: video.url,
      poster: file(video.poster),
      caption: video.caption,
    })),
    links: story.links ?? [],
    _expanded: expanded,
  };
}

export async function listStories(query: StoryQuery = {}) {
  if (DEMO) {
    await loadLiveStories();
    await demoDelay();
    const needle = query.q?.trim().toLowerCase() ?? "";
    const year = query.year ?? "";
    return structuredClone(
      demoStories.filter(
        (story) =>
          (!needle ||
            `${story.title} ${story.summary ?? ""} ${story.location ?? ""}`
              .toLowerCase()
              .includes(needle)) &&
          (!query.cause || story.causes.includes(query.cause)) &&
          (!query.partner || story.partners.includes(query.partner)) &&
          (!year || story.startDate?.slice(0, 4) === year),
      ),
    );
  }
  return listAll<StoryDoc>(STORIES, {
    q: query.q?.trim() || undefined,
    cause: query.cause || undefined,
    partner: query.partner || undefined,
    year: query.year || undefined,
  });
}

export async function getStory(id: string) {
  if (DEMO) {
    await loadLiveStories();
    await demoDelay();
    const story = demoStories.find((item) => item.id === id);
    if (!story) throw new Error("That story no longer exists.");
    return structuredClone(story);
  }
  const { data } = await adminJson<{ data: StoryDoc }>(`${STORIES}/${id}`, {
    fresh: true,
  });
  return data;
}

export async function createStory(title: string) {
  if (DEMO) {
    await demoDelay();
    const now = new Date().toISOString();
    const story: StoryDoc = {
      ...demoStory(
        demoId(),
        title.trim(),
        title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),
        "Community",
        "Lagos Food Bank",
      ),
      status: "draft",
      draftState: {
        hasDraft: true,
        savedAt: now,
        savedBy: "you",
        scheduledFor: null,
      },
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    demoStories = [story, ...demoStories];
    return structuredClone(story);
  }
  const { data } = await adminJson<{ data: StoryDoc }>(STORIES, {
    method: "POST",
    body: json({ title: title.trim() }),
  });
  return data;
}

export async function saveStory(story: StoryDoc) {
  if (DEMO) {
    await demoDelay();
    const i = demoStories.findIndex((item) => item.id === story.id);
    if (i < 0) throw new Error("That story no longer exists.");
    const saved = {
      ...structuredClone(story),
      revision: story.revision + 1,
      draftState: {
        hasDraft: true,
        savedAt: new Date().toISOString(),
        savedBy: "you",
        scheduledFor: null,
      },
      updatedAt: new Date().toISOString(),
    };
    demoStories[i] = saved;
    return structuredClone(saved);
  }
  return saveDoc<StoryDoc>(`${STORIES}/${story.id}`, story, READ_ONLY, "PATCH");
}

export async function publishStory(story: StoryDoc, at?: string) {
  if (DEMO) {
    const saved = await saveStory(story);
    const i = demoStories.findIndex((item) => item.id === story.id);
    const published = {
      ...saved,
      status: "published" as const,
      draftState: {
        hasDraft: false,
        savedAt: null,
        savedBy: null,
        scheduledFor: at ?? null,
      },
      publishedAt: at ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    demoStories[i] = published;
    return structuredClone(published);
  }
  const saved = await saveStory(story);
  await publishDoc(`${STORIES}/${saved.id}`, { at });
  return getStory(saved.id);
}

export async function discardStory(id: string): Promise<StoryDoc> {
  if (DEMO) {
    await demoDelay();
    const story = demoStories.find((item) => item.id === id);
    if (!story) throw new Error("That story no longer exists.");
    story.draftState = {
      hasDraft: false,
      savedAt: null,
      savedBy: null,
      scheduledFor: null,
    };
    return structuredClone(story);
  }
  const { data } = await discardDraft<StoryDoc>(`${STORIES}/${id}`);
  return data as StoryDoc;
}

export async function deleteStory(id: string) {
  if (DEMO) {
    await demoDelay();
    demoStories = demoStories.filter((story) => story.id !== id);
    return;
  }
  await adminJson(`${STORIES}/${id}`, { method: "DELETE" });
}
