import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getPage, getStories } from "@/lib/api/endpoints";
import { pageMetadata } from "@/lib/seo";
import { PageSections, placeBefore } from "@/components/library/page-sections";
import {
  FeaturedStory,
  ImpactFigures,
  PartnerLogos,
  PartnerWithUs,
  ProBonoHighlights,
} from "@/components/responsible-business/sections";
import { StoriesList } from "@/components/responsible-business/stories-list";
import { CsrCarousel } from "@/components/sections/csr-carousel";
import { Heading, Section } from "@/components/ui/primitives";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("responsible-business");
  return pageMetadata(page.seo, {
    title: page.title,
    description:
      "How SPA Ajibade & Co. gives back through pro bono work and community commitment.",
    path: "/responsible-business",
  });
}

/** Responsible Business (A13): every section comes from the CMS, and an empty one is left out. */
export default async function ResponsibleBusinessPage() {
  const [page, stories] = await Promise.all([
    getPage("responsible-business"),
    getStories(),
  ]);
  const showBackLink = !page.layout?.length || page.layout.includes("backLink");
  const impact = (page.impactSummary?.items ?? []).map((item) => ({
    label: item.label,
    value: item.total,
  }));

  const blocks = {
    title: (
      <div className="bg-white pt-10 md:pt-12">
        <div className="container-site">
          {showBackLink ? (
            <Link
              href={page.backLink.href}
              className="mb-8 inline-flex items-center gap-1.5 text-[13px] hover:underline"
            >
              <ArrowLeft className="size-3.5" aria-hidden />{" "}
              {page.backLink.label}
            </Link>
          ) : null}
          <h1 className="font-sans text-[2rem] font-normal uppercase leading-[1.15] text-balance md:text-[2.75rem]">
            {page.title}
          </h1>
        </div>
      </div>
    ),
    images:
      page.images.length > 0 ? (
        <div className="bg-white">
          <div className="container-site">
            <CsrCarousel
              slides={page.images.map((image) => ({
                slug: null,
                title: null,
                date: null,
                image,
              }))}
            />
          </div>
        </div>
      ) : null,
    intro: page.intro ? (
      <div className="bg-white pt-8">
        <div className="container-site">
          <p className="max-w-4xl whitespace-pre-line text-base leading-8 text-ink-700 md:text-lg">
            {page.intro}
          </p>
        </div>
      </div>
    ) : null,
    impactSummary:
      impact.length > 0 ? (
        <div className="bg-white pt-8 md:pt-12">
          <div className="container-site">
            <h2 className="sr-only">Our impact</h2>
            <ImpactFigures items={impact} />
          </div>
        </div>
      ) : null,
    featuredStory: page.featuredStory ? (
      <FeaturedStory story={page.featuredStory} />
    ) : null,
    stories: (
      <section
        className="bg-white py-10 md:py-12"
        aria-labelledby="stories-heading"
      >
        <div className="container-site">
          <h2 id="stories-heading" className="sr-only">
            Stories
          </h2>
          <StoriesList stories={stories} causes={page.causes} />
        </div>
      </section>
    ),
    proBono:
      page.proBono.length > 0 ? (
        <ProBonoHighlights items={page.proBono} />
      ) : null,
    partners:
      page.partners.length > 0 ? (
        <Section tone="white" labelledBy="partners-heading">
          <Heading className="mb-4 md:mb-10">
            <span id="partners-heading">Our Partners</span>
          </Heading>
          <PartnerLogos partners={page.partners} />
        </Section>
      ) : null,
    partnerWithUs: page.partnerWithUs ? (
      <PartnerWithUs band={page.partnerWithUs} />
    ) : null,
  };

  // The layout has no names for the stories grid, the pro bono highlights or the partners.
  const layout = placeBefore(
    page.layout,
    ["stories", "proBono", "partners"],
    ["partnerWithUs", "backLink", "faqs", "closingBanner"],
  );
  return (
    <PageSections layout={layout} sections={page.sections} blocks={blocks} />
  );
}
