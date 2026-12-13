import type { Metadata } from "next";
import Link from "next/link";
import { notFoundUnlessRedirected } from "@/lib/redirects";
import { ArrowLeft, Mail } from "lucide-react";
import { getPage, getPerson, getProfilePublications, getSite } from "@/lib/api/endpoints";
import { personPhoto } from "@/lib/figma-assets";
import { ApiNotFoundError } from "@/lib/api/client";
import { cleanHtml } from "@/lib/sanitize";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/env";
import { navLabel } from "@/lib/utils";
import { PageEnd } from "@/components/sections/page-end";
import { InsightCard } from "@/components/sections/cards";
import { StoryCard } from "@/components/responsible-business/story-card";
import { Eyebrow, Heading, Section } from "@/components/ui/primitives";
import { Media } from "@/components/ui/media";
import { SocialIcon } from "@/components/ui/social-icons";
import { SmartLink } from "@/components/ui/smart-link";
import { buttonClass } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { ScrollRail } from "@/components/home/scroll-rail";
import { PersonDetailsAccordion } from "@/components/people/person-details-accordion";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  try {
    return await getPerson(slug);
  } catch (e) {
    if (e instanceof ApiNotFoundError) await notFoundUnlessRedirected(`/people/${slug}`);
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [p, site] = await Promise.all([load(slug), getSite()]);
  return pageMetadata(undefined, {
    title: p.displayName,
    description: `${p.displayName}, ${p.roleLabel}, ${site.settings.firmName}`,
    path: `/people/${slug}`,
  });
}

