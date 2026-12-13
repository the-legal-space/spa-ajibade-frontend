import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, FileText, MapPin } from "lucide-react";
import { ApiNotFoundError } from "@/lib/api/client";
import { getStory } from "@/lib/api/endpoints";
import { getCardDetails } from "@/lib/person-card";
import { notFoundUnlessRedirected } from "@/lib/redirects";
import { cleanHtml } from "@/lib/sanitize";
import { pageMetadata } from "@/lib/seo";
import { formatDateRange, isPending } from "@/lib/utils";
import {
  ImpactFigures,
  PartnerLogos,
} from "@/components/responsible-business/sections";
import { StoryGallery } from "@/components/responsible-business/story-gallery";
import { PersonCard } from "@/components/sections/cards";
import { PageEnd } from "@/components/sections/page-end";
import { VideoEmbed } from "@/components/sections/video-embed";
import { Chip, PendingNote } from "@/components/ui/primitives";
import { Media } from "@/components/ui/media";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  try {
    return await getStory(slug);
  } catch (error) {
    if (error instanceof ApiNotFoundError)
      await notFoundUnlessRedirected(`/responsible-business/${slug}`);
    throw error;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const story = await load(slug);
  const seo = story.seo ?? { title: null, description: null, ogImage: null };
  return pageMetadata(
    { ...seo, ogImage: seo.ogImage ?? story.cover },
    {
      title: story.title,
      description: story.summary,
      path: `/responsible-business/${slug}`,
    },
  );
}

/** One Responsible Business story (A13), in the article page's layout. Sections with nothing in them are left out. */
export default async function StoryPage({ params }: Props) {
  const { slug } = await params;
  const story = await load(slug);
  const people = await getCardDetails(story.people);
  const body = isPending(story.body) ? "" : cleanHtml(story.body);
  const isEmpty =
    !body &&
    !story.summary &&
    story.gallery.length === 0 &&
    story.videos.length === 0;
  const date = formatDateRange(story.startDate, story.endDate);

  return (
    <>
      <article className="min-w-0 overflow-hidden bg-white">
        <div className="container-site min-w-0 py-10 md:py-12">
          <Link
            href="/responsible-business"
            className="inline-flex items-center gap-1.5 text-[13px] hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Back to Responsible
            Business
          </Link>

          <div className="mt-8 flex items-start justify-between gap-4">
            <div className="flex flex-wrap gap-1.5">
              {story.causes.map((cause) => (
                <Chip
                  key={cause.slug}
                  href={`/responsible-business?cause=${cause.slug}#stories`}
                  className="underline underline-offset-2"
                >
                  {cause.name}
                </Chip>
              ))}
            </div>
            {date && story.startDate ? (
              <time dateTime={story.startDate} className="shrink-0">
                <Chip>{date}</Chip>
              </time>
            ) : null}
          </div>

          <h1 className="mt-5 block w-full max-w-full break-words font-sans text-[1.5rem] font-normal leading-[1.08] text-ink md:text-[2.5rem] md:leading-[1.05]">
            {story.title}
          </h1>
          {story.location ? (
            <p className="mt-4 flex items-center gap-2 text-sm text-stone">
              <MapPin className="size-4 shrink-0" aria-hidden />{" "}
              {story.location}
            </p>
          ) : null}
          {story.summary ? (
            <p className="mt-5 max-w-4xl text-lg leading-8 text-ink-700">
              {story.summary}
            </p>
          ) : null}

          {story.cover ? (
            <div className="mt-8 aspect-[1352/540] overflow-hidden bg-mist">
              <Media image={story.cover} priority sizes="100vw" />
            </div>
          ) : null}

          <ImpactFigures items={story.impact} className="mt-8" />

          {body ? (
            <div
              className="prose-firm mt-8 min-w-0 max-w-full overflow-wrap-anywhere text-[15px] leading-8"
              dangerouslySetInnerHTML={{ __html: body }}
            />
          ) : null}
          {isEmpty ? <PendingNote className="mt-8" /> : null}

          {story.gallery.length > 0 ? (
            <StoryBlock title="Photos">
              <StoryGallery items={story.gallery} />
            </StoryBlock>
          ) : null}

          {story.videos.length > 0 ? (
            <StoryBlock title="Videos">
              <ul className="grid gap-4 md:grid-cols-2">
                {story.videos.map((item, i) => {
                  const title = item.caption ?? item.video?.alt ?? story.title;
                  return (
                    <li key={i} className="min-w-0">
                      {item.video ? (
                        <video
                          src={item.video.url}
                          poster={
                            item.poster?.url ??
                            item.video.posterUrl ??
                            undefined
                          }
                          controls
                          playsInline
                          preload="metadata"
                          aria-label={title}
                          className="aspect-video w-full rounded-xl bg-ink object-contain"
                        />
                      ) : item.url ? (
                        <VideoEmbed
                          url={item.url}
                          title={title}
                          poster={item.poster}
                        />
                      ) : null}
                      {item.caption ? (
                        <p className="mt-2 text-sm leading-6 text-stone">
                          {item.caption}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </StoryBlock>
          ) : null}

          {story.people.length > 0 ? (
            <StoryBlock title="Our People Involved">
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {story.people.map((person) => (
                  <li key={person.id}>
                    <PersonCard person={person} details={people[person.slug]} />
                  </li>
                ))}
              </ul>
            </StoryBlock>
          ) : null}

          {story.partners.length > 0 ? (
            <StoryBlock title="Partners">
              <PartnerLogos partners={story.partners} showText />
            </StoryBlock>
          ) : null}

          {story.downloads.length > 0 ? (
            <StoryBlock title="Downloads">
              <ul className="flex flex-col items-start gap-3">
                {story.downloads.map((file) => (
                  <li key={file.url}>
                    <a
                      href={file.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-[15px] underline underline-offset-4 hover:opacity-75"
                    >
                      <FileText className="size-4 shrink-0" aria-hidden />{" "}
                      {file.title}
                    </a>
                  </li>
                ))}
              </ul>
            </StoryBlock>
          ) : null}

          {story.links.length > 0 ? (
            <StoryBlock title="Related Links">
              <ul className="flex flex-col items-start gap-3">
                {story.links.map((link) => (
                  <li key={link.url}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 underline underline-offset-4 hover:text-blue-900"
                    >
                      {link.label}{" "}
                      <ArrowUpRight className="size-4" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            </StoryBlock>
          ) : null}
        </div>
      </article>
      <PageEnd />
    </>
  );
}

function StoryBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12">
      <h2 className="mb-5 font-serif text-2xl md:text-3xl">{title}</h2>
      {children}
    </section>
  );
}
