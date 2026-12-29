import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { notFoundUnlessRedirected } from "@/lib/redirects";
import { ArrowLeft, ArrowUpRight, FileText } from "lucide-react";
import { getInsight, getInsights, getPage, getSite } from "@/lib/api/endpoints";
import { ApiNotFoundError } from "@/lib/api/client";
import { cleanHtml } from "@/lib/sanitize";
import { formatContactFooter } from "@/lib/article-contact";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/env";
import { cn, formatMonthYear } from "@/lib/utils";
import { PageEnd } from "@/components/sections/page-end";
import { InsightCard } from "@/components/sections/cards";
import { ScrollRail } from "@/components/home/scroll-rail";
import { Chip, Heading } from "@/components/ui/primitives";
import { buttonClass } from "@/components/ui/button";
import { Media } from "@/components/ui/media";
import { AuthorAvatar, authorView } from "@/components/ui/author";
import { ReadingProgress } from "@/components/ui/reading-progress";
import { VideoEmbed } from "@/components/sections/video-embed";
import { PostGallery, PostTypeDetails } from "@/components/sections/post-type-details";
import { insightCover } from "@/lib/figma-assets";
import { getInsightChipHref } from "@/lib/insight-links";
import { RESPONSIBLE_BUSINESS_STORY_SLUG } from "@/lib/mock/csr-stories";

type Props = { params: Promise<{ slug: string }> };

/** /insights/{category} (A7): whether the address names one of the firm's own categories, rather than a post. */
async function isCategory(slug: string) {
  const { categoryFilters } = await getPage("insights");
  return categoryFilters.some((filter) => filter.value !== "" && filter.value === slug);
}

