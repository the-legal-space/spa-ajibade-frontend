import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getInsights, getPage, getPerson, getTopicFilters, searchInsights } from "@/lib/api/endpoints";
import { pageMetadata } from "@/lib/seo";
import { readPage, readString } from "@/lib/utils";
import { PageHero } from "@/components/sections/page-hero";
import { PageEnd } from "@/components/sections/page-end";
import { PageSections } from "@/components/library/page-sections";
import { InsightSearch } from "@/components/sections/insight-search";
import { InsightCard } from "@/components/sections/cards";
import { FeaturedInsights } from "@/components/sections/featured-insights";
import { Heading, Section } from "@/components/ui/primitives";
import { FilterMenu, FilterTabs, ListingResults, Pagination } from "@/components/ui/listing-controls";
import { MotionList, MotionListItem } from "@/components/ui/motion-primitives";
import { Reveal } from "@/components/ui/reveal";
import { RESPONSIBLE_BUSINESS_STORY_SLUG } from "@/lib/mock/csr-stories";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("insights");
  return pageMetadata(page.seo, { title: page.listingSection.title, path: "/insights" });
}

export default async function InsightsPage({ searchParams }: Props) {
  const sp = await searchParams;
  // Categories are the firm's own (A7): any well-formed key goes to the API, and an unknown one lists nothing.
  const category = readString(sp.category)?.match(/^[a-z0-9]+(?:[_-][a-z0-9]+)*$/)?.[0];
  const practiceArea = readString(sp.practiceArea)?.match(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)?.[0];
  const topic = readString(sp.topic)?.match(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)?.[0];
  const sort = readString(sp.sort) === "oldest" ? "oldest" : "newest";
  const page = readPage(sp.page);
  const authorSlug = readString(sp.author)?.match(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)?.[0];
  // "View all" on a profile lands here filtered to that attorney; an unknown slug just shows everything.
  const author = authorSlug ? await getPerson(authorSlug).catch(() => null) : null;

  const [content, topicFilters] = await Promise.all([getPage("insights"), getTopicFilters()]);
  // Page size and which filters show are the editor's choice (A7); the site's own until set.
  const listing = content.listing;
  const showCategories = listing?.filters.category ?? true;
  const showPracticeAreas = listing?.filters.practiceArea ?? true;
  const showSearch = !author && (listing?.filters.search ?? false);
  const q = showSearch ? readString(sp.q)?.trim().slice(0, 100) || undefined : undefined;
  const pageSize = listing?.pageSize ?? 15;
  const list = q
    ? await searchInsights(q, { category, practiceArea, topic, sort, page, pageSize })
    : await getInsights({ category, practiceArea, topic, sort, page, pageSize, author: author?.slug });
  const current = { category, practiceArea, topic, sort: sort === "newest" ? undefined : sort, author: author?.slug, q };
  const meta = list.meta ?? { page, totalPages: 1 };
  const featuredInsights = content.featured.filter(
    (insight) => insight.slug !== RESPONSIBLE_BUSINESS_STORY_SLUG,
  );
  const listedInsights = list.data.filter(
    (insight) => insight.slug !== RESPONSIBLE_BUSINESS_STORY_SLUG,
  );

  // An attorney's "View more" list shows only their publications: no hero, featured block or library sections.
  const top = author ? null : content.hero ? (
    <PageHero hero={content.hero} />
  ) : featuredInsights.length > 0 ? (
    <FeaturedInsights items={featuredInsights} />
  ) : null;
  const listingSection = (
      <Section tone="mist" labelledBy="listing-heading" id="listing">
        {author ? (
          <Link href={`/people/${author.slug}`} className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-stone hover:text-ink">
            <ArrowLeft className="size-3.5" aria-hidden /> {author.displayName}
          </Link>
        ) : null}
        <Heading as="h1" reveal={false}>
          <span id="listing-heading">{author ? `Publications by ${author.displayName}` : content.listingSection.title}</span>
        </Heading>
        {showCategories || showPracticeAreas || showSearch || topicFilters.length > 0 ? (
          <Reveal className="relative z-[35] mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {showCategories ? (
              <FilterTabs options={content.categoryFilters} param="category" base="/insights" current={current} label="Filter by category" />
            ) : (
              <span />
            )}
            <div className="flex flex-col gap-2 md:flex-row md:items-center">
              {showSearch ? <InsightSearch q={q} current={current} /> : null}
              {showPracticeAreas ? (
                <Suspense fallback={null}>
                  <FilterMenu
                    options={content.practiceAreaFilters}
                    param="practiceArea"
                    base="/insights"
                    current={current}
                    label="Practice Area"
                  />
                </Suspense>
              ) : null}
              {topicFilters.length > 0 ? (
                <Suspense fallback={null}>
                  <FilterMenu
                    options={topicFilters}
                    param="topic"
                    base="/insights"
                    current={current}
                    label="Topic"
                    button="Topics"
                    all="All Topics"
                  />
                </Suspense>
              ) : null}
            </div>
          </Reveal>
        ) : null}

        <ListingResults>
        {listedInsights.length > 0 ? (
          <MotionList key={`${category}|${practiceArea}|${topic}|${sort}|${page}|${author?.slug}|${q}`} className="mt-4 md:mt-10 grid min-w-0 gap-x-4 gap-y-4 md:gap-y-12 md:grid-cols-2 lg:grid-cols-3">
            {listedInsights.map((i) => (
              <MotionListItem key={i.id} className="min-w-0">
                <InsightCard insight={i} />
              </MotionListItem>
            ))}
          </MotionList>
        ) : (
          <p className="mt-10 rounded-xl bg-white p-10 text-center text-stone">
            {q ? `Nothing matches “${q}”.` : "Nothing has been published in this category yet."}
          </p>
        )}

        <Pagination page={meta.page} totalPages={meta.totalPages} base="/insights" current={current} />
        </ListingResults>
      </Section>
  );

  return (
    <>
      {/* Without a dark hero on top, a dark strip sits under the translucent header. */}
      {top && (!content.layout?.length || content.layout.includes("hero")) ? null : (
        <div className="-mt-[var(--header-h)] h-[var(--header-h)] bg-ink" aria-hidden />
      )}
      {author ? (
        <>
          {listingSection}
          <PageEnd place="insights" />
        </>
      ) : (
        <PageSections layout={content.layout} sections={content.sections} blocks={{ hero: top, listingSection }} place="insights" />
      )}
    </>
  );
}
