import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getPage, getRecognitionDirectory } from "@/lib/api/endpoints";
import { pageMetadata } from "@/lib/seo";
import { withoutDefaultFocus } from "@/lib/utils";
import { cleanHtml } from "@/lib/sanitize";
import { PageHero } from "@/components/sections/page-hero";
import { PageEnd } from "@/components/sections/page-end";
import { PageSections } from "@/components/library/page-sections";
import { Eyebrow, Heading, Section } from "@/components/ui/primitives";
import { Media } from "@/components/ui/media";
import { CmsIcon } from "@/components/ui/icon";
import { FaqAccordion } from "@/components/sections/faq-accordion";
import { MotionList, MotionListItem } from "@/components/ui/motion-primitives";
import { personPhoto } from "@/lib/figma-assets";
import { STORY, directoryLabel } from "@/lib/content-overrides";
import { buttonClass } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("about");
  return pageMetadata(page.seo, { title: page.hero.title, description: page.hero.subtitle, path: "/about" });
}

export default async function AboutPage() {
  const page = await getPage("about");
  const { stats, missionSection, principles } = page;
  const story = { ...page.story, ...STORY };
  // Only directories with awards listed by year: each row opens /recognitions/<slug>, and an empty one
  // would lead to a page with nothing on it. Rows that link out (url, no slug) are kept as they are.
  // Each row also shows that directory's most recent year of awards, so the latest rankings are visible here.
  const withAwards = await Promise.all(
    page.awardsList.items.map(async (item) => {
      const label = directoryLabel(item.slug, item.name);
      if (!item.slug) return item.url ? { ...item, label, latest: null } : null;
      const directory = await getRecognitionDirectory(item.slug).catch(() => null);
      if (!directory || directory.awards.length === 0) return null;
      const year = Math.max(...directory.awards.map((a) => a.year ?? 0));
      // "Chambers Global: Dispute Resolution, Band 3" → "Dispute Resolution, Band 3" (the row already names the directory).
      const titles = directory.awards.filter((a) => a.year === year).map((a) => a.title.replace(/^[^:]*:\s*/, ""));
      return { ...item, label, latest: year > 0 ? { year, titles } : null };
    }),
  );
  const awardsList = { ...page.awardsList, items: withAwards.filter((item) => item !== null) };

  // Sections by layout key, rendered in the editor's order with library sections placed among them (A1).
  const blocks = {
    hero: (
      <>
        <PageHero hero={page.hero} />
      </>
    ),
    story: (
      <>
        {/* Our story */}
        <Section tone="white" id="story" labelledBy="story-heading">
          <div className="grid gap-4 md:gap-12 lg:grid-cols-[2fr_3fr]">
            <div className="flex flex-col">
              {story.eyebrow ? <Eyebrow>{story.eyebrow}</Eyebrow> : null}
              {story.quote ? (
                <Reveal className="mt-1 md:mt-12 lg:mt-24">
                <figure>
                  <blockquote className="max-w-sm font-serif text-l leading-snug md:text-[1.75rem]">
                    {story.quote} <span className="text-5xl leading-none text-mist-300" aria-hidden>&rdquo;</span>
                  </blockquote>
                  {story.quotePerson ? (
                    <figcaption className="mt-3">
                      <div className="aspect-294/357 w-full max-w-87.5 overflow-hidden">
                        <Media image={personPhoto(story.quotePerson.slug, story.quotePerson.photo)} placeholder="portrait" name={story.quotePerson.displayName} alt={`Portrait of ${story.quotePerson.displayName}`} className="object-top" />
                      </div>
                      <Link href={`/people/${story.quotePerson.slug}`} className="mt-3 block text-sm font-medium hover:underline">
                        {story.quotePerson.displayName}
                      </Link>
                      <span className="text-sm text-stone">{story.quotePerson.roleLabel}</span>
                    </figcaption>
                  ) : null}
                </figure>
                </Reveal>
              ) : null}
            </div>
            <div>
              <Heading className="text-olive">
                <span id="story-heading">{story.title}</span>
              </Heading>
              <hr className="my-1 md:my-8 border-mist-200" />
              <Reveal className="space-y-6 text-[15px] leading-8 text-ink-800">
                {story.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </Reveal>
              {story.profileDownload?.document ? (
                <p className="mt-6 text-[15px] leading-8 text-ink-800">
                  {story.profileDownload.leadText}{" "}
                  <a href={story.profileDownload.document.url} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4">
                    {story.profileDownload.linkLabel}
                  </a>
                </p>
              ) : null}
            </div>
          </div>
        </Section>
      </>
    ),
    stats: (
      <>
        {/* Stats */}
        {stats.items.length > 0 ? (
          <Section tone="white" id="track-record" className="pt-0 md:pt-0" labelledBy="stats-heading">
            <Heading>
              <span id="stats-heading">{stats.title}</span>
            </Heading>
            <Reveal>
            <dl className="mt-2 md:mt-8 grid border-l border-t border-mist-200 sm:grid-cols-2 lg:grid-cols-4">
              {stats.items.map((s) => (
                <div key={s.value} className="border-b border-r border-mist-200 px-5 py-8">
                  <dt className="sr-only">{s.label}</dt>
                  <dd>
                    <p className="font-serif text-2xl">{s.value}</p>
                    <p className="mt-2 text-sm text-ink-700">{s.caption}</p>
                    <p className="mt-2 font-serif text-xl italic text-stone-400">{s.label}</p>
                  </dd>
                </div>
              ))}
            </dl>
            </Reveal>
          </Section>
        ) : null}
      </>
    ),
    missionSection: (
      <>
        {/* Mission, vision & values */}
        <Section tone="mist" id="mission" labelledBy="mission-heading">
          {missionSection.eyebrow ? <Eyebrow>{missionSection.eyebrow}</Eyebrow> : null}
          <Heading className="mt-1 max-w-3xl md:mt-2">
            <span id="mission-heading">{missionSection.title}</span>
          </Heading>
          <div className="mt-2 grid gap-4 lg:grid-cols-2">
            <Reveal variant="wipe" className="relative aspect-544/520 overflow-hidden rounded-md lg:aspect-auto">
              {/* Favour the top of the photo (the raised hand and staff): only 20% of whatever has to
                  be cropped comes off the top, so the taller the frame gets as the accordion opens,
                  the less is lost there. */}
              <Media
                image={missionSection.image ? withoutDefaultFocus(missionSection.image) : missionSection.image}
                sizes="(min-width:1024px) 50vw, 100vw"
                className="absolute inset-0 object-[50%_20%]"
              />
            </Reveal>
            <Reveal delay={0.1}>
            <FaqAccordion
              tone="white"
              defaultOpen={0}
              items={missionSection.items.map((m, i) => ({
                id: `mission-${i}`,
                question: m.title,
                answerHtml: /<\/?[a-z][^>]*>/i.test(m.body) ? cleanHtml(m.body) : `<p>${escapeHtml(m.body)}</p>`,
              }))}
            />
            </Reveal>
          </div>
        </Section>
      </>
    ),
    principles: (
      <>
        {/* Principles */}
        <Section tone="white" id="principles" className="relative overflow-hidden" labelledBy="principles-heading">
          {principles.image ? (
            <div className="pointer-events-none absolute right-0 top-0 hidden h-105 w-97.25 lg:block" aria-hidden>
              <Media image={principles.image} className="object-contain" />
            </div>
          ) : null}
          <div className="relative">
            {principles.eyebrow ? <Eyebrow>{principles.eyebrow}</Eyebrow> : null}
            <Heading className="mt-1 max-w-3xl md:mt-2">
              <span id="principles-heading">{principles.title}</span>
            </Heading>
            <MotionList className="mt-2 md:mt-10 grid border-l border-t border-mist-200 bg-white sm:grid-cols-2 lg:grid-cols-3">
              {principles.items.map((p) => (
                <MotionListItem key={p.title} className="border-b border-r border-mist-200 p-6 transition-colors md:p-8 duration-200 hover:bg-mist/40">
                  <CmsIcon name={p.icon} className="size-7" />
                  <h3 className="mt-6 font-serif text-xl capitalize text-olive md:mt-8 md:text-2xl">{p.title}</h3>
                  {p.text ? <p className="mt-2 text-sm leading-7 text-ink-800 md:text-[15px]">{p.text}</p> : null}
                </MotionListItem>
              ))}
            </MotionList>
          </div>
        </Section>
      </>
    ),
    awardsList: (
      <>
        {/* Awards */}
        {awardsList.items.length > 0 ? (
          <section id="recognition" className="bg-ink py-8 text-white md:py-[68px]" aria-labelledby="awards-heading">
            <div className="container-site grid items-center gap-10 lg:grid-cols-2">
              <div>
                {awardsList.eyebrow ? <p className="text-xs text-white/70">{awardsList.eyebrow}</p> : null}
                <Heading className="mt-1 md:mt-3">
                  <span id="awards-heading">{awardsList.title}</span>
                </Heading>
                {awardsList.paragraph ? <p className="mt-2 max-w-xl text-sm leading-7 text-white/80 md:mt-4 md:text-base">{awardsList.paragraph}</p> : null}
                <MotionList className="mt-2 md:mt-6 border-t border-white/15">
                  {awardsList.items.map((a, index) => {
                    const href = a.url ?? (a.slug ? `/recognitions/${a.slug}` : null);
                    const button = (
                      <>
                        View Awards <ArrowUpRight className="size-4" aria-hidden />
                      </>
                    );
                    const className = buttonClass("light", "min-w-[143px] justify-between max-md:w-auto");

                    return (
                      <MotionListItem key={a.slug ?? a.url ?? `${a.name}-${index}`} className="flex items-center justify-between gap-5 border-b border-white/15 py-4">
                        <div className="min-w-0">
                          <span className="text-base">{a.label}</span>
                          {a.latest ? (
                            <p className="mt-1 text-sm leading-6 text-white/70">
                              {a.latest.year}: {a.latest.titles.slice(0, 4).join(" · ")}
                              {a.latest.titles.length > 4 ? ` · and ${a.latest.titles.length - 4} more` : ""}
                            </p>
                          ) : null}
                        </div>
                        {href ? (
                          /^https?:\/\//i.test(href) ? (
                            <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{button}</a>
                          ) : (
                            <Link href={href} className={className}>{button}</Link>
                          )
                        ) : (
                          <span aria-disabled="true" className={`${className} cursor-not-allowed opacity-50`}>{button}</span>
                        )}
                      </MotionListItem>
                    );
                  })}
                </MotionList>
              </div>
              <Reveal variant="wipe" className="hidden aspect-[524/560] overflow-hidden lg:block">
                <Media image={awardsList.image} placeholder="dark" />
              </Reveal>
            </div>
          </section>
        ) : null}
      </>
    ),
  };

  return (
    <>
      <PageSections layout={page.layout} sections={page.sections} blocks={blocks} />
      <PageEnd place="about" />
    </>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
