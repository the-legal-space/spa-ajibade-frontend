import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import type { StoryCard as Story } from "@/lib/api/schemas";
import { formatDateRange } from "@/lib/utils";
import { Chip } from "@/components/ui/primitives";
import { Media } from "@/components/ui/media";

/** A Responsible Business story in the grid or on a profile (A13), in the design's listing-card style. */
export function StoryCard({
  story,
  headingLevel: H = "h2",
}: {
  story: Story;
  headingLevel?: "h2" | "h3";
}) {
  const href = `/responsible-business/${story.slug}`;
  const date = formatDateRange(story.startDate, story.endDate);
  return (
    <article className="flex h-full flex-col">
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden
        className="relative block aspect-square overflow-hidden rounded-sm bg-mist"
      >
        <Media
          image={story.cover}
          alt=""
          sizes="(min-width:1024px) 437px, (min-width:768px) 50vw, 100vw"
        />
      </Link>
      {story.causes.length > 0 || date ? (
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="flex min-w-0 gap-1.5">
            {story.causes.slice(0, 2).map((cause) => (
              <Chip
                key={cause.slug}
                href={`/responsible-business?cause=${cause.slug}#stories`}
                title={cause.name}
                className="underline underline-offset-2"
              >
                {cause.name}
              </Chip>
            ))}
          </span>
          {date ? (
            <Chip compact className="shrink-0">
              {date}
            </Chip>
          ) : null}
        </div>
      ) : null}
      <H className="mt-3 text-base font-medium leading-7 text-ink">
        <Link href={href} className="hover:underline">
          {story.title}
        </Link>
      </H>
      {story.summary ? (
        <p className="mt-1 line-clamp-3 text-sm leading-6 text-ink-700">
          {story.summary}
        </p>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-3 pt-3">
        {story.location ? (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{story.location}</span>
          </span>
        ) : (
          <span />
        )}
        <Link
          href={href}
          aria-label={`Read more: ${story.title}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-sm border-[0.5px] border-gray px-3 py-2 text-xs leading-none text-ink hover:border-ink"
        >
          Read More <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
