// What a "pick" field can choose from: people, practice areas, posts and the other lists, by id and name.

import { adminJson, type Page } from "@/lib/admin/api";
import { DEMO } from "@/lib/admin/demo";
import { liveFaqs, liveOffices, livePage, livePosts, liveRecognitions, liveStories } from "@/lib/admin/demo-live";
import { listAreas, listPeople } from "@/lib/admin/directory";
import type { PickSource } from "@/lib/admin/fields";
import { listTopics } from "@/lib/admin/posts";

export type PickOption = {
  id: string;
  name: string;
  /** A second line, such as a person's role. */
  hint?: string;
  draft?: boolean;
};

type Doc = Record<string, unknown> & { id: string };

const COLLECTIONS: Partial<Record<PickSource, [path: string, name: string]>> = {
  awards: ["awards", "title"],
  stories: ["stories", "title"],
  causes: ["causes", "name"],
  partners: ["partners", "name"],
  faqs: ["faqs", "question"],
  offices: ["offices", "name"],
  industries: ["industries", "name"],
  directories: ["recognition-directories", "name"],
};

const DEMO_OPTIONS: Partial<Record<PickSource, string[]>> = {
  posts: [
    "Double Allocation of Land: Conflicting Titles",
    "A Review of the Business Rules for Mobile Virtual Networks",
    "18th Annual Business Luncheon",
  ],
  awards: ["Chambers Global 2026", "Legal 500 2026", "IFLR1000 2025"],
  stories: ["Free legal clinic, Surulere", "Books for Ibadan schools"],
  causes: ["Education", "Access to justice", "Environment"],
  partners: ["Slum2School", "Nigerian Bar Association"],
  faqs: ["How do I book a consultation?", "Where are your offices?"],
  offices: ["Lagos", "Abuja", "Ibadan"],
  industries: ["Banking", "Energy", "Telecoms"],
  directories: ["Chambers", "Legal 500", "IFLR1000"],
  categories: ["Articles", "Firm News", "Events", "Regulatory Updates"],
  contacts: ["General enquiries", "Careers", "Media"],
};

/** Every record of a collection; the API gives at most 50 a page. */
export async function listAll<T>(
  path: string,
  query: Record<string, string | undefined> = {},
) {
  const all: T[] = [];
  for (let page = 1; ; page++) {
    const result = await adminJson<Page<T>>(path, {
      query: { ...query, page, pageSize: 50 },
    });
    all.push(...result.data);
    if (page >= result.meta.totalPages) break;
  }
  return all;
}

/** There are hundreds of posts, so the picker searches them on the server instead of loading them all. */
async function findPosts(q: string): Promise<PickOption[]> {
  const { data } = await adminJson<Page<Doc>>("/admin/content/insights", {
    query: { q: q || undefined, page: 1, pageSize: 30 },
  });
  return data.map(toOption("title"));
}

const toOption =
  (nameKey: string) =>
  (doc: Doc): PickOption => ({
    id: doc.id,
    name: String(doc[nameKey] ?? ""),
    hint: doc.year ? String(doc.year) : undefined,
    draft: doc.status === "draft",
  });

/** The names behind ids that are already picked. */
export async function nameOptions(
  from: PickSource,
  ids: string[],
): Promise<PickOption[]> {
  if (from !== "posts" || DEMO) return ids.length ? listPickOptions(from) : [];
  const found = await Promise.allSettled(
    ids.map((id) =>
      adminJson<{ data: Doc }>(`/admin/content/insights/${id}`).then((r) =>
        toOption("title")(r.data),
      ),
    ),
  );
  return found.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
}

async function readOptions(from: PickSource): Promise<PickOption[]> {
  if (from === "categories") {
    const { data } = await adminJson<{ data: { key: string; name: string }[] }>(
      "/admin/insight-categories",
    );
    return data.map((c) => ({ id: c.key, name: c.name }));
  }
  if (from === "contacts") {
    const { data } = await adminJson<{
      data: {
        contactDirectory?: { key: string; label: string; email?: string }[];
      };
    }>("/admin/settings");
    return (data.contactDirectory ?? []).map((c) => ({
      id: c.key,
      name: c.label,
      hint: c.email ?? undefined,
    }));
  }
  const [path, nameKey] = COLLECTIONS[from]!;
  const docs = await listAll<Doc>(`/admin/content/${path}`);
  return docs.map(toOption(nameKey));
}

/** Demo mode: the live site's own lists, so pickers offer real awards, posts, FAQs and offices. */
async function liveOptions(from: PickSource, q: string): Promise<PickOption[] | null> {
  switch (from) {
    case "directories":
      return (await liveRecognitions())?.directories.map((d) => ({ id: d.id, name: d.name })) ?? null;
    case "awards":
      return (await liveRecognitions())?.achievements.map((a) => ({ id: a.id, name: a.title, hint: String(a.year) })) ?? null;
    case "posts":
      return (
        (await livePosts())
          ?.filter((p) => p.title.toLowerCase().includes(q.trim().toLowerCase()))
          .slice(0, 50)
          .map((p) => ({ id: p.id, name: p.title })) ?? null
      );
    case "faqs":
      return (await liveFaqs())?.map((f) => ({ id: f.id, name: f.question })) ?? null;
    case "offices":
      return (await liveOffices())?.map((o) => ({ id: o.id, name: o.name })) ?? null;
    case "stories":
      return (await liveStories())?.map((s) => ({ id: s.slug, name: s.title })) ?? null;
    case "causes":
    case "partners": {
      const page = await livePage<{ causes?: { id?: string; name?: string }[]; partners?: { id?: string; name?: string }[] }>(
        "responsible-business",
      );
      const list = from === "causes" ? page?.causes : page?.partners;
      return list ? list.map((item, i) => ({ id: item.id ?? `${from}-${i}`, name: item.name ?? "" })) : null;
    }
    default:
      return null;
  }
}

/** What can be picked. `q` only matters for posts; the other lists come whole. */
export async function listPickOptions(
  from: PickSource,
  q = "",
): Promise<PickOption[]> {
  if (from === "people") {
    const people = await listPeople();
    return people.map((p) => ({ id: p.id, name: p.name, hint: p.role }));
  }
  if (from === "areas") {
    const areas = await listAreas();
    return areas.map((a) => ({ id: a.id, name: a.title }));
  }
  if (from === "topics") {
    const topics = await listTopics();
    return topics.map((t) => ({ id: t.id, name: t.name }));
  }
  if (DEMO) {
    // The live list, even when it's empty; the samples only when the API can't be reached.
    const live = await liveOptions(from, q);
    if (live) return live;
    return (DEMO_OPTIONS[from] ?? []).map((name) => ({ id: name, name }));
  }
  return from === "posts" ? findPosts(q) : readOptions(from);
}
