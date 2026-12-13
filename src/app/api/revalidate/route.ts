import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { ALL_CONTENT_TAG } from "@/lib/api/client";
import { PageSchemas } from "@/lib/api/schemas";

/**
 * Webhook for the backend's "content changed" notification (ADR-075: publishing revalidates the frontend).
 *
 *   POST /api/revalidate
 *   Header: x-revalidate-secret: <REVALIDATE_SECRET>   (or Authorization: Bearer <REVALIDATE_SECRET>)
 *   Body (optional), any of:
 *     { "tags": ["people", "person:john-onyido"] }
 *     { "tag": "insights" }
 *     { "type": "insight", "slug": "some-post" }        (also "collection"/"resource"/"entity", and "key"/"id")
 *     { "paths": ["/people/john-onyido"] }               (also "path")
 *
 * The API's payload isn't in /docs yet, so names it may use ("practice-area", "practiceAreas", "insight",
 * "page", "legal", "custom-page", "redirect"...) are mapped to the site's tags; anything not understood
 * refreshes everything. With no body, everything is refreshed.
 *
 * Tags used by the site: spa-content (everything), site, page:<key>, practice-areas, practice-area:<slug>,
 * people, person:<slug>, insights, insight:<slug>, offices, jobs, job:<id>, recognitions, recognition:<slug>,
 * stories, story:<slug>, custom-pages, custom-page:<slug>, legal, legal:<key>, redirects, bookings, insight-categories, faqs.
 * Never cached, so never tagged: /bookings/slots and POST /bookings.
 */
export async function POST(req: NextRequest) {
  const expected = process.env.REVALIDATE_SECRET;
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const given = req.headers.get("x-revalidate-secret") ?? bearer;
  if (!expected || !safeEqual(given, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown> = {};
  try {
    const json = await req.json();
    if (json && typeof json === "object" && !Array.isArray(json)) body = json as Record<string, unknown>;
  } catch {
    /* empty body means refresh everything */
  }

  const tags = tagsFor(body);
  const toRefresh = tags ?? [ALL_CONTENT_TAG];
  for (const tag of toRefresh) revalidateTag(tag);
  return NextResponse.json({ revalidated: toRefresh, at: new Date().toISOString() });
}

const SAFE = /^[a-z0-9:_-]{1,160}$/i;
const PAGE_KEYS = Object.keys(PageSchemas);
const EMBEDDED = new Set(["practice-areas", "people", "insights", "jobs", "offices", "recognitions", "stories"]);

/** Collection names the backend may send, mapped to the site's list tag and per-item prefix. */
const COLLECTIONS: Record<string, { list: string; item?: string }> = {
  site: { list: "site" },
  settings: { list: "site" },
  nav: { list: "site" },
  faq: { list: "site" },
  faqs: { list: "site" },
  announcement: { list: "site" },
  page: { list: "", item: "page" },
  pages: { list: "", item: "page" },
  "practice-area": { list: "practice-areas", item: "practice-area" },
  "practice-areas": { list: "practice-areas", item: "practice-area" },
  practicearea: { list: "practice-areas", item: "practice-area" },
  practiceareas: { list: "practice-areas", item: "practice-area" },
  person: { list: "people", item: "person" },
  people: { list: "people", item: "person" },
  insight: { list: "insights", item: "insight" },
  insights: { list: "insights", item: "insight" },
  post: { list: "insights", item: "insight" },
  posts: { list: "insights", item: "insight" },
  "insight-categories": { list: "insights" },
  office: { list: "offices" },
  offices: { list: "offices" },
  job: { list: "jobs", item: "job" },
  jobs: { list: "jobs", item: "job" },
  recognition: { list: "recognitions", item: "recognition" },
  recognitions: { list: "recognitions", item: "recognition" },
  "recognition-directories": { list: "recognitions", item: "recognition" },
  awards: { list: "recognitions" },
  legal: { list: "legal", item: "legal" },
  "custom-page": { list: "custom-pages", item: "custom-page" },
  "custom-pages": { list: "custom-pages", item: "custom-page" },
  story: { list: "stories", item: "story" },
  stories: { list: "stories", item: "story" },
  // Causes, partners and pro bono highlights only appear on stories and the pages that show them.
  cause: { list: "stories" },
  causes: { list: "stories" },
  partner: { list: "stories" },
  partners: { list: "stories" },
  "pro-bono": { list: "stories" },
  probono: { list: "stories" },
  redirect: { list: "redirects" },
  redirects: { list: "redirects" },
  booking: { list: "bookings" },
  bookings: { list: "bookings" },
};

/** The site tags for a webhook body, or null to refresh everything. */
function tagsFor(body: Record<string, unknown>): string[] | null {
  const out = new Set<string>();
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

  const listed = [...(Array.isArray(body.tags) ? body.tags : []), body.tag].map(str).filter((t): t is string => !!t);
  for (const tag of listed) {
    if (!SAFE.test(tag)) return null;
    const [name, item] = tag.split(":", 2) as [string, string | undefined];
    const known = COLLECTIONS[name.toLowerCase()];
    if (known) {
      if (known.list || !item) out.add(known.list);
      if (item && known.item) out.add(`${known.item}:${item}`);
    } else if (["spa-content", "site"].includes(name) || /^(page|practice-area|person|insight|job|recognition|legal|custom-page)$/.test(name)) {
      out.add(tag);
    } else {
      return null;
    }
  }

  const type = str(body.type) ?? str(body.collection) ?? str(body.resource) ?? str(body.entity);
  if (type) {
    const known = COLLECTIONS[type.toLowerCase().replace(/_/g, "-")] ?? COLLECTIONS[type.toLowerCase().replace(/[_-]/g, "")];
    if (!known) return null;
    const item = str(body.slug) ?? str(body.key) ?? str(body.id);
    if (known.list || !item) out.add(known.list);
    if (item && known.item && SAFE.test(item)) out.add(`${known.item}:${item}`);
  }

  const paths = [...(Array.isArray(body.paths) ? body.paths : []), body.path].map(str).filter((p): p is string => !!p);
  if (paths.length > 0) return null; // paths can't be mapped reliably to tags: refresh everything

  if (out.size === 0 || out.has("")) return null; // nothing understood, or a page without its key
  // Fixed pages embed lists (home shows practice areas, people and insights; careers its jobs), so a change
  // to any of those collections refreshes the pages too.
  if ([...out].some((t) => EMBEDDED.has(t))) for (const key of PAGE_KEYS) out.add(`page:${key}`);
  return [...out].slice(0, 80);
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
