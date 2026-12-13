import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type {
  Partner,
  ProBonoHighlight,
  ResponsibleBusinessPage,
  StoryCard,
} from "@/lib/api/schemas";
import { cn, formatDateRange } from "@/lib/utils";
import { buttonClass } from "@/components/ui/button";
import { Eyebrow, Heading, Section } from "@/components/ui/primitives";
import { Media } from "@/components/ui/media";
import { SmartLink } from "@/components/ui/smart-link";
import { Reveal } from "@/components/ui/reveal";

/** The story the firm puts forward, on the Responsible Business page and, when chosen, on Home (A2, A13). */
export function FeaturedStory({ story }: { story: StoryCard }) {
  const meta = [formatDateRange(story.startDate, story.endDate), story.location]
    .filter(Boolean)
    .join(" · ");
  return (
    <Section tone="white" labelledBy="featured-story-heading">
      <Reveal
        className={cn(
          "grid overflow-hidden rounded-[12px] bg-ink text-white",
          story.cover && "md:grid-cols-2",
        )}
      >
        {story.cover ? (
          <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[420px]">
            <Media
              image={story.cover}
              placeholder="dark"
              sizes="(min-width:768px) 50vw, 100vw"
              className="absolute inset-0"
            />
          </div>
        ) : null}
        <div className="flex flex-col items-start justify-center gap-3 p-6 md:p-12">
          <Eyebrow tone="light">Pro Bono &amp; Community</Eyebrow>
          <Heading className="text-[#f2f1f0]">
            <span id="featured-story-heading">{story.title}</span>
          </Heading>
          {meta ? <p className="text-sm text-white/70">{meta}</p> : null}
          {story.summary ? (
            <p className="text-base leading-7 text-mist">{story.summary}</p>
          ) : null}
          <Link
            href={`/responsible-business/${story.slug}`}
            className={buttonClass("light", "mt-3")}
          >
            Read the story <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </Reveal>
    </Section>
  );
}

/** Stat cards (the page's totals or one story's figures), in the About page's "track record" style. */
export function ImpactFigures({
  items,
  className,
}: {
  items: { label: string; value: number }[];
  className?: string;
}) {
  if (items.length === 0) return null;
  return (
    <dl
      className={cn(
        "grid border-l border-t border-mist-200 sm:grid-cols-2",
        items.length > 2 && "lg:grid-cols-4",
        className,
      )}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="flex flex-col-reverse justify-end border-b border-r border-mist-200 px-5 py-8"
        >
          <dt className="mt-2 text-sm text-ink-700">{item.label}</dt>
          <dd className="font-serif text-2xl md:text-3xl">
            {item.value.toLocaleString("en-GB")}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Pro bono matters. The client is never named: `beneficiary` describes who benefited. */
export function ProBonoHighlights({ items }: { items: ProBonoHighlight[] }) {
  if (items.length === 0) return null;
  return (
    <Section tone="mist" labelledBy="pro-bono-heading">
      <Heading>
        <span id="pro-bono-heading">Pro Bono Highlights</span>
      </Heading>
      <ul className="mt-4 grid gap-4 md:mt-10 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item, i) => (
          <li
            key={i}
            className="flex flex-col rounded-[var(--radius-card)] bg-white p-5 md:p-6"
          >
            <p className="text-xs text-stone">
              {item.year}
              {item.practiceArea ? (
                <>
                  {" · "}
                  <Link
                    href={`/practice-areas/${item.practiceArea.slug}`}
                    className="underline underline-offset-2 hover:text-ink"
                  >
                    {item.practiceArea.title}
                  </Link>
                </>
              ) : null}
            </p>
            <h3 className="mt-2 font-serif text-xl">{item.title}</h3>
            <p className="mt-2 text-sm leading-7 text-ink-700">
              {item.summary}
            </p>
            {item.beneficiary ? (
              <p className="mt-auto pt-4 text-sm text-ink">
                Who benefited: {item.beneficiary}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Partner organisations; each logo links to the partner's website. Without a logo the name shows. */
export function PartnerLogos({
  partners,
  showText = false,
}: {
  partners: Partner[];
  showText?: boolean;
}) {
  return (
    <ul
      className={cn(
        "grid gap-4",
        showText
          ? "md:grid-cols-2"
          : "grid-cols-2 md:grid-cols-4 lg:grid-cols-5",
      )}
    >
      {partners.map((partner) => {
        const inner = (
          <>
            <span className="grid h-20 w-full shrink-0 place-items-center">
              {partner.logo ? (
                <img
                  src={partner.logo.url}
                  alt={partner.logo.alt || partner.name}
                  loading="lazy"
                  className="max-h-20 max-w-full object-contain"
                />
              ) : (
                <span className="text-center font-serif text-lg leading-snug">
                  {partner.name}
                </span>
              )}
            </span>
            {showText && partner.description ? (
              <span className="text-sm leading-6 text-ink-700">
                {partner.description}
              </span>
            ) : null}
          </>
        );
        const className =
          "flex h-full flex-col gap-4 rounded-[var(--radius-card)] border border-mist-200 bg-white p-5";
        return (
          <li key={partner.slug}>
            {partner.website ? (
              <a
                href={partner.website}
                target="_blank"
                rel="noopener noreferrer"
                title={partner.name}
                className={cn(className, "transition-colors hover:border-ink")}
              >
                {inner}
              </a>
            ) : (
              <span className={className}>{inner}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The "Partner with us" band. */
export function PartnerWithUs({
  band,
}: {
  band: NonNullable<ResponsibleBusinessPage["partnerWithUs"]>;
}) {
  return (
    <Section tone="black" labelledBy="partner-with-us-heading">
      <div className="flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between md:gap-10">
        <div className="max-w-3xl">
          <Heading className="text-[#f2f1f0]">
            <span id="partner-with-us-heading">{band.headline}</span>
          </Heading>
          {band.text ? (
            <p className="mt-3 text-base leading-7 text-mist md:text-lg">
              {band.text}
            </p>
          ) : null}
        </div>
        {band.cta ? (
          <SmartLink
            link={band.cta}
            className={buttonClass("light", "shrink-0")}
          />
        ) : null}
      </div>
    </Section>
  );
}
