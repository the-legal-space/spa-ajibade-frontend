import "server-only";
import { getInsights, getJobs, getPage, getPeople, getPracticeAreas, getSite, getStories } from "@/lib/api/endpoints";

/**
 * Lists every page of each dynamic route, for the static export only (scripts/build-static.sh injects
 * `generateStaticParams` that call these). The normal server build never imports this file.
 */
export const staticParams = {
  insights: async () => {
    const slugs: string[] = [];
    for (let page = 1; ; page++) {
      const res = await getInsights({ page, pageSize: 50 });
      slugs.push(...res.data.map((i) => i.slug));
      if (page >= (res.meta?.totalPages ?? 1)) break;
    }
    // The /insights/{category} addresses, each a redirect to the filtered listing.
    const categories = (await getPage("insights")).categoryFilters.map((filter) => filter.value).filter(Boolean);
    return [...new Set([...slugs, ...categories])].map((slug) => ({ slug }));
  },
  people: async () => (await getPeople({ pageSize: Infinity })).data.map((p) => ({ slug: p.slug })),
  practiceAreas: async () => (await getPracticeAreas()).map((a) => ({ slug: a.slug })),
  // An empty list counts as "missing" for the export, so with no jobs listed one placeholder page is built (it 404s).
  careers: async () => {
    const ids = (await getJobs()).map((j) => ({ id: String(j.id) }));
    return ids.length > 0 ? ids : [{ id: "none" }];
  },
  recognitions: async () =>
    (await getPage("about")).awardsList.items.filter((i) => i.slug).map((i) => ({ slug: i.slug as string })),
  responsibleBusiness: async () => (await getStories()).map((s) => ({ slug: s.slug })),
  // The catch-all route: legal pages beyond Terms and Privacy (footer links) and custom pages the menu links
  // to. The API has no public list of custom pages, so one only linked from elsewhere isn't exported.
  extraPages: async () => {
    const site = await getSite();
    const hrefs = [
      ...site.footer.legalLinks.map((l) => l.href),
      ...site.footer.links.map((l) => l.href),
      ...site.nav.flatMap((n) => [n.href, ...n.children.map((c) => c.href)]),
      ...site.topBarLinks.map((l) => l.href),
    ];
    const taken = new Set(["", "about", "careers", "discuss", "faq", "forward", "insights", "offices", "people", "practice-areas", "privacy", "recognitions", "responsible-business", "terms", "unsubscribe", "admin"]);
    const slugs = new Set<string>();
    for (const href of hrefs) {
      const m = /^\/(?:legal\/)?([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(href.split(/[?#]/)[0] ?? "");
      if (m?.[1] && !taken.has(m[1])) slugs.add(m[1]);
    }
    // An empty list counts as "missing" for the export: one placeholder page is built instead (it 404s).
    return slugs.size > 0 ? [...slugs].map((slug) => ({ slug: [slug] })) : [{ slug: ["none"] }];
  },
};
