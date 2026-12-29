// Static export only: scripts/build-static.sh copies this over src/app/insights/page.tsx.
// The first page of all insights is built into the page; categories, practice areas, sorting, paging and
// an attorney's publications (?author=, from "View all" on a profile) filter in the browser.
import type { Metadata } from "next";
import { getInsights, getPage, getTopicFilters } from "@/lib/api/endpoints";
import { pageMetadata } from "@/lib/seo";
import { PageHero } from "@/components/sections/page-hero";
import { PageEnd } from "@/components/sections/page-end";
import { PageSections } from "@/components/library/page-sections";
import { FeaturedInsights } from "@/components/sections/featured-insights";
import { Section } from "@/components/ui/primitives";
import { StaticInsightsListing, WhenParam } from "@/components/static/listings";
import { RESPONSIBLE_BUSINESS_STORY_SLUG } from "@/lib/mock/csr-stories";

export const dynamic = "force-static";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("insights");
  return pageMetadata(page.seo, { title: page.listingSection.title, path: "/insights" });
}

export default async function InsightsPage() {
  const [content, topicFilters] = await Promise.all([getPage("insights"), getTopicFilters()]);
  const pageSize = content.listing?.pageSize ?? 15;
  const list = await getInsights({ sort: "newest", page: 1, pageSize });
  const featured = content.featured.filter((i) => i.slug !== RESPONSIBLE_BUSINESS_STORY_SLUG);
  const items = list.data.filter((i) => i.slug !== RESPONSIBLE_BUSINESS_STORY_SLUG);
  const spacer = <div className="-mt-[var(--header-h)] h-[var(--header-h)] bg-ink" aria-hidden />;
  const top = content.hero ? <PageHero hero={content.hero} /> : featured.length > 0 ? <FeaturedInsights items={featured} /> : null;
  const showsTop = top && (!content.layout?.length || content.layout.includes("hero"));
  const listingSection = (
    <Section tone="mist" labelledBy="listing-heading" id="listing">
      <StaticInsightsListing
        title={content.listingSection.title}
        categoryFilters={content.categoryFilters}
        practiceAreaFilters={content.practiceAreaFilters}
        topicFilters={topicFilters}
        initial={{ items, totalPages: list.meta?.totalPages ?? 1 }}
        pageSize={pageSize}
        filters={{ category: true, practiceArea: true, search: false, ...content.listing?.filters }}
      />
    </Section>
  );

  return (
    <>
      <WhenParam param="author" absent>
        {showsTop ? null : spacer}
        <PageSections layout={content.layout} sections={content.sections} blocks={{ hero: top, listingSection }} place="insights" />
      </WhenParam>
      {/* An attorney's "View more" list shows only their publications: no hero, featured block or library sections. */}
      <WhenParam param="author">
        {spacer}
        {listingSection}
        <PageEnd place="insights" />
      </WhenParam>
    </>
  );
}
