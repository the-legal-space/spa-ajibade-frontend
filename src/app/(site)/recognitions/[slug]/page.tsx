import type { Metadata } from "next";
import { notFoundUnlessRedirected } from "@/lib/redirects";
import { ApiNotFoundError } from "@/lib/api/client";
import Link from "next/link";
import { getPage, getRecognitionDirectory } from "@/lib/api/endpoints";
import { pageMetadata } from "@/lib/seo";
import { PageSections } from "@/components/library/page-sections";
import { Eyebrow, Heading } from "@/components/ui/primitives";
import { Media } from "@/components/ui/media";
import { SmartLink } from "@/components/ui/smart-link";
import { buttonClass } from "@/components/ui/button";
import { HeroSlides, HeroSlideshow } from "@/components/sections/hero-slideshow";
import { directoryLabel, relabelAwardTitle } from "@/lib/content-overrides";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  try {
    return await getRecognitionDirectory(slug);
  } catch (error) {
    if (error instanceof ApiNotFoundError) await notFoundUnlessRedirected(`/recognitions/${slug}`);
    throw error;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await load(slug);
  return pageMetadata(undefined, {
    title: relabelAwardTitle(page.hero.title, page.directory.name, page.directory.slug),
    description: page.hero.subtitle,
    path: `/recognitions/${slug}`,
  });
}

export default async function RecognitionDirectoryPage({ params }: Props) {
  const { slug } = await params;
  // The sections every directory page shares are the editor's "recognition" page (A1).
  const [page, shared] = await Promise.all([load(slug), getPage("recognition").catch(() => null)]);
  const images = page.hero.images ?? [];
  const { name, slug: directorySlug } = page.directory;
  const heroTitle = page.hero.title === name ? directoryLabel(directorySlug, name) : page.hero.title;

  const directoryPage = (
    <>
      <HeroSlideshow count={images.length}>
        <section data-header-theme="dark" className="relative -mt-[var(--header-h)] min-h-[400px] overflow-hidden bg-ink text-white md:min-h-[493px]">
          <div className="absolute inset-0">
            {images.length > 1 ? (
              <HeroSlides images={images} />
            ) : images[0] ? (
              <Media image={images[0]} priority sizes="100vw" />
            ) : (
              <div className="size-full bg-[radial-gradient(ellipse_at_75%_20%,#4b351e_0%,#160e08_48%,#000_90%)]" aria-hidden />
            )}
            <div className="absolute inset-0 bg-black/55" aria-hidden />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.82)_0%,rgba(0,0,0,0.22)_100%)]" aria-hidden />
          </div>
          <div className="container-site relative flex min-h-[400px] items-center pt-[var(--header-h)] max-md:px-4 md:min-h-[493px]">
            <div className="max-w-[776px] py-8 md:py-12">
              <Heading as="h1" size="display" reveal={false}>
                {heroTitle}
              </Heading>
              {page.hero.subtitle ? (
                <p className="mt-1 text-lg leading-8 text-mist md:mt-5 md:text-xl md:leading-9">
                  {page.hero.subtitle}
                </p>
              ) : null}
              {page.hero.primaryCta || page.hero.secondaryCta ? (
                <div className="mt-5 flex flex-col gap-3 md:flex-row md:flex-wrap">
                  {page.hero.primaryCta ? (
                    <SmartLink link={page.hero.primaryCta} className={buttonClass("light")} />
                  ) : null}
                  {page.hero.secondaryCta ? (
                    <SmartLink link={page.hero.secondaryCta} className={buttonClass("ghostDark")} />
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </section>
      </HeroSlideshow>

      <section className="bg-white py-8 text-ink md:py-12" aria-labelledby="directory-awards">
        <div className="container-site">
          <Eyebrow>
            <span id="directory-awards">{page.awardsEyebrow}</span>
          </Eyebrow>
          <ul className="mt-5 border-t border-mist-200">
            {page.awards.map((award) => (
              <li key={award.id} className="grid min-h-[92px] grid-cols-[minmax(0,1fr)_52px_64px] items-center gap-3 border-b border-mist-200 py-3 md:grid-cols-[minmax(0,1fr)_90px_76px] md:gap-6">
                <div className="min-w-0">
                  <h2 className="font-serif text-base leading-snug md:text-xl">
                    {relabelAwardTitle(award.title, name, directorySlug)}
                  </h2>
                  {award.awardedTo ? (
                    <p className="mt-1 text-sm text-stone">
                      Awarded to{" "}
                      <Link href={`/people/${award.awardedTo.slug}`} className="underline underline-offset-2 hover:text-ink">
                        {award.awardedTo.name}
                      </Link>
                    </p>
                  ) : null}
                </div>
                <span className="text-center text-sm font-semibold md:text-base">
                  {award.year}
                </span>
                {/* No badge yet (e.g. a new year before the firm sends the image): keep the column empty
                    so rows stay aligned, rather than showing a placeholder that reads as a broken image. */}
                <div className="size-14 justify-self-end md:size-16">
                  {award.badge ? (
                    <Media
                      image={award.badge}
                      alt={award.badge.alt || `${award.title} badge`}
                      className="object-contain"
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

    </>
  );

  return <PageSections layout={shared?.layout} sections={shared?.sections} blocks={{ directoryPage }} />;
}