async function load(slug: string) {
  try {
    return await getInsight(slug);
  } catch (e) {
    if (e instanceof ApiNotFoundError) await notFoundUnlessRedirected(`/insights/${slug}`);
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (slug === RESPONSIBLE_BUSINESS_STORY_SLUG) await notFoundUnlessRedirected("/insights/" + slug);
  if (await isCategory(slug)) return {};
  const i = await load(slug);
  // The post's own head metadata when the editor set it (A7), else its title, excerpt and cover.
  const meta = await pageMetadata(undefined, {
    title: i.seo?.title || i.title,
    description: i.seo?.description || i.excerpt,
    path: `/insights/${slug}`,
  });
  const ogImage = i.seo?.ogImage ?? i.coverImage;
  return {
    ...meta,
    openGraph: {
      ...meta.openGraph,
      type: "article",
      publishedTime: i.publishedAt ?? undefined,
      images: ogImage
        ? [
            {
              url: ogImage.sizes?.lg ?? ogImage.url,
              alt: ogImage.alt,
            },
          ]
        : undefined,
    },
  };
}

/** Article page, following the "READ MORE" frame (white header, full-width cover, body, author). */
export default async function InsightPage({ params }: Props) {
  const { slug } = await params;
  if (slug === RESPONSIBLE_BUSINESS_STORY_SLUG) await notFoundUnlessRedirected("/insights/" + slug);
  // The listing filtered to that category, which the menu and the filter tabs also open.
  if (await isCategory(slug)) redirect(`/insights?category=${slug}#listing`);

  const [i, site, recentInsights] = await Promise.all([
    load(slug),
    getSite(),
    getInsights({ sort: "newest", page: 1, pageSize: 50 }),
  ]);
  const body = formatContactFooter(cleanHtml(i.body));
  const date = formatMonthYear(i.publishedAt);
  // The article's own PDF opens from under the title; any other link stays below the text.
  const pdf = i.cta?.label.includes("(PDF)") ? i.cta : null;
  const readMore = pdf ? null : i.cta;
  const relatedInsights = recentInsights.data
    .filter((insight) => insight.slug !== i.slug)
    // A mix that varies by article but is the same on every build (a random one changed every page on every
    // static deploy, so each 20-minute run re-uploaded all of them).
    .map((insight) => ({ insight, rank: hashString(`${i.slug}|${insight.slug}`) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ insight }) => insight)
    .slice(0, 5);
  // The author first, then each co-author in the order given (co-authors only come on the detail response).
  const authors = [i.author, ...i.coAuthors].map(authorView);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: i.title,
    datePublished: i.publishedAt ?? undefined,
    author: authors.map((a) => ({
      "@type": a.kind === "firm" ? "Organization" : "Person",
      name: a.name,
      ...(a.href ? { url: `${SITE_URL}${a.href}` } : {}),
    })),
    publisher: {
      "@type": "Organization",
      name: site.settings.firmName,
      url: SITE_URL,
    },
    mainEntityOfPage: `${SITE_URL}/insights/${i.slug}`,
  };

  return (
    <>
      <ReadingProgress />
      <article className="min-w-0 overflow-hidden bg-white">
        <div className="container-site min-w-0 py-10 md:py-12">
          <Link
            href={i.backLink.href}
            className="inline-flex items-center gap-1.5 text-[13px] hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> {i.backLink.label}
          </Link>

          <div className="mt-8 flex items-start justify-between gap-4">
            <div className="flex flex-wrap gap-1.5">
              {i.chips.map((c) => (
                <Chip
                  key={c}
                  href={getInsightChipHref(i, c)}
                  className="underline underline-offset-2"
                >
                  {c}
                </Chip>
              ))}
              {i.topics.map((topic) => (
                <Chip
                  key={topic.slug}
                  href={`/insights?topic=${topic.slug}#listing`}
                  className="underline underline-offset-2"
                >
                  {topic.name}
                </Chip>
              ))}
            </div>
            {date && i.publishedAt ? (
              <time dateTime={i.publishedAt}>
                <Chip>{date}</Chip>
              </time>
            ) : null}
          </div>

          <h1 className="mt-5 block w-full max-w-full break-words font-sans text-[1.5rem] font-normal leading-[1.08] text-ink md:text-[2.5rem] md:leading-[1.05]">
            {i.title}
          </h1>

          {pdf ? (
            <a
              href={pdf.url}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass("dark", "mt-6")}
            >
              <FileText className="size-4" aria-hidden /> {pdf.label}
            </a>
          ) : null}

          <div className="mt-8">
            {(i.format === "video" || i.type === "video") && i.videoUrl ? (
              <VideoEmbed
                url={i.videoUrl}
                title={i.title}
                poster={i.coverImage}
              />
            ) : (
              <div className="aspect-[1352/540] overflow-hidden">
                <Media
                  image={insightCover(i.slug, i.coverImage)}
                  priority
                  sizes="100vw"
                />
              </div>
            )}
          </div>

          <PostTypeDetails insight={i} />

          {i.excerpt && !body ? (
            <p className="mt-8 text-[15px] leading-8 text-ink-800">
              {i.excerpt}
            </p>
          ) : null}
          {body ? (
            <div
              className="prose-firm mt-8 min-w-0 max-w-full overflow-wrap-anywhere text-[15px] leading-8"
              dangerouslySetInnerHTML={{ __html: body }}
            />
          ) : null}
          <PostGallery insight={i} />
          {readMore ? (
            <a
              href={readMore.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex items-center gap-1 text-sm font-medium text-blue-700 underline underline-offset-4 hover:text-blue-900"
            >
              {i.format === "video" ? readMore.label || "Watch Video" : "Read More"}{" "}
              <ArrowUpRight className="size-4" aria-hidden />
            </a>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
            {authors.map((a, n) => {
              const inner = (
                <>
                  <AuthorAvatar view={a} className="size-11" sizes="44px" />
                  <span className="leading-tight">
                    <span className={cn("block text-[13px]", a.href && "group-hover/author:underline")}>{a.name}</span>
                    <span className="block text-[11px] text-stone">{a.label}</span>
                  </span>
                </>
              );
              return a.href ? (
                <Link key={`${a.name}-${n}`} href={a.href} className="group/author flex items-center gap-3">
                  {inner}
                </Link>
              ) : (
                <div key={`${a.name}-${n}`} className="flex items-center gap-3">
                  {inner}
                </div>
              );
            })}
          </div>
        </div>
      </article>

      {relatedInsights.length > 0 ? (
        <section
          className="overflow-hidden bg-mist py-8 text-ink md:py-[68px]"
          aria-labelledby="related-insights-heading"
        >
          <div className="container-site">
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.18em] text-stone">
                  More from the firm
                </p>
                <Heading className="mt-1 md:mt-2">
                  <span id="related-insights-heading">Recent Publications</span>
                </Heading>
              </div>
            </div>
            <ScrollRail label="Recent publications">
              {relatedInsights.map((insight) => (
                <div
                  key={insight.id}
                  className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-10px)] lg:w-[437px]"
                >
                  <InsightCard insight={insight} />
                </div>
              ))}
            </ScrollRail>
          </div>
        </section>
      ) : null}

      <PageEnd place="insights" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
    </>
  );
}

/** FNV-1a: a small, stable string hash for ordering. */
function hashString(value: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}