/** Attorney profile, following the "ATTORNEY DETAILS" frame (white header, two columns). */
export default async function PersonPage({ params }: Props) {
  const { slug } = await params;
  const [p, site, home] = await Promise.all([
    load(slug),
    getSite(),
    getPage("home"),
  ]);
  // Three most recent publications, or the attorney's curated list (see lib/curated-publications).
  const insights = await getProfilePublications(p);
  const bio = cleanHtml(p.bio);
  const educationIntro = cleanHtml(p.education?.intro);
  const educationEntries = p.education?.entries ?? [];
  const back = navLabel(site.nav, "/people");
  const mandate = site.contactCallout.primaryCta;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: [p.honorific, p.firstName, p.lastName].filter(Boolean).join(" "),
    honorificPrefix: p.honorific ?? undefined,
    honorificSuffix: p.postNominals ?? undefined,
    jobTitle: p.roleLabel,
    worksFor: {
      "@type": "LegalService",
      name: site.settings.firmName,
      url: SITE_URL,
    },
    url: `${SITE_URL}/people/${p.slug}`,
    sameAs: p.linkedinUrl ? [p.linkedinUrl] : undefined,
  };

  return (
    <>
      <section className="bg-white">
        <div className="container-site grid gap-10 py-6 md:py-8 lg:grid-cols-[1fr_1fr] lg:gap-16">
          {/* Photo and details stay in view while the bio and accordion scroll past on desktop. */}
          <div className="lg:sticky lg:top-[calc(var(--header-h)+1rem)] lg:self-start">
            {back ? (
              <Link
                href="/people"
                className="mb-3 inline-flex items-center gap-1.5 text-[13px] text-stone hover:text-ink"
              >
                <ArrowLeft className="size-3.5" aria-hidden /> {back}
              </Link>
            ) : null}
            <p className="text-lg">{p.roleLabel}</p>
            <Heading as="h1" reveal={false} className="mt-1">
              {p.displayName}
            </Heading>
            <div className="mt-4 aspect-[395/390] w-full max-w-[300px] overflow-hidden bg-card-blue">
              <Media
                image={personPhoto(p.slug, p.photo)}
                placeholder="portrait"
                name={p.displayName}
                alt={`Portrait of ${p.displayName}`}
                priority
                sizes="300px"
                className="object-top"
              />
            </div>
            {/* One list in API order (the primary area comes first). */}
            {p.practiceAreas.length > 0 ? (
              <div className="mt-4">
                <p className="text-xs text-stone">
                  {p.practiceAreas.length === 1 ? "Practice Area" : "Practice Areas"}
                </p>
                <ul className="mt-1 space-y-1 text-lg">
                  {p.practiceAreas.map((a) => (
                    <li key={a.slug}>
                      <Link
                        href={`/practice-areas/${a.slug}`}
                        className="hover:underline"
                      >
                        {a.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-3">
              {p.email ? (
                <a
                  href={`mailto:${p.email}`}
                  aria-label={`Email ${p.displayName}`}
                  className="grid size-[52px] place-items-center rounded-lg bg-mist hover:bg-mist-200"
                >
                  <Mail className="size-6" aria-hidden />
                </a>
              ) : mandate ? (
                <SmartLink
                  link={mandate}
                  attorney={p.slug}
                  className="grid size-[52px] place-items-center rounded-lg bg-mist hover:bg-mist-200"
                >
                  <Mail className="size-6" aria-hidden />
                  <span className="sr-only">{mandate.label}</span>
                </SmartLink>
              ) : null}
              {p.linkedinUrl ? (
                <a
                  href={p.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${p.displayName} on LinkedIn`}
                  className="grid size-[52px] place-items-center rounded-lg bg-mist hover:bg-mist-200"
                >
                  <SocialIcon name="linkedin" className="size-6" />
                </a>
              ) : (
                <span
                  className="grid size-[52px] place-items-center rounded-lg bg-mist text-ink/40"
                  title="LinkedIn profile coming soon"
                >
                  <SocialIcon name="linkedin" className="size-6" />
                </span>
              )}
              {p.instagramUrl ? (
                <a
                  href={p.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${p.displayName} on Instagram`}
                  className="grid size-[52px] place-items-center rounded-lg bg-mist hover:bg-mist-200"
                >
                  <SocialIcon name="instagram" className="size-6" />
                </a>
              ) : null}
            </div>
          </div>

          <div className="lg:pt-6">
            {bio ? (
              <div
                className="prose-firm person-bio text-[15px] leading-7"
                dangerouslySetInnerHTML={{ __html: bio }}
              />
            ) : null}
            <PersonDetailsAccordion
              educationIntro={educationIntro}
              educationEntries={educationEntries}
              memberships={p.memberships ?? []}
              publications={p.publications ?? []}
            />
            {/* What the directories say about the attorney (A6). */}
            {p.recognition && p.recognition.length > 0 ? (
              <div className="mt-8 flex flex-col gap-4">
                {p.recognition.map((r, i) => (
                  <figure key={i} className="border-l-2 border-ink pl-4">
                    <blockquote className="font-serif text-lg italic leading-8 text-ink">“{r.quote}”</blockquote>
                    <figcaption className="mt-1 text-sm text-stone">
                      {r.source}
                      {r.year ? `, ${r.year}` : ""}
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : null}
            {mandate ? (
              <SmartLink
                link={mandate}
                attorney={p.slug}
                className={buttonClass("dark", "mt-8")}
              />
            ) : null}
          </div>
        </div>
      </section>

      {insights.length > 0 ? (
        <Section tone="mist" labelledBy="person-insights">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              {home.insightsSection.eyebrow ? (
                <Eyebrow>{home.insightsSection.eyebrow}</Eyebrow>
              ) : null}
              <Heading className="mt-1 md:mt-2">
                <span id="person-insights">Recent Publications</span>
              </Heading>
            </div>
            <div className="flex flex-wrap gap-4 max-md:w-full">
              <Link
                href={`/insights?author=${encodeURIComponent(p.slug)}#listing`}
                className={buttonClass("dark")}
              >
                View more
              </Link>
              {home.insightsSection.cta ? (
                <SmartLink
                  link={home.insightsSection.cta}
                  className={buttonClass("outline")}
                />
              ) : null}
            </div>
          </div>
          <Reveal className="mt-2 md:mt-11">
            <ScrollRail label="Recent publications">
              {insights.map((i) => (
                <div
                  key={i.id}
                  className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-10px)] lg:w-[437px]"
                >
                  <InsightCard insight={i} />
                </div>
              ))}
            </ScrollRail>
          </Reveal>
        </Section>
      ) : null}

      {p.community.length > 0 ? (
        <Section tone="white" labelledBy="person-community" id="community">
          <Heading>
            <span id="person-community">Community</span>
          </Heading>
          <ul className="mt-4 grid gap-x-4 gap-y-12 md:mt-10 md:grid-cols-2 lg:grid-cols-3">
            {p.community.map((story) => (
              <li key={story.slug}>
                <StoryCard story={story} headingLevel="h3" />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <PageEnd place="people" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
    </>
  );
}
