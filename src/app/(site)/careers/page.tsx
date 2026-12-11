import type { Metadata } from "next";
import { Briefcase } from "lucide-react";
import { getPage } from "@/lib/api/endpoints";
import { cleanHtml } from "@/lib/sanitize";
import { pageMetadata } from "@/lib/seo";
import { formatLongDate } from "@/lib/utils";
import { PageHero } from "@/components/sections/page-hero";
import { PageEnd } from "@/components/sections/page-end";
import { PageSections } from "@/components/library/page-sections";
import { Heading, Section } from "@/components/ui/primitives";
import {
  MotionLink,
  MotionList,
  MotionListItem,
} from "@/components/ui/motion-primitives";
import { Reveal } from "@/components/ui/reveal";
import { buttonClass } from "@/components/ui/button";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("careers");
  return pageMetadata(page.seo, {
    title: "Careers",
    description: page.hero.subtitle,
    path: "/careers",
  });
}

export default async function CareersPage() {
  const page = await getPage("careers");

  // Sections by layout key, rendered in the editor's order with library sections placed among them (A1).
  const blocks = {
    hero: (
      <>
        <PageHero hero={page.hero} />
      </>
    ),
    jobsSection: (
      <>
        <Section tone="mist" labelledBy="jobs-heading">
          <Heading>
            <span id="jobs-heading">{page.jobsSection.title}</span>
          </Heading>

          {page.jobs.length > 0 ? (
            <MotionList className="mt-2 md:mt-10 space-y-4 md:space-y-8">
              {page.jobs.map((job) => (
                <MotionListItem key={job.id}>
                  <article
                    className="rounded-[var(--radius-card)] bg-white p-5 shadow-sm transition-all duration-300 hover:shadow-md md:p-6"
                    aria-labelledby={`job-${job.id}`}
                  >
                    {job.practiceArea ? (
                      <p className="text-sm font-semibold">
                        {job.practiceArea.title}
                      </p>
                    ) : null}
                    <div
                      className="prose-firm mt-4 text-sm leading-7 md:text-[1.05rem] md:leading-8"
                      dangerouslySetInnerHTML={{
                        __html: cleanHtml(job.description),
                      }}
                    />
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {job.chips.map((c) => (
                        <li
                          key={c}
                          className="rounded-[4px] bg-mist px-2.5 py-1.5 text-[12px]"
                        >
                          {c}
                        </li>
                      ))}
                      {job.closingDate ? (
                        <li className="rounded-[4px] bg-mist px-2.5 py-1.5 text-[12px]">
                          Closes {formatLongDate(job.closingDate)}
                        </li>
                      ) : null}
                    </ul>
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                      <h3
                        id={`job-${job.id}`}
                        className="font-serif text-2xl md:text-[1.75rem]"
                      >
                        {job.title}
                      </h3>
                      <MotionLink href={`/careers/${job.id}`} variant="pillDark">
                        Send your CV
                      </MotionLink>
                    </div>
                  </article>
                </MotionListItem>
              ))}
            </MotionList>
          ) : (
            <Reveal className="mt-6 w-full rounded-[var(--radius-card)] bg-white p-6 shadow-sm md:mt-10 md:p-8 text-left">
              <Briefcase className="size-10 text-stone" strokeWidth={1.2} aria-hidden />
              {page.jobsSection.emptyState ? (
                <>
                  <p className="mt-4 font-serif text-2xl">{page.jobsSection.emptyState.title}</p>
                  <div className="prose-firm mt-2 w-full text-sm leading-6 text-stone" dangerouslySetInnerHTML={{ __html: cleanHtml(page.jobsSection.emptyState.body) }} />
                  {page.jobsSection.emptyState.email ? (
                    // "Send your CV" writes to the HR address the firm set (A8).
                    <a href={`mailto:${page.jobsSection.emptyState.email}`} className={buttonClass("dark", "mt-5")}>
                      {page.jobsSection.emptyState.ctaLabel}
                    </a>
                  ) : (
                    <p className="mt-5 text-sm font-medium text-olive">{page.jobsSection.emptyState.ctaLabel}</p>
                  )}
                </>
              ) : (
                <>
                  <p className="mt-4 font-serif text-2xl">No open roles right now</p>
                  <p className="mt-2 w-full text-sm leading-6 text-stone">
                    We aren&apos;t recruiting at the moment. New vacancies are posted here first, so please check back.
                  </p>
                </>
              )}
            </Reveal>
          )}
        </Section>
      </>
    ),
  };

  return (
    <>
      <PageSections layout={page.layout} sections={page.sections} blocks={blocks} />
      <PageEnd place="careers" />
    </>
  );
}
